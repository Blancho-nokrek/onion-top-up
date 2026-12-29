import { NextResponse } from 'next/server';
import type { Order, UsedTrxRecord, UserProfile, WalletTransaction } from '@/types';
import { getAdminDb } from '@/lib/firebase/admin';
import {
  buildTrackingProjection,
  executeAutomatedFulfillment,
} from '@/lib/services/fulfillment';
import { getDemoStore } from '@/lib/services/local-demo-store';
import { sendOrderNotification } from '@/lib/services/notifications';
import { verifyGatewaySignature } from '@/lib/services/payment-gateway';
import { normalizeTrxId } from '@/lib/utils';
import { paymentWebhookSchema } from '@/lib/validators';

export async function POST(request: Request) {
  const rawBody = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!rawBody) {
    return NextResponse.json({ error: 'Invalid webhook payload' }, { status: 400 });
  }

  // Normalize external UddoktaPay webhook payloads if received directly from UddoktaPay IPN
  let normalizedInput = rawBody;
  const uddoktaHeaderKey = request.headers.get('rt-uddoktapay-api-key');
  if (
    uddoktaHeaderKey &&
    process.env.UDDOKTAPAY_API_KEY &&
    uddoktaHeaderKey === process.env.UDDOKTAPAY_API_KEY &&
    rawBody.metadata &&
    typeof rawBody.metadata === 'object'
  ) {
    const meta = rawBody.metadata as Record<string, string>;
    normalizedInput = {
      provider: 'uddoktapay',
      targetType: meta.target_type || 'order',
      referenceId: meta.reference_id,
      invoiceId: String(rawBody.invoice_id || meta.invoice_id || ''),
      trxId: String(rawBody.transaction_id || rawBody.invoice_id || ''),
      paymentMethod: meta.payment_method || 'bkash',
      senderNumber: String(rawBody.sender_number || ''),
      amountBdt: Number(rawBody.amount || 0),
      status: String(rawBody.status || 'COMPLETED').toUpperCase(),
      signature: 'UDDOKTAPAY_HEADER_VERIFIED',
    };
  }

  const parsed = paymentWebhookSchema.safeParse(normalizedInput);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Malformed webhook payload' },
      { status: 400 }
    );
  }

  const payload = parsed.data;

  // Verify cryptographic signature unless header-verified by UddoktaPay API key
  if (payload.signature !== 'UDDOKTAPAY_HEADER_VERIFIED') {
    const sigValid = verifyGatewaySignature(
      {
        targetType: payload.targetType,
        referenceId: payload.referenceId,
        invoiceId: payload.invoiceId,
        amountBdt: payload.amountBdt,
        status: payload.status,
      },
      payload.signature
    );

    if (!sigValid) {
      return NextResponse.json(
        { error: 'Invalid webhook HMAC signature' },
        { status: 401 }
      );
    }
  }

  const normalizedTrx = normalizeTrxId(payload.trxId);
  const now = new Date().toISOString();
  const db = getAdminDb();

  // ==========================================================================
  // CLOUD FIRESTORE WEBHOOK PROCESSING
  // ==========================================================================
  if (db) {
    if (payload.targetType === 'order') {
      const orderRef = db.collection('orders').doc(payload.referenceId);
      const trackingRef = db.collection('order_tracking').doc(payload.referenceId);

      try {
        const result = await db.runTransaction(async (tx) => {
          const snap = await tx.get(orderRef);
          if (!snap.exists) throw new Error('ORDER_NOT_FOUND');
          const current = snap.data() as Order;

          // Idempotent guard: duplicate webhook callbacks return cleanly
          if (current.paymentStatus === 'paid') {
            return { alreadyPaid: true, order: current };
          }

          if (payload.status !== 'COMPLETED') {
            const failedOrder: Order = {
              ...current,
              paymentStatus: 'failed',
              orderStatus: 'failed',
              statusHistory: [
                ...current.statusHistory,
                {
                  status: 'failed',
                  note: `Automated ${payload.paymentMethod.toUpperCase()} gateway reported ${payload.status}.`,
                  timestamp: now,
                  actor: 'gateway',
                },
              ],
              updatedAt: now,
            };
            tx.set(orderRef, failedOrder);
            tx.set(trackingRef, buildTrackingProjection(failedOrder));
            return { alreadyPaid: false, order: failedOrder };
          }

          // Check TrxID uniqueness
          const trxRef = db.collection('used_trx_ids').doc(normalizedTrx);
          const trxSnap = await tx.get(trxRef);
          if (trxSnap.exists && trxSnap.data()?.referenceId !== current.id) {
            throw new Error('DUPLICATE_TRX_ID');
          }

          const trxRecord: UsedTrxRecord = {
            trxId: normalizedTrx,
            type: 'order',
            referenceId: current.id,
            userId: current.userId,
            paymentMethod: payload.paymentMethod,
            amountBdt: current.totalBdt,
            createdAt: now,
          };
          tx.set(trxRef, trxRecord);

          // Update user aggregate counters if user is logged in
          if (current.userId) {
            const uRef = db.collection('users').doc(current.userId);
            const uSnap = await tx.get(uRef);
            if (uSnap.exists) {
              const uData = uSnap.data() as UserProfile;
              tx.update(uRef, {
                totalOrders: (uData.totalOrders || 0) + 1,
                totalSpentBdt: Number(((uData.totalSpentBdt || 0) + current.totalBdt).toFixed(2)),
                updatedAt: now,
              });
            }
          }

          const paidOrder: Order = {
            ...current,
            paymentStatus: 'paid',
            orderStatus: 'processing',
            trxId: normalizedTrx,
            senderNumber: payload.senderNumber || current.senderNumber,
            gatewayInvoiceId: payload.invoiceId,
            statusHistory: [
              ...current.statusHistory,
              {
                status: 'processing',
                note: `Automated ${payload.paymentMethod.toUpperCase()} payment verified (TrxID: ${normalizedTrx}). Starting instant delivery.`,
                timestamp: now,
                actor: 'gateway',
              },
            ],
            updatedAt: now,
          };

          tx.set(orderRef, paidOrder);
          tx.set(trackingRef, buildTrackingProjection(paidOrder));
          return { alreadyPaid: false, order: paidOrder };
        });

        if (result.alreadyPaid) {
          return NextResponse.json({
            ok: true,
            idempotent: true,
            order: result.order,
          });
        }

        if (result.order.paymentStatus === 'paid') {
          await sendOrderNotification('payment_verified', result.order);
          const delivered =
            (await executeAutomatedFulfillment(result.order.id)) || result.order;
          return NextResponse.json({ ok: true, order: delivered });
        }

        return NextResponse.json({ ok: true, order: result.order });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Webhook processing failed';
        if (msg === 'DUPLICATE_TRX_ID') {
          return NextResponse.json(
            { error: 'Duplicate Transaction ID rejected' },
            { status: 409 }
          );
        }
        return NextResponse.json({ error: msg }, { status: 500 });
      }
    }

    // Wallet Deposit Automated Webhook
    const wtxRef = db.collection('wallet_transactions').doc(payload.referenceId);
    try {
      const txResult = await db.runTransaction(async (tx) => {
        const wSnap = await tx.get(wtxRef);
        if (!wSnap.exists) throw new Error('WALLET_TX_NOT_FOUND');
        const current = wSnap.data() as WalletTransaction;

        if (current.status === 'completed') {
          return current;
        }

        if (payload.status !== 'COMPLETED') {
          const rejected: WalletTransaction = {
            ...current,
            status: 'rejected',
            note: `Gateway payment ${payload.status}`,
            updatedAt: now,
          };
          tx.set(wtxRef, rejected);
          return rejected;
        }

        const trxRef = db.collection('used_trx_ids').doc(normalizedTrx);
        const trxSnap = await tx.get(trxRef);
        if (trxSnap.exists && trxSnap.data()?.referenceId !== current.id) {
          throw new Error('DUPLICATE_TRX_ID');
        }

        const userRef = db.collection('users').doc(current.userId);
        const uSnap = await tx.get(userRef);
        if (!uSnap.exists) throw new Error('USER_NOT_FOUND');
        const uData = uSnap.data() as UserProfile;

        const before = Number(uData.walletBalanceBdt || 0);
        const after = Number((before + current.amountBdt).toFixed(2));

        tx.set(trxRef, {
          trxId: normalizedTrx,
          type: 'wallet_deposit',
          referenceId: current.id,
          userId: current.userId,
          paymentMethod: payload.paymentMethod,
          amountBdt: current.amountBdt,
          createdAt: now,
        } satisfies UsedTrxRecord);

        tx.update(userRef, {
          walletBalanceBdt: after,
          updatedAt: now,
        });

        const completed: WalletTransaction = {
          ...current,
          status: 'completed',
          trxId: normalizedTrx,
          senderNumber: payload.senderNumber || current.senderNumber,
          balanceBeforeBdt: before,
          balanceAfterBdt: after,
          note: `Onion Wallet funded via automated ${payload.paymentMethod.toUpperCase()} (TrxID: ${normalizedTrx})`,
          updatedAt: now,
        };
        tx.set(wtxRef, completed);
        return completed;
      });

      return NextResponse.json({ ok: true, walletTransaction: txResult });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Wallet webhook error';
      return NextResponse.json({ error: msg }, { status: msg === 'DUPLICATE_TRX_ID' ? 409 : 500 });
    }
  }

  // ==========================================================================
  // LOCAL DEMO MODE WEBHOOK FALLBACK
  // ==========================================================================
  const demo = getDemoStore();
  if (payload.targetType === 'order') {
    const current = demo.orders.get(payload.referenceId);
    if (!current) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }
    if (current.paymentStatus === 'paid') {
      return NextResponse.json({ ok: true, idempotent: true, order: current });
    }
    if (payload.status !== 'COMPLETED') {
      current.paymentStatus = 'failed';
      current.orderStatus = 'failed';
      current.statusHistory.push({
        status: 'failed',
        note: `Gateway payment ${payload.status}.`,
        timestamp: now,
        actor: 'gateway',
      });
      current.updatedAt = now;
      demo.orders.set(current.id, current);
      demo.orderTracking.set(current.id, buildTrackingProjection(current));
      return NextResponse.json({ ok: true, order: current });
    }

    const existingTrx = demo.usedTrxIds.get(normalizedTrx);
    if (existingTrx && existingTrx.referenceId !== current.id) {
      return NextResponse.json({ error: 'Duplicate Transaction ID' }, { status: 409 });
    }

    demo.usedTrxIds.set(normalizedTrx, {
      trxId: normalizedTrx,
      type: 'order',
      referenceId: current.id,
      userId: current.userId,
      paymentMethod: payload.paymentMethod,
      amountBdt: current.totalBdt,
      createdAt: now,
    });

    current.paymentStatus = 'paid';
    current.orderStatus = 'processing';
    current.trxId = normalizedTrx;
    current.senderNumber = payload.senderNumber || current.senderNumber;
    current.statusHistory.push({
      status: 'processing',
      note: `Automated ${payload.paymentMethod.toUpperCase()} payment verified (TrxID: ${normalizedTrx}).`,
      timestamp: now,
      actor: 'gateway',
    });
    current.updatedAt = now;
    demo.orders.set(current.id, current);
    demo.orderTracking.set(current.id, buildTrackingProjection(current));

    const delivered = (await executeAutomatedFulfillment(current.id)) || current;
    return NextResponse.json({ ok: true, order: delivered, demoMode: true });
  }

  // Demo Wallet Deposit Webhook
  const wtx = demo.walletTransactions.get(payload.referenceId);
  if (!wtx) return NextResponse.json({ error: 'Wallet transaction not found' }, { status: 404 });
  if (wtx.status === 'completed') return NextResponse.json({ ok: true, walletTransaction: wtx });

  if (payload.status === 'COMPLETED') {
    const u = demo.users.get(wtx.userId);
    if (u) {
      const before = u.walletBalanceBdt;
      const after = Number((before + wtx.amountBdt).toFixed(2));
      u.walletBalanceBdt = after;
      demo.users.set(u.uid, u);
      wtx.balanceBeforeBdt = before;
      wtx.balanceAfterBdt = after;
      wtx.status = 'completed';
      wtx.trxId = normalizedTrx;
      wtx.updatedAt = now;
      demo.walletTransactions.set(wtx.id, wtx);
    }
  } else {
    wtx.status = 'rejected';
    wtx.updatedAt = now;
    demo.walletTransactions.set(wtx.id, wtx);
  }
  return NextResponse.json({ ok: true, walletTransaction: wtx, demoMode: true });
}
