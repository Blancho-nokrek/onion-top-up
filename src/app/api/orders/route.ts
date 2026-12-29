import { NextResponse } from 'next/server';
import type {
  Coupon,
  Order,
  UsedTrxRecord,
  UserProfile,
  WalletTransaction,
} from '@/types';
import { getAdminDb, verifyBearerToken } from '@/lib/firebase/admin';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { DEFAULT_COUPONS } from '@/lib/seed-data';
import {
  evaluateCouponRules,
  getGameBySlugServer,
  getPaymentSettingsServer,
} from '@/lib/services/catalog';
import {
  buildTrackingProjection,
  executeAutomatedFulfillment,
} from '@/lib/services/fulfillment';
import { getDemoStore } from '@/lib/services/local-demo-store';
import { sendOrderNotification } from '@/lib/services/notifications';
import { initiateAutomatedGatewaySession } from '@/lib/services/payment-gateway';
import {
  convertBdtToUsd,
  generateOrderNumber,
  normalizeTrxId,
} from '@/lib/utils';
import { createOrderSchema } from '@/lib/validators';

export async function GET(request: Request) {
  const caller = await verifyBearerToken(request);
  const { searchParams } = new URL(request.url);
  const demoUserId = searchParams.get('demoUserId');
  const db = getAdminDb();

  if (db) {
    if (!caller) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    const snap = await db
      .collection('orders')
      .where('userId', '==', caller.uid)
      .limit(50)
      .get();

    const orders = snap.docs
      .map((d) => d.data() as Order)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return NextResponse.json({ orders });
  }

  // Local Demo Fallback
  if (demoUserId) {
    const orders = Array.from(getDemoStore().orders.values())
      .filter((o) => o.userId === demoUserId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return NextResponse.json({ orders, demoMode: true });
  }

  return NextResponse.json({ orders: [] });
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`checkout:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Checkout rate limit reached. Please wait ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  const rawBody = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const parsed = createOrderSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || 'Invalid checkout input.',
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const caller = await verifyBearerToken(request);
  const demoUserId = typeof rawBody?.demoUserId === 'string' ? rawBody.demoUserId : null;

  // 1. Verify Game & Package from authoritative server catalog
  const [{ game, packages }, paymentSettings] = await Promise.all([
    getGameBySlugServer(input.gameSlug),
    getPaymentSettingsServer(),
  ]);

  if (!game) {
    return NextResponse.json({ error: 'Selected game is unavailable.' }, { status: 404 });
  }

  if (game.requiresZoneId && !input.zoneId.trim()) {
    return NextResponse.json(
      { error: `${game.zoneLabel || 'Zone / Server ID'} is required for ${game.title}.` },
      { status: 400 }
    );
  }

  const pkg = packages.find((p) => p.id === input.packageId);
  if (!pkg || !pkg.active) {
    return NextResponse.json(
      { error: 'Selected top-up package is currently unavailable.' },
      { status: 404 }
    );
  }

  if (pkg.stock !== null && pkg.stock <= 0) {
    return NextResponse.json(
      { error: 'Selected package is out of stock. Please pick another package.' },
      { status: 409 }
    );
  }

  // Verify selected payment method is enabled
  if (input.paymentMethod === 'wallet' && !paymentSettings.walletEnabled) {
    return NextResponse.json(
      { error: 'Onion Wallet payments are temporarily disabled.' },
      { status: 400 }
    );
  }
  if (input.paymentMethod !== 'wallet') {
    const methodCfg = paymentSettings[input.paymentMethod];
    if (!methodCfg?.enabled) {
      return NextResponse.json(
        { error: `${input.paymentMethod.toUpperCase()} is currently disabled.` },
        { status: 400 }
      );
    }
  }

  const db = getAdminDb();
  const subtotalBdt = pkg.priceBdt;
  const cleanCouponCode = input.couponCode ? input.couponCode.trim().toUpperCase() : null;

  // 2. Pre-evaluate Coupon if present
  let discountBdt = 0;
  if (cleanCouponCode) {
    let couponDoc: Coupon | null = null;
    if (db) {
      const cSnap = await db.collection('coupons').doc(cleanCouponCode).get();
      couponDoc = cSnap.exists
        ? (cSnap.data() as Coupon)
        : DEFAULT_COUPONS.find((c) => c.code === cleanCouponCode) || null;
    } else {
      couponDoc = getDemoStore().coupons.get(cleanCouponCode) || null;
    }
    const evalRes = evaluateCouponRules(couponDoc, subtotalBdt, game.slug);
    if (!evalRes.valid) {
      return NextResponse.json({ error: evalRes.message }, { status: 400 });
    }
    discountBdt = evalRes.discountBdt;
  }

  const feePercent =
    input.paymentMethod === 'wallet'
      ? 0
      : Number(paymentSettings[input.paymentMethod]?.feePercent || 0);
  const netAfterDiscount = Math.max(1, subtotalBdt - discountBdt);
  const gatewayFeeBdt = Math.round((netAfterDiscount * feePercent) / 100);
  const totalBdt = netAfterDiscount + gatewayFeeBdt;
  const totalUsd = convertBdtToUsd(totalBdt, paymentSettings.usdToBdtRate);

  const orderNumber = generateOrderNumber();
  const orderId = orderNumber;
  const now = new Date().toISOString();

  const normalizedTrx =
    input.paymentMode === 'manual_trx' && input.trxId
      ? normalizeTrxId(input.trxId)
      : input.paymentMode === 'bank_transfer' && input.bankReference
      ? normalizeTrxId(input.bankReference)
      : null;

  // ==========================================================================
  // CLOUD FIRESTORE ATOMIC EXECUTION
  // ==========================================================================
  if (db) {
    const userId = caller?.uid || null;

    if (input.paymentMethod === 'wallet' && !userId) {
      return NextResponse.json(
        { error: 'Please sign in to pay with your Onion Wallet.' },
        { status: 401 }
      );
    }

    try {
      const createdOrder = await db.runTransaction(async (tx) => {
        // A. Duplicate TrxID Check & Reservation
        if (normalizedTrx) {
          const trxRef = db.collection('used_trx_ids').doc(normalizedTrx);
          const trxSnap = await tx.get(trxRef);
          if (trxSnap.exists) {
            throw new Error('DUPLICATE_TRX_ID');
          }
        }

        // B. Wallet Balance Check & Atomic Deduction
        let userSnapData: UserProfile | null = null;
        if (input.paymentMethod === 'wallet' && userId) {
          const userRef = db.collection('users').doc(userId);
          const userSnap = await tx.get(userRef);
          if (!userSnap.exists) {
            throw new Error('USER_PROFILE_NOT_FOUND');
          }
          userSnapData = userSnap.data() as UserProfile;
          if (userSnapData.isBanned) {
            throw new Error('ACCOUNT_SUSPENDED');
          }
          if ((userSnapData.walletBalanceBdt || 0) < totalBdt) {
            throw new Error('INSUFFICIENT_WALLET_BALANCE');
          }
        }

        // C. Stock Check (if finite stock exists in Firestore)
        const pkgRef = db.collection('packages').doc(pkg.id);
        const pkgSnap = await tx.get(pkgRef);
        if (pkgSnap.exists) {
          const liveStock = pkgSnap.data()?.stock;
          if (typeof liveStock === 'number') {
            if (liveStock <= 0) throw new Error('OUT_OF_STOCK');
            tx.update(pkgRef, { stock: liveStock - 1, updatedAt: now });
          }
        }

        // D. Coupon Usage Increment
        if (cleanCouponCode) {
          const couponRef = db.collection('coupons').doc(cleanCouponCode);
          const cSnap = await tx.get(couponRef);
          if (cSnap.exists) {
            const cData = cSnap.data() as Coupon;
            if (cData.usageLimit > 0 && cData.usedCount >= cData.usageLimit) {
              throw new Error('COUPON_LIMIT_EXCEEDED');
            }
            tx.update(couponRef, { usedCount: (cData.usedCount || 0) + 1 });
          }
        }

        // E. Reserve TrxID atomically
        if (normalizedTrx) {
          const trxRecord: UsedTrxRecord = {
            trxId: normalizedTrx,
            type: 'order',
            referenceId: orderId,
            userId,
            paymentMethod: input.paymentMethod,
            amountBdt: totalBdt,
            createdAt: now,
          };
          tx.set(db.collection('used_trx_ids').doc(normalizedTrx), trxRecord);
        }

        // F. Deduct Onion Wallet & Record Wallet Transaction
        if (input.paymentMethod === 'wallet' && userId && userSnapData) {
          const before = Number(userSnapData.walletBalanceBdt || 0);
          const after = Number((before - totalBdt).toFixed(2));
          tx.update(db.collection('users').doc(userId), {
            walletBalanceBdt: after,
            totalOrders: (userSnapData.totalOrders || 0) + 1,
            totalSpentBdt: Number(((userSnapData.totalSpentBdt || 0) + totalBdt).toFixed(2)),
            updatedAt: now,
          });

          const wtxRef = db.collection('wallet_transactions').doc();
          const wtx: WalletTransaction = {
            id: wtxRef.id,
            userId,
            userEmail: userSnapData.email || input.customerEmail,
            type: 'purchase',
            amountBdt: totalBdt,
            balanceBeforeBdt: before,
            balanceAfterBdt: after,
            status: 'completed',
            paymentMethod: 'wallet',
            paymentMode: 'wallet',
            trxId: null,
            senderNumber: null,
            bankName: null,
            bankReference: null,
            receiptUrl: null,
            relatedOrderId: orderId,
            note: `Instant Top-Up: ${game.title} — ${pkg.name}`,
            createdAt: now,
            updatedAt: now,
          };
          tx.set(wtxRef, wtx);
        }

        // G. Determine initial Payment & Order status
        const isWalletPaid = input.paymentMethod === 'wallet';
        const isManualVerify =
          input.paymentMode === 'manual_trx' || input.paymentMode === 'bank_transfer';

        const paymentStatus = isWalletPaid
          ? 'paid'
          : isManualVerify
          ? 'verifying'
          : 'pending';

        const orderStatus = isWalletPaid
          ? 'processing'
          : isManualVerify
          ? 'verifying'
          : 'pending_payment';

        const initialNote = isWalletPaid
          ? 'Paid instantly via Onion Wallet. Starting automated delivery.'
          : isManualVerify
          ? `Payment details submitted (${input.paymentMethod.toUpperCase()} Ref: ${normalizedTrx}). Verifying transaction.`
          : `Order created. Awaiting ${input.paymentMethod.toUpperCase()} automated gateway confirmation.`;

        const orderDoc: Order = {
          id: orderId,
          orderNumber,
          userId,
          customerEmail: input.customerEmail,
          customerPhone: input.customerPhone || '',
          gameId: game.id,
          gameSlug: game.slug,
          gameTitle: game.title,
          packageId: pkg.id,
          packageName: pkg.name,
          supplierSku: pkg.supplierSku,
          playerUid: input.playerUid.trim(),
          zoneId: input.zoneId.trim(),
          verifiedPlayerName: input.verifiedPlayerName.trim(),
          currency: input.currency,
          exchangeRate: paymentSettings.usdToBdtRate,
          subtotalBdt,
          discountBdt,
          gatewayFeeBdt,
          totalBdt,
          totalUsd,
          couponCode: cleanCouponCode,
          paymentMethod: input.paymentMethod,
          paymentMode: input.paymentMode,
          paymentStatus,
          orderStatus,
          trxId: normalizedTrx,
          senderNumber: input.senderNumber?.trim() || null,
          bankName: input.bankName?.trim() || null,
          bankReference: input.bankReference?.trim() || null,
          receiptUrl: input.receiptUrl || null,
          gatewayInvoiceId: null,
          gatewayPaymentUrl: null,
          fulfillment: {
            attempts: 0,
            idempotencyKey: `idem_${orderId}_init`,
          },
          statusHistory: [
            {
              status: orderStatus,
              note: initialNote,
              timestamp: now,
              actor: 'customer',
            },
          ],
          refundedToWallet: false,
          createdAt: now,
          updatedAt: now,
        };

        tx.set(db.collection('orders').doc(orderId), orderDoc);
        tx.set(
          db.collection('order_tracking').doc(orderId),
          buildTrackingProjection(orderDoc)
        );

        return orderDoc;
      });

      // Post-Transaction Actions:
      // 1) Onion Wallet -> Immediate Automated Top-Up Fulfillment!
      if (createdOrder.paymentMethod === 'wallet') {
        const fulfilled =
          (await executeAutomatedFulfillment(createdOrder.id)) || createdOrder;
        return NextResponse.json({
          order: fulfilled,
          redirectUrl: `/track-order?order=${encodeURIComponent(fulfilled.orderNumber)}`,
        });
      }

      // 2) Automated Gateway -> Initiate Gateway Session & Return Checkout URL
      if (createdOrder.paymentMode === 'automated_gateway') {
        const session = await initiateAutomatedGatewaySession({
          targetType: 'order',
          referenceId: createdOrder.id,
          referenceNumber: createdOrder.orderNumber,
          amountBdt: createdOrder.totalBdt,
          paymentMethod: createdOrder.paymentMethod,
          customerName: createdOrder.verifiedPlayerName || 'Onion Gamer',
          customerEmail: createdOrder.customerEmail,
          customerPhone: createdOrder.customerPhone,
        });

        await db.collection('orders').doc(createdOrder.id).update({
          gatewayInvoiceId: session.invoiceId,
          gatewayPaymentUrl: session.paymentUrl,
          updatedAt: new Date().toISOString(),
        });

        await sendOrderNotification('order_created', createdOrder);

        return NextResponse.json({
          order: {
            ...createdOrder,
            gatewayInvoiceId: session.invoiceId,
            gatewayPaymentUrl: session.paymentUrl,
          },
          paymentUrl: session.paymentUrl,
        });
      }

      // 3) Manual TrxID / Direct Bank Transfer -> Notify Customer & Super Admin
      await Promise.all([
        sendOrderNotification('order_created', createdOrder),
        sendOrderNotification('admin_manual_payment_alert', createdOrder),
      ]);

      return NextResponse.json({
        order: createdOrder,
        redirectUrl: `/track-order?order=${encodeURIComponent(createdOrder.orderNumber)}`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Checkout failed';
      if (msg === 'DUPLICATE_TRX_ID') {
        return NextResponse.json(
          {
            error:
              'Duplicate Transaction ID detected! This TrxID / Bank Reference has already been submitted.',
          },
          { status: 409 }
        );
      }
      if (msg === 'INSUFFICIENT_WALLET_BALANCE') {
        return NextResponse.json(
          {
            error:
              'Insufficient Onion Wallet balance. Please add money to your wallet or choose bKash, Nagad, Rocket, or Bank.',
          },
          { status: 400 }
        );
      }
      if (msg === 'OUT_OF_STOCK') {
        return NextResponse.json(
          { error: 'This package just sold out. Please choose another denomination.' },
          { status: 409 }
        );
      }
      if (msg === 'COUPON_LIMIT_EXCEEDED') {
        return NextResponse.json(
          { error: 'This promo code has reached its redemption limit.' },
          { status: 409 }
        );
      }
      if (msg === 'ACCOUNT_SUSPENDED') {
        return NextResponse.json(
          { error: 'Your account is restricted. Contact support.' },
          { status: 403 }
        );
      }
      return NextResponse.json({ error: msg }, { status: 500 });
    }
  }

  // ==========================================================================
  // LOCAL DEMO MODE FALLBACK (When Firebase Admin .env is not configured yet)
  // ==========================================================================
  const demo = getDemoStore();
  if (normalizedTrx && demo.usedTrxIds.has(normalizedTrx)) {
    return NextResponse.json(
      {
        error:
          'Duplicate Transaction ID detected! This TrxID / Bank Reference has already been used.',
      },
      { status: 409 }
    );
  }

  if (input.paymentMethod === 'wallet') {
    if (!demoUserId) {
      return NextResponse.json(
        { error: 'Please sign in to pay with your Onion Wallet.' },
        { status: 401 }
      );
    }
    const u = demo.users.get(demoUserId);
    if (!u || u.walletBalanceBdt < totalBdt) {
      return NextResponse.json(
        {
          error:
            'Insufficient Onion Wallet balance. Add money first or select bKash, Nagad, Rocket, or Bank.',
        },
        { status: 400 }
      );
    }
    const before = u.walletBalanceBdt;
    const after = Number((before - totalBdt).toFixed(2));
    u.walletBalanceBdt = after;
    u.totalOrders += 1;
    u.totalSpentBdt += totalBdt;
    demo.users.set(u.uid, u);

    const wtxId = `wtx_${Date.now()}`;
    demo.walletTransactions.set(wtxId, {
      id: wtxId,
      userId: u.uid,
      userEmail: u.email,
      type: 'purchase',
      amountBdt: totalBdt,
      balanceBeforeBdt: before,
      balanceAfterBdt: after,
      status: 'completed',
      paymentMethod: 'wallet',
      paymentMode: 'wallet',
      trxId: null,
      senderNumber: null,
      bankName: null,
      bankReference: null,
      receiptUrl: null,
      relatedOrderId: orderId,
      note: `Instant Top-Up: ${game.title} — ${pkg.name}`,
      createdAt: now,
      updatedAt: now,
    });
  }

  if (normalizedTrx) {
    demo.usedTrxIds.set(normalizedTrx, {
      trxId: normalizedTrx,
      type: 'order',
      referenceId: orderId,
      userId: demoUserId,
      paymentMethod: input.paymentMethod,
      amountBdt: totalBdt,
      createdAt: now,
    });
  }

  const isWallet = input.paymentMethod === 'wallet';
  const isManual =
    input.paymentMode === 'manual_trx' || input.paymentMode === 'bank_transfer';

  const orderDoc: Order = {
    id: orderId,
    orderNumber,
    userId: demoUserId,
    customerEmail: input.customerEmail,
    customerPhone: input.customerPhone || '',
    gameId: game.id,
    gameSlug: game.slug,
    gameTitle: game.title,
    packageId: pkg.id,
    packageName: pkg.name,
    supplierSku: pkg.supplierSku,
    playerUid: input.playerUid.trim(),
    zoneId: input.zoneId.trim(),
    verifiedPlayerName: input.verifiedPlayerName.trim(),
    currency: input.currency,
    exchangeRate: paymentSettings.usdToBdtRate,
    subtotalBdt,
    discountBdt,
    gatewayFeeBdt,
    totalBdt,
    totalUsd,
    couponCode: cleanCouponCode,
    paymentMethod: input.paymentMethod,
    paymentMode: input.paymentMode,
    paymentStatus: isWallet ? 'paid' : isManual ? 'verifying' : 'pending',
    orderStatus: isWallet ? 'processing' : isManual ? 'verifying' : 'pending_payment',
    trxId: normalizedTrx,
    senderNumber: input.senderNumber?.trim() || null,
    bankName: input.bankName?.trim() || null,
    bankReference: input.bankReference?.trim() || null,
    receiptUrl: input.receiptUrl || null,
    gatewayInvoiceId: null,
    gatewayPaymentUrl: null,
    fulfillment: {
      attempts: 0,
      idempotencyKey: `idem_${orderId}_init`,
    },
    statusHistory: [
      {
        status: isWallet ? 'processing' : isManual ? 'verifying' : 'pending_payment',
        note: isWallet
          ? 'Paid instantly via Onion Wallet.'
          : isManual
          ? `Manual ${input.paymentMethod.toUpperCase()} payment submitted (Ref: ${normalizedTrx}).`
          : `Awaiting ${input.paymentMethod.toUpperCase()} automated gateway payment.`,
        timestamp: now,
        actor: 'customer',
      },
    ],
    refundedToWallet: false,
    createdAt: now,
    updatedAt: now,
  };

  demo.orders.set(orderId, orderDoc);
  demo.orderTracking.set(orderId, buildTrackingProjection(orderDoc));

  if (isWallet) {
    const fulfilled = (await executeAutomatedFulfillment(orderId)) || orderDoc;
    return NextResponse.json({
      order: fulfilled,
      redirectUrl: `/track-order?order=${encodeURIComponent(fulfilled.orderNumber)}`,
      demoMode: true,
    });
  }

  if (orderDoc.paymentMode === 'automated_gateway' && input.paymentMethod !== 'wallet') {
    const session = await initiateAutomatedGatewaySession({
      targetType: 'order',
      referenceId: orderDoc.id,
      referenceNumber: orderDoc.orderNumber,
      amountBdt: orderDoc.totalBdt,
      paymentMethod: input.paymentMethod,
      customerName: orderDoc.verifiedPlayerName || 'Onion Gamer',
      customerEmail: orderDoc.customerEmail,
      customerPhone: orderDoc.customerPhone,
    });
    orderDoc.gatewayInvoiceId = session.invoiceId;
    orderDoc.gatewayPaymentUrl = session.paymentUrl;
    demo.orders.set(orderId, orderDoc);

    return NextResponse.json({
      order: orderDoc,
      paymentUrl: session.paymentUrl,
      demoMode: true,
    });
  }

  return NextResponse.json({
    order: orderDoc,
    redirectUrl: `/track-order?order=${encodeURIComponent(orderDoc.orderNumber)}`,
    demoMode: true,
  });
}
