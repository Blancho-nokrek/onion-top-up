import { NextResponse } from 'next/server';
import type { SupportTicket } from '@/types';
import { getAdminDb, verifyBearerToken } from '@/lib/firebase/admin';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { getDemoStore } from '@/lib/services/local-demo-store';
import { isSuperAdminEmail } from '@/lib/utils';
import { createTicketSchema } from '@/lib/validators';

export async function GET(request: Request) {
  const caller = await verifyBearerToken(request);
  const { searchParams } = new URL(request.url);
  const demoUserId = searchParams.get('demoUserId');
  const demoEmail = searchParams.get('demoEmail');
  const scope = searchParams.get('scope');
  const db = getAdminDb();

  if (db) {
    if (!caller) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    const snap =
      scope === 'admin' && caller.isAdmin
        ? await db.collection('support_tickets').limit(100).get()
        : await db
            .collection('support_tickets')
            .where('userId', '==', caller.uid)
            .limit(50)
            .get();

    const tickets = snap.docs
      .map((d) => d.data() as SupportTicket)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    return NextResponse.json({ tickets });
  }

  const demo = getDemoStore();
  const isDemoAdmin = isSuperAdminEmail(demoEmail);
  const tickets = Array.from(demo.supportTickets.values())
    .filter((t) => (scope === 'admin' && isDemoAdmin ? true : t.userId === demoUserId))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return NextResponse.json({ tickets, demoMode: true });
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`ticket_create:${ip}`, 8, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Retry in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  const rawBody = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const parsed = createTicketSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid ticket details.' },
      { status: 400 }
    );
  }

  const caller = await verifyBearerToken(request);
  const db = getAdminDb();
  const now = new Date().toISOString();

  if (db) {
    if (!caller) {
      return NextResponse.json({ error: 'Please sign in to submit a ticket.' }, { status: 401 });
    }
    const ref = db.collection('support_tickets').doc();
    const ticket: SupportTicket = {
      id: ref.id,
      userId: caller.uid,
      userEmail: caller.email,
      userName: caller.token.name || caller.email.split('@')[0] || 'Gamer',
      subject: parsed.data.subject,
      orderId: parsed.data.orderId,
      category: parsed.data.category,
      status: 'open',
      priority: parsed.data.priority,
      messages: [
        {
          id: `msg_${Date.now()}`,
          senderRole: 'user',
          senderEmail: caller.email,
          senderName: caller.token.name || caller.email.split('@')[0] || 'Gamer',
          message: parsed.data.message,
          createdAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    await ref.set(ticket);
    return NextResponse.json({ ticket });
  }

  // Demo Mode Fallback
  const demoUserId = typeof rawBody?.demoUserId === 'string' ? rawBody.demoUserId : 'guest';
  const demoEmail =
    typeof rawBody?.demoEmail === 'string' ? rawBody.demoEmail : 'gamer@example.com';
  const ticketId = `TKT-${Date.now().toString(36).toUpperCase()}`;
  const ticket: SupportTicket = {
    id: ticketId,
    userId: demoUserId,
    userEmail: demoEmail,
    userName: demoEmail.split('@')[0] || 'Gamer',
    subject: parsed.data.subject,
    orderId: parsed.data.orderId,
    category: parsed.data.category,
    status: 'open',
    priority: parsed.data.priority,
    messages: [
      {
        id: `msg_${Date.now()}`,
        senderRole: 'user',
        senderEmail: demoEmail,
        senderName: demoEmail.split('@')[0] || 'Gamer',
        message: parsed.data.message,
        createdAt: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
  getDemoStore().supportTickets.set(ticketId, ticket);
  return NextResponse.json({ ticket, demoMode: true });
}

export async function PATCH(request: Request) {
  const caller = await verifyBearerToken(request);
  const body = (await request.json().catch(() => null)) as {
    ticketId?: string;
    replyMessage?: string;
    status?: 'open' | 'in_progress' | 'resolved';
    demoEmail?: string;
    demoUserId?: string;
  } | null;

  if (!body?.ticketId) {
    return NextResponse.json({ error: 'ticketId is required' }, { status: 400 });
  }

  const db = getAdminDb();
  const now = new Date().toISOString();

  if (db) {
    if (!caller) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const ref = db.collection('support_tickets').doc(body.ticketId);
    const snap = await ref.get();
    if (!snap.exists) {
      return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
    }
    const ticket = snap.data() as SupportTicket;
    if (!caller.isAdmin && ticket.userId !== caller.uid) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const updatedMessages = [...ticket.messages];
    if (body.replyMessage?.trim()) {
      updatedMessages.push({
        id: `msg_${Date.now()}`,
        senderRole: caller.isAdmin ? 'admin' : 'user',
        senderEmail: caller.email,
        senderName: caller.isAdmin
          ? 'Onion Top Up Support'
          : caller.token.name || caller.email,
        message: body.replyMessage.trim(),
        createdAt: now,
      });
    }

    const nextStatus =
      body.status || (caller.isAdmin && body.replyMessage ? 'in_progress' : ticket.status);
    const updated: SupportTicket = {
      ...ticket,
      messages: updatedMessages,
      status: nextStatus,
      updatedAt: now,
    };
    await ref.set(updated);
    return NextResponse.json({ ticket: updated });
  }

  // Demo Mode Fallback
  const demo = getDemoStore();
  const ticket = demo.supportTickets.get(body.ticketId);
  if (!ticket) return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
  const isAdmin = isSuperAdminEmail(body.demoEmail);
  if (body.replyMessage?.trim()) {
    ticket.messages.push({
      id: `msg_${Date.now()}`,
      senderRole: isAdmin ? 'admin' : 'user',
      senderEmail: body.demoEmail || 'support@oniontopup.com',
      senderName: isAdmin ? 'Onion Top Up Admin' : 'Gamer',
      message: body.replyMessage.trim(),
      createdAt: now,
    });
  }
  if (body.status) ticket.status = body.status;
  ticket.updatedAt = now;
  demo.supportTickets.set(ticket.id, ticket);
  return NextResponse.json({ ticket, demoMode: true });
}
