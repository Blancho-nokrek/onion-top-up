import { NextResponse } from 'next/server';
import type {
  Coupon,
  FulfillmentLog,
  Game,
  Order,
  OrderStatus,
  PaymentSettings,
  SupplierApiSettings,
  TopUpPackage,
  UserProfile,
  WalletTransaction,
} from '@/types';
import { getAdminAuth, getAdminDb, verifyBearerToken } from '@/lib/firebase/admin';
import {
  DEFAULT_COUPONS,
  DEFAULT_GAMES,
  DEFAULT_PACKAGES,
  DEFAULT_PAYMENT_SETTINGS,
  DEFAULT_SUPPLIER_SETTINGS,
} from '@/lib/seed-data';
import {
  buildTrackingProjection,
  executeAutomatedFulfillment,
} from '@/lib/services/fulfillment';
import { getDemoStore } from '@/lib/services/local-demo-store';
import { sendOrderNotification } from '@/lib/services/notifications';
import { isSuperAdminEmail, SUPER_ADMIN_EMAIL } from '@/lib/utils';

async function authorizeAdmin(
  request: Request,
  demoEmail?: string | null
): Promise<{ authorized: boolean; adminEmail: string; isLiveDb: boolean }> {
  const db = getAdminDb();
  if (db) {
    const caller = await verifyBearerToken(request);
    if (!caller || !caller.isAdmin) {
      return { authorized: false, adminEmail: '', isLiveDb: true };
    }
    return { authorized: true, adminEmail: caller.email, isLiveDb: true };
  }

  // In local unconfigured demo mode, enforce blanchonokreksk@gmail.com demo login
  const headerDemoEmail = request.headers.get('x-demo-email') || demoEmail || '';
  if (isSuperAdminEmail(headerDemoEmail)) {
    return { authorized: true, adminEmail: SUPER_ADMIN_EMAIL, isLiveDb: false };
  }
  return { authorized: false, adminEmail: '', isLiveDb: false };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const authCheck = await authorizeAdmin(request, searchParams.get('demoEmail'));
  if (!authCheck.authorized) {
    return NextResponse.json(
      { error: 'Forbidden: Restricted to blanchonokreksk@gmail.com and authorized admins.' },
      { status: 403 }
    );
  }

  const db = getAdminDb();
  if (db) {
    const [
      ordersSnap,
      usersSnap,
      gamesSnap,
      packagesSnap,
      couponsSnap,
      walletTxSnap,
      logsSnap,
      paySettingsSnap,
      supSettingsSnap,
    ] = await Promise.all([
      db.collection('orders').limit(150).get(),
      db.collection('users').limit(150).get(),
      db.collection('games').get(),
      db.collection('packages').get(),
      db.collection('coupons').get(),
      db.collection('wallet_transactions').limit(100).get(),
      db.collection('fulfillment_logs').limit(80).get(),
      db.collection('settings').doc('payment_methods').get(),
      db.collection('settings').doc('supplier_api').get(),
    ]);

    const orders = ordersSnap.docs
      .map((d) => d.data() as Order)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const users = usersSnap.docs.map((d) => d.data() as UserProfile);
    const games = gamesSnap.empty
      ? DEFAULT_GAMES
      : gamesSnap.docs
          .map((d) => d.data() as Game)
          .sort((a, b) => a.popularRank - b.popularRank);
    const packages = packagesSnap.empty
      ? DEFAULT_PACKAGES
      : packagesSnap.docs
          .map((d) => d.data() as TopUpPackage)
          .sort((a, b) => a.sortOrder - b.sortOrder);
    const coupons = couponsSnap.empty
      ? DEFAULT_COUPONS
      : couponsSnap.docs.map((d) => d.data() as Coupon);
    const walletTransactions = walletTxSnap.docs
      .map((d) => d.data() as WalletTransaction)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const fulfillmentLogs = logsSnap.docs
      .map((d) => d.data() as FulfillmentLog)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const paymentSettings: PaymentSettings = paySettingsSnap.exists
      ? { ...DEFAULT_PAYMENT_SETTINGS, ...(paySettingsSnap.data() as Partial<PaymentSettings>) }
      : DEFAULT_PAYMENT_SETTINGS;

    const supplierSettings: SupplierApiSettings = supSettingsSnap.exists
      ? {
          ...DEFAULT_SUPPLIER_SETTINGS,
          ...(supSettingsSnap.data() as Partial<SupplierApiSettings>),
        }
      : DEFAULT_SUPPLIER_SETTINGS;

    return NextResponse.json({
      isFirestoreSeeded: !gamesSnap.empty,
      orders,
      users,
      games,
      packages,
      coupons,
      walletTransactions,
      fulfillmentLogs,
      paymentSettings,
      supplierSettings,
    });
  }

  // Demo Store Admin Snapshot
  const demo = getDemoStore();
  return NextResponse.json({
    demoMode: true,
    isFirestoreSeeded: true,
    orders: Array.from(demo.orders.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    ),
    users: Array.from(demo.users.values()),
    games: Array.from(demo.games.values()).sort((a, b) => a.popularRank - b.popularRank),
    packages: Array.from(demo.packages.values()).sort((a, b) => a.sortOrder - b.sortOrder),
    coupons: Array.from(demo.coupons.values()),
    walletTransactions: Array.from(demo.walletTransactions.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    ),
    fulfillmentLogs: Array.from(demo.fulfillmentLogs.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    ),
    paymentSettings: demo.paymentSettings,
    supplierSettings: demo.supplierSettings,
  });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body.action !== 'string') {
    return NextResponse.json({ error: 'Invalid admin action' }, { status: 400 });
  }

  const authCheck = await authorizeAdmin(
    request,
    typeof body.demoEmail === 'string' ? body.demoEmail : null
  );
  if (!authCheck.authorized) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const action = body.action;
  const db = getAdminDb();
  const now = new Date().toISOString();

  // --------------------------------------------------------------------------
  // 1. ONE-CLICK SEED FIRESTORE DATABASE
  // --------------------------------------------------------------------------
  if (action === 'seed_database') {
    if (!db) {
      return NextResponse.json({
        ok: true,
        message: 'Local Demo Store already initialized with sample catalog & configs.',
      });
    }
    const batch = db.batch();
    for (const game of DEFAULT_GAMES) {
      batch.set(db.collection('games').doc(game.id), game, { merge: true });
    }
    for (const pkg of DEFAULT_PACKAGES) {
      batch.set(db.collection('packages').doc(pkg.id), pkg, { merge: true });
    }
    for (const coupon of DEFAULT_COUPONS) {
      batch.set(db.collection('coupons').doc(coupon.code), coupon, { merge: true });
    }
    batch.set(
      db.collection('settings').doc('payment_methods'),
      DEFAULT_PAYMENT_SETTINGS,
      { merge: true }
    );
    batch.set(
      db.collection('settings').doc('supplier_api'),
      DEFAULT_SUPPLIER_SETTINGS,
      { merge: true }
    );
    await batch.commit();

    return NextResponse.json({
      ok: true,
      message: `Seeded ${DEFAULT_GAMES.length} games, ${DEFAULT_PACKAGES.length} packages, ${DEFAULT_COUPONS.length} coupons, and default bKash/Nagad/Rocket/Bank settings.`,
    });
  }

  // --------------------------------------------------------------------------
  // 2. APPROVE OR REJECT MANUAL ORDER PAYMENT (1-Click Approve & Auto-Fulfill)
  // --------------------------------------------------------------------------
  if (action === 'approve_order_payment' || action === 'reject_order_payment') {
    const orderId = String(body.orderId || '');
    if (!orderId) return NextResponse.json({ error: 'orderId required' }, { status: 400 });

    if (db) {
      const orderRef = db.collection('orders').doc(orderId);
      const trackingRef = db.collection('order_tracking').doc(orderId);

      const updatedOrder = await db.runTransaction(async (tx) => {
        const snap = await tx.get(orderRef);
        if (!snap.exists) throw new Error('Order not found');
        const current = snap.data() as Order;

        if (action === 'approve_order_payment') {
          if (current.userId && current.paymentStatus !== 'paid') {
            const uRef = db.collection('users').doc(current.userId);
            const uSnap = await tx.get(uRef);
            if (uSnap.exists) {
              const u = uSnap.data() as UserProfile;
              tx.update(uRef, {
                totalOrders: (u.totalOrders || 0) + 1,
                totalSpentBdt: Number(((u.totalSpentBdt || 0) + current.totalBdt).toFixed(2)),
                updatedAt: now,
              });
            }
          }

          const next: Order = {
            ...current,
            paymentStatus: 'paid',
            orderStatus: 'processing',
            statusHistory: [
              ...current.statusHistory,
              {
                status: 'processing',
                note: `Payment verified & approved by Admin (${authCheck.adminEmail}). Triggering automated top-up delivery.`,
                timestamp: now,
                actor: 'admin',
              },
            ],
            updatedAt: now,
          };
          tx.set(orderRef, next);
          tx.set(trackingRef, buildTrackingProjection(next));
          return next;
        }

        const rejected: Order = {
          ...current,
          paymentStatus: 'failed',
          orderStatus: 'failed',
          statusHistory: [
            ...current.statusHistory,
            {
              status: 'failed',
              note: String(
                body.reason ||
                  `Payment verification rejected by Admin (${authCheck.adminEmail}).`
              ),
              timestamp: now,
              actor: 'admin',
            },
          ],
          updatedAt: now,
        };
        tx.set(orderRef, rejected);
        tx.set(trackingRef, buildTrackingProjection(rejected));
        return rejected;
      });

      if (action === 'approve_order_payment') {
        await sendOrderNotification('payment_verified', updatedOrder);
        const fulfilled =
          (await executeAutomatedFulfillment(updatedOrder.id)) || updatedOrder;
        return NextResponse.json({ ok: true, order: fulfilled });
      }

      return NextResponse.json({ ok: true, order: updatedOrder });
    }

    // Demo Store Approval
    const demo = getDemoStore();
    const current = demo.orders.get(orderId);
    if (!current) return NextResponse.json({ error: 'Order not found' }, { status: 404 });

    if (action === 'approve_order_payment') {
      current.paymentStatus = 'paid';
      current.orderStatus = 'processing';
      current.statusHistory.push({
        status: 'processing',
        note: `Payment approved by Admin (${authCheck.adminEmail}).`,
        timestamp: now,
        actor: 'admin',
      });
      current.updatedAt = now;
      demo.orders.set(orderId, current);
      demo.orderTracking.set(orderId, buildTrackingProjection(current));
      const fulfilled = (await executeAutomatedFulfillment(orderId)) || current;
      return NextResponse.json({ ok: true, order: fulfilled });
    } else {
      current.paymentStatus = 'failed';
      current.orderStatus = 'failed';
      current.statusHistory.push({
        status: 'failed',
        note: 'Payment rejected by Admin.',
        timestamp: now,
        actor: 'admin',
      });
      current.updatedAt = now;
      demo.orders.set(orderId, current);
      demo.orderTracking.set(orderId, buildTrackingProjection(current));
      return NextResponse.json({ ok: true, order: current });
    }
  }

  // --------------------------------------------------------------------------
  // 3. RETRY AUTOMATED FULFILLMENT OR OVERRIDE ORDER STATUS
  // --------------------------------------------------------------------------
  if (action === 'retry_fulfillment') {
    const orderId = String(body.orderId || '');
    const fulfilled = await executeAutomatedFulfillment(orderId);
    if (!fulfilled) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, order: fulfilled });
  }

  if (action === 'override_order_status') {
    const orderId = String(body.orderId || '');
    const newStatus = body.orderStatus as OrderStatus;
    const voucherCode =
      typeof body.voucherCode === 'string' && body.voucherCode.trim()
        ? body.voucherCode.trim()
        : undefined;

    if (db) {
      const orderRef = db.collection('orders').doc(orderId);
      const snap = await orderRef.get();
      if (!snap.exists) return NextResponse.json({ error: 'Not found' }, { status: 404 });
      const current = snap.data() as Order;
      const updated: Order = {
        ...current,
        orderStatus: newStatus,
        paymentStatus: newStatus === 'delivered' ? 'paid' : current.paymentStatus,
        fulfillment: {
          ...current.fulfillment,
          ...(voucherCode ? { voucherCode } : {}),
        },
        statusHistory: [
          ...current.statusHistory,
          {
            status: newStatus,
            note: `Manual fulfillment / status override to "${newStatus}" by Admin.`,
            timestamp: now,
            actor: 'admin',
          },
        ],
        updatedAt: now,
      };
      await Promise.all([
        orderRef.set(updated),
        db.collection('order_tracking').doc(orderId).set(buildTrackingProjection(updated)),
      ]);
      if (newStatus === 'delivered') {
        await sendOrderNotification('order_delivered', updated);
      }
      return NextResponse.json({ ok: true, order: updated });
    }

    const demo = getDemoStore();
    const current = demo.orders.get(orderId);
    if (!current) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    current.orderStatus = newStatus;
    if (voucherCode) current.fulfillment.voucherCode = voucherCode;
    current.statusHistory.push({
      status: newStatus,
      note: `Manual status override to "${newStatus}" by Admin.`,
      timestamp: now,
      actor: 'admin',
    });
    current.updatedAt = now;
    demo.orders.set(orderId, current);
    demo.orderTracking.set(orderId, buildTrackingProjection(current));
    return NextResponse.json({ ok: true, order: current });
  }

  // --------------------------------------------------------------------------
  // 4. APPROVE OR REJECT WALLET DEPOSIT
  // --------------------------------------------------------------------------
  if (action === 'approve_wallet_deposit' || action === 'reject_wallet_deposit') {
    const txId = String(body.txId || '');
    if (db) {
      const wRef = db.collection('wallet_transactions').doc(txId);
      const updatedTx = await db.runTransaction(async (tx) => {
        const snap = await tx.get(wRef);
        if (!snap.exists) throw new Error('Transaction not found');
        const current = snap.data() as WalletTransaction;
        if (current.status === 'completed' || current.status === 'rejected') {
          return current;
        }

        if (action === 'approve_wallet_deposit') {
          const uRef = db.collection('users').doc(current.userId);
          const uSnap = await tx.get(uRef);
          if (!uSnap.exists) throw new Error('User not found');
          const before = Number(uSnap.data()?.walletBalanceBdt || 0);
          const after = Number((before + current.amountBdt).toFixed(2));
          tx.update(uRef, { walletBalanceBdt: after, updatedAt: now });
          const next: WalletTransaction = {
            ...current,
            status: 'completed',
            balanceBeforeBdt: before,
            balanceAfterBdt: after,
            note: `Approved by Admin (${authCheck.adminEmail})`,
            updatedAt: now,
          };
          tx.set(wRef, next);
          return next;
        }

        const rejected: WalletTransaction = {
          ...current,
          status: 'rejected',
          note: `Rejected by Admin (${authCheck.adminEmail})`,
          updatedAt: now,
        };
        tx.set(wRef, rejected);
        return rejected;
      });
      return NextResponse.json({ ok: true, transaction: updatedTx });
    }

    const demo = getDemoStore();
    const wtx = demo.walletTransactions.get(txId);
    if (!wtx) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (action === 'approve_wallet_deposit' && wtx.status !== 'completed') {
      const u = demo.users.get(wtx.userId);
      if (u) {
        const before = u.walletBalanceBdt;
        const after = Number((before + wtx.amountBdt).toFixed(2));
        u.walletBalanceBdt = after;
        demo.users.set(u.uid, u);
        wtx.balanceBeforeBdt = before;
        wtx.balanceAfterBdt = after;
      }
      wtx.status = 'completed';
    } else if (action === 'reject_wallet_deposit') {
      wtx.status = 'rejected';
    }
    wtx.updatedAt = now;
    demo.walletTransactions.set(txId, wtx);
    return NextResponse.json({ ok: true, transaction: wtx });
  }

  // --------------------------------------------------------------------------
  // 5. UPDATE PAYMENT SETTINGS & GATEWAY MODES (bKash, Nagad, Rocket, Bank)
  // --------------------------------------------------------------------------
  if (action === 'update_payment_settings') {
    const nextSettings = {
      ...(body.paymentSettings as PaymentSettings),
      updatedAt: now,
      updatedBy: authCheck.adminEmail,
    };
    if (db) {
      await db.collection('settings').doc('payment_methods').set(nextSettings);
    } else {
      getDemoStore().paymentSettings = nextSettings;
    }
    return NextResponse.json({ ok: true, paymentSettings: nextSettings });
  }

  // --------------------------------------------------------------------------
  // 6. UPDATE AUTOMATED SUPPLIER API CONFIGURATION
  // --------------------------------------------------------------------------
  if (action === 'update_supplier_settings') {
    const nextSupplier = {
      ...(body.supplierSettings as SupplierApiSettings),
      updatedAt: now,
      updatedBy: authCheck.adminEmail,
    };
    if (db) {
      await db.collection('settings').doc('supplier_api').set(nextSupplier);
    } else {
      getDemoStore().supplierSettings = nextSupplier;
    }
    return NextResponse.json({ ok: true, supplierSettings: nextSupplier });
  }

  // --------------------------------------------------------------------------
  // 7. SAVE / TOGGLE GAME OR PACKAGE (CRUD)
  // --------------------------------------------------------------------------
  if (action === 'upsert_game') {
    const game = {
      ...(body.game as Game),
      updatedAt: now,
      createdAt: (body.game as Game).createdAt || now,
    };
    if (db) {
      await db.collection('games').doc(game.id).set(game, { merge: true });
    } else {
      getDemoStore().games.set(game.id, game);
    }
    return NextResponse.json({ ok: true, game });
  }

  if (action === 'upsert_package') {
    const pkg = {
      ...(body.pkg as TopUpPackage),
      updatedAt: now,
      createdAt: (body.pkg as TopUpPackage).createdAt || now,
    };
    if (db) {
      await db.collection('packages').doc(pkg.id).set(pkg, { merge: true });
    } else {
      getDemoStore().packages.set(pkg.id, pkg);
    }
    return NextResponse.json({ ok: true, pkg });
  }

  if (action === 'delete_package') {
    const pkgId = String(body.packageId || '');
    if (db) {
      await db.collection('packages').doc(pkgId).delete();
    } else {
      getDemoStore().packages.delete(pkgId);
    }
    return NextResponse.json({ ok: true });
  }

  // --------------------------------------------------------------------------
  // 8. SAVE / DELETE COUPON
  // --------------------------------------------------------------------------
  if (action === 'upsert_coupon') {
    const rawCoupon = body.coupon as Coupon;
    const coupon: Coupon = {
      ...rawCoupon,
      code: rawCoupon.code.trim().toUpperCase(),
      createdAt: rawCoupon.createdAt || now,
    };
    if (db) {
      await db.collection('coupons').doc(coupon.code).set(coupon);
    } else {
      getDemoStore().coupons.set(coupon.code, coupon);
    }
    return NextResponse.json({ ok: true, coupon });
  }

  if (action === 'delete_coupon') {
    const code = String(body.code || '').trim().toUpperCase();
    if (db) {
      await db.collection('coupons').doc(code).delete();
    } else {
      getDemoStore().coupons.delete(code);
    }
    return NextResponse.json({ ok: true });
  }

  // --------------------------------------------------------------------------
  // 9. USER WALLET ADJUSTMENT & ROLE / BAN MANAGEMENT
  // --------------------------------------------------------------------------
  if (action === 'adjust_user_wallet') {
    const targetUid = String(body.uid || '');
    const deltaBdt = Number(body.deltaBdt || 0);
    const note = String(body.note || 'Admin wallet adjustment');

    if (db) {
      const userUpdated = await db.runTransaction(async (tx) => {
        const uRef = db.collection('users').doc(targetUid);
        const uSnap = await tx.get(uRef);
        if (!uSnap.exists) throw new Error('User not found');
        const u = uSnap.data() as UserProfile;
        const before = Number(u.walletBalanceBdt || 0);
        const after = Math.max(0, Number((before + deltaBdt).toFixed(2)));
        tx.update(uRef, { walletBalanceBdt: after, updatedAt: now });

        const wtxRef = db.collection('wallet_transactions').doc();
        tx.set(wtxRef, {
          id: wtxRef.id,
          userId: u.uid,
          userEmail: u.email,
          type: 'admin_adjustment',
          amountBdt: Math.abs(deltaBdt),
          balanceBeforeBdt: before,
          balanceAfterBdt: after,
          status: 'completed',
          paymentMethod: 'system',
          trxId: null,
          senderNumber: null,
          bankName: null,
          bankReference: null,
          receiptUrl: null,
          relatedOrderId: null,
          note: `${note} (${deltaBdt >= 0 ? '+' : ''}৳${deltaBdt}) by ${authCheck.adminEmail}`,
          createdAt: now,
          updatedAt: now,
        } satisfies WalletTransaction);

        return { ...u, walletBalanceBdt: after };
      });
      return NextResponse.json({ ok: true, user: userUpdated });
    }

    const demo = getDemoStore();
    const u = demo.users.get(targetUid);
    if (!u) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    const before = u.walletBalanceBdt;
    u.walletBalanceBdt = Math.max(0, Number((before + deltaBdt).toFixed(2)));
    demo.users.set(targetUid, u);
    return NextResponse.json({ ok: true, user: u });
  }

  if (action === 'update_user_role') {
    const targetUid = String(body.uid || '');
    const role = body.role as 'user' | 'admin';
    const isBanned = Boolean(body.isBanned);

    if (db) {
      const uRef = db.collection('users').doc(targetUid);
      const snap = await uRef.get();
      if (!snap.exists) return NextResponse.json({ error: 'User not found' }, { status: 404 });
      const u = snap.data() as UserProfile;
      // Protect Super Admin account blanchonokreksk@gmail.com from demotion/ban
      if (isSuperAdminEmail(u.email)) {
        return NextResponse.json(
          { error: 'Super Admin account cannot be demoted or suspended.' },
          { status: 400 }
        );
      }
      await uRef.update({ role, isBanned, updatedAt: now });
      const adminAuth = getAdminAuth();
      if (adminAuth) {
        await adminAuth
          .setCustomUserClaims(targetUid, {
            admin: role === 'admin',
            role,
          })
          .catch(() => null);
      }
      return NextResponse.json({ ok: true });
    }

    const demo = getDemoStore();
    const u = demo.users.get(targetUid);
    if (u && !isSuperAdminEmail(u.email)) {
      u.role = role;
      u.isBanned = isBanned;
      demo.users.set(targetUid, u);
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: `Unsupported action: ${action}` }, { status: 400 });
}
