import { NextResponse } from 'next/server';
import type { UsedTrxRecord, UserProfile, WalletTransaction } from '@/types';
import { getAdminDb, verifyBearerToken } from '@/lib/firebase/admin';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { getDemoStore } from '@/lib/services/local-demo-store';
import { initiateAutomatedGatewaySession } from '@/lib/services/payment-gateway';
import { normalizeTrxId } from '@/lib/utils';
import { walletDepositSchema } from '@/lib/validators';

export async function GET(request: Request) {
  const caller = await verifyBearerToken(request);
  const { searchParams } = new URL(request.url);
  const demoUserId = searchParams.get('demoUserId');
  const db = getAdminDb();

  if (db) {
    if (!caller) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    const [uSnap, txSnap] = await Promise.all([
      db.collection('users').doc(caller.uid).get(),
      db
        .collection('wallet_transactions')
        .where('userId', '==', caller.uid)
        .limit(50)
        .get(),
    ]);

    const balanceBdt = uSnap.exists ? Number(uSnap.data()?.walletBalanceBdt || 0) : 0;
    const transactions = txSnap.docs
      .map((d) => d.data() as WalletTransaction)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return NextResponse.json({ balanceBdt, transactions });
  }

  // Demo Mode Fallback
  if (demoUserId) {
    const demo = getDemoStore();
    const u = demo.users.get(demoUserId);
    const transactions = Array.from(demo.walletTransactions.values())
      .filter((t) => t.userId === demoUserId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return NextResponse.json({
      balanceBdt: u?.walletBalanceBdt || 0,
      transactions,
      demoMode: true,
    });
  }

  return NextResponse.json({ balanceBdt: 0, transactions: [] });
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`wallet_deposit:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many deposit attempts. Wait ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  const rawBody = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const parsed = walletDepositSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid deposit input.' },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const caller = await verifyBearerToken(request);
  const demoUserId = typeof rawBody?.demoUserId === 'string' ? rawBody.demoUserId : null;
  const db = getAdminDb();
  const now = new Date().toISOString();

  const normalizedTrx =
    input.paymentMode === 'manual_trx' && input.trxId
      ? normalizeTrxId(input.trxId)
      : input.paymentMode === 'bank_transfer' && input.bankReference
      ? normalizeTrxId(input.bankReference)
      : null;

  // ---------------- CLOUD FIRESTORE EXECUTION ----------------
  if (db) {
    if (!caller) {
      return NextResponse.json({ error: 'Please sign in to add money.' }, { status: 401 });
    }

    const wtxRef = db.collection('wallet_transactions').doc();
    try {
      const createdTx = await db.runTransaction(async (tx) => {
        const uRef = db.collection('users').doc(caller.uid);
        const uSnap = await tx.get(uRef);
        if (!uSnap.exists) throw new Error('USER_NOT_FOUND');
        const user = uSnap.data() as UserProfile;

        if (normalizedTrx) {
          const trxRef = db.collection('used_trx_ids').doc(normalizedTrx);
          const trxSnap = await tx.get(trxRef);
          if (trxSnap.exists) throw new Error('DUPLICATE_TRX_ID');

          tx.set(trxRef, {
            trxId: normalizedTrx,
            type: 'wallet_deposit',
            referenceId: wtxRef.id,
            userId: caller.uid,
            paymentMethod: input.paymentMethod,
            amountBdt: input.amountBdt,
            createdAt: now,
          } satisfies UsedTrxRecord);
        }

        const isManual =
          input.paymentMode === 'manual_trx' || input.paymentMode === 'bank_transfer';

        const walletTx: WalletTransaction = {
          id: wtxRef.id,
          userId: caller.uid,
          userEmail: caller.email,
          type: 'deposit',
          amountBdt: input.amountBdt,
          balanceBeforeBdt: user.walletBalanceBdt || 0,
          balanceAfterBdt: user.walletBalanceBdt || 0,
          status: isManual ? 'verifying' : 'pending',
          paymentMethod: input.paymentMethod,
          paymentMode: input.paymentMode,
          trxId: normalizedTrx,
          senderNumber: input.senderNumber?.trim() || null,
          bankName: input.bankName?.trim() || null,
          bankReference: input.bankReference?.trim() || null,
          receiptUrl: input.receiptUrl || null,
          relatedOrderId: null,
          note: isManual
            ? `Manual ${input.paymentMethod.toUpperCase()} deposit submitted (Ref: ${normalizedTrx}). Awaiting verification.`
            : `Initiated automated ${input.paymentMethod.toUpperCase()} wallet deposit.`,
          createdAt: now,
          updatedAt: now,
        };

        tx.set(wtxRef, walletTx);
        return { walletTx, user };
      });

      if (input.paymentMode === 'automated_gateway') {
        const session = await initiateAutomatedGatewaySession({
          targetType: 'wallet_deposit',
          referenceId: createdTx.walletTx.id,
          referenceNumber: createdTx.walletTx.id,
          amountBdt: input.amountBdt,
          paymentMethod: input.paymentMethod,
          customerName: createdTx.user.displayName || 'Onion Gamer',
          customerEmail: createdTx.user.email,
          customerPhone: createdTx.user.phone,
        });

        await wtxRef.update({
          gatewayInvoiceId: session.invoiceId,
          updatedAt: new Date().toISOString(),
        });

        return NextResponse.json({
          transaction: createdTx.walletTx,
          paymentUrl: session.paymentUrl,
        });
      }

      return NextResponse.json({
        transaction: createdTx.walletTx,
        message:
          'Deposit submitted! Your Onion Wallet will be credited automatically once verified.',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Deposit failed';
      if (msg === 'DUPLICATE_TRX_ID') {
        return NextResponse.json(
          { error: 'Duplicate Transaction ID! This TrxID has already been used.' },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: msg }, { status: 500 });
    }
  }

  // ---------------- LOCAL DEMO FALLBACK ----------------
  if (!demoUserId) {
    return NextResponse.json({ error: 'Please sign in first.' }, { status: 401 });
  }
  const demo = getDemoStore();
  const u = demo.users.get(demoUserId);
  if (!u) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  if (normalizedTrx && demo.usedTrxIds.has(normalizedTrx)) {
    return NextResponse.json(
      { error: 'Duplicate Transaction ID! This TrxID has already been used.' },
      { status: 409 }
    );
  }

  const txId = `WTX-${Date.now()}`;
  if (normalizedTrx) {
    demo.usedTrxIds.set(normalizedTrx, {
      trxId: normalizedTrx,
      type: 'wallet_deposit',
      referenceId: txId,
      userId: u.uid,
      paymentMethod: input.paymentMethod,
      amountBdt: input.amountBdt,
      createdAt: now,
    });
  }

  const isManual =
    input.paymentMode === 'manual_trx' || input.paymentMode === 'bank_transfer';

  const walletTx: WalletTransaction = {
    id: txId,
    userId: u.uid,
    userEmail: u.email,
    type: 'deposit',
    amountBdt: input.amountBdt,
    balanceBeforeBdt: u.walletBalanceBdt,
    balanceAfterBdt: u.walletBalanceBdt,
    status: isManual ? 'verifying' : 'pending',
    paymentMethod: input.paymentMethod,
    paymentMode: input.paymentMode,
    trxId: normalizedTrx,
    senderNumber: input.senderNumber?.trim() || null,
    bankName: input.bankName?.trim() || null,
    bankReference: input.bankReference?.trim() || null,
    receiptUrl: input.receiptUrl || null,
    relatedOrderId: null,
    note: isManual
      ? `Manual ${input.paymentMethod.toUpperCase()} deposit submitted (Ref: ${normalizedTrx}).`
      : `Automated ${input.paymentMethod.toUpperCase()} deposit initiated.`,
    createdAt: now,
    updatedAt: now,
  };
  demo.walletTransactions.set(txId, walletTx);

  if (input.paymentMode === 'automated_gateway') {
    const session = await initiateAutomatedGatewaySession({
      targetType: 'wallet_deposit',
      referenceId: txId,
      referenceNumber: txId,
      amountBdt: input.amountBdt,
      paymentMethod: input.paymentMethod,
      customerName: u.displayName,
      customerEmail: u.email,
      customerPhone: u.phone,
    });
    return NextResponse.json({
      transaction: walletTx,
      paymentUrl: session.paymentUrl,
      demoMode: true,
    });
  }

  return NextResponse.json({
    transaction: walletTx,
    message: 'Deposit submitted for instant admin verification!',
    demoMode: true,
  });
}
