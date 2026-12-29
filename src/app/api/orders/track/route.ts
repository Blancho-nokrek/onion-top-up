import { NextResponse } from 'next/server';
import type { Order, OrderTrackingProjection, UsedTrxRecord } from '@/types';
import { getAdminDb, verifyBearerToken } from '@/lib/firebase/admin';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { buildTrackingProjection } from '@/lib/services/fulfillment';
import { getDemoStore } from '@/lib/services/local-demo-store';
import { normalizeTrxId } from '@/lib/utils';
import { trackOrderLookupSchema } from '@/lib/validators';

async function resolveOrderByQuery(rawQuery: string): Promise<Order | null> {
  const cleaned = rawQuery.trim().toUpperCase();
  const normalizedTrx = normalizeTrxId(cleaned);
  const db = getAdminDb();

  if (db) {
    // 1. Direct lookup by Order ID / Order Number (OTU-...)
    const directSnap = await db.collection('orders').doc(cleaned).get();
    if (directSnap.exists) {
      return directSnap.data() as Order;
    }

    // 2. Query by orderNumber field
    const byOrderNum = await db
      .collection('orders')
      .where('orderNumber', '==', cleaned)
      .limit(1)
      .get();
    if (!byOrderNum.empty) {
      return byOrderNum.docs[0]!.data() as Order;
    }

    // 3. Lookup by unique TrxID index (`used_trx_ids/{normalizedTrx}`)
    if (normalizedTrx) {
      const trxSnap = await db.collection('used_trx_ids').doc(normalizedTrx).get();
      if (trxSnap.exists) {
        const trxData = trxSnap.data() as UsedTrxRecord;
        if (trxData.type === 'order') {
          const orderSnap = await db.collection('orders').doc(trxData.referenceId).get();
          if (orderSnap.exists) {
            return orderSnap.data() as Order;
          }
        }
      }

      // Fallback query on orders.trxId
      const byTrx = await db
        .collection('orders')
        .where('trxId', '==', normalizedTrx)
        .limit(1)
        .get();
      if (!byTrx.empty) {
        return byTrx.docs[0]!.data() as Order;
      }
    }

    return null;
  }

  // Demo Store Fallback
  const demo = getDemoStore();
  if (demo.orders.has(cleaned)) return demo.orders.get(cleaned) || null;
  for (const o of demo.orders.values()) {
    if (
      o.orderNumber.toUpperCase() === cleaned ||
      (o.trxId && o.trxId.toUpperCase() === normalizedTrx)
    ) {
      return o;
    }
  }
  return null;
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`track_order:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Try again in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = trackOrderLookupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Enter a valid Order ID or TrxID.' },
      { status: 400 }
    );
  }

  const order = await resolveOrderByQuery(parsed.data.query);
  if (!order) {
    return NextResponse.json(
      {
        error:
          'No order found matching that Order ID or Transaction ID (TrxID). Please double-check and try again.',
      },
      { status: 404 }
    );
  }

  const caller = await verifyBearerToken(request);
  const isAuthorizedFullView = Boolean(
    caller && (caller.isAdmin || (order.userId && caller.uid === order.userId))
  );

  const tracking: OrderTrackingProjection = buildTrackingProjection(order);

  return NextResponse.json({
    trackingDocId: order.id,
    tracking,
    // Expose full voucherCode & invoice fields to owner, admin, or guest order session
    voucherCode:
      isAuthorizedFullView || !order.userId
        ? order.fulfillment?.voucherCode || null
        : null,
    order: isAuthorizedFullView ? order : null,
  });
}
