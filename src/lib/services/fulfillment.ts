import type {
  FulfillmentLog,
  Order,
  OrderTrackingProjection,
  SupplierApiSettings,
  WalletTransaction,
} from '@/types';
import { getAdminDb } from '@/lib/firebase/admin';
import { DEFAULT_SUPPLIER_SETTINGS } from '@/lib/seed-data';
import { getDemoStore } from '@/lib/services/local-demo-store';
import { sendOrderNotification } from '@/lib/services/notifications';
import { maskPlayerUid } from '@/lib/utils';

export function buildTrackingProjection(order: Order): OrderTrackingProjection {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    gameSlug: order.gameSlug,
    gameTitle: order.gameTitle,
    packageName: order.packageName,
    maskedPlayerUid: maskPlayerUid(order.playerUid),
    verifiedPlayerName: order.verifiedPlayerName,
    paymentMethod: order.paymentMethod,
    paymentMode: order.paymentMode,
    paymentStatus: order.paymentStatus,
    orderStatus: order.orderStatus,
    totalBdt: order.totalBdt,
    totalUsd: order.totalUsd,
    currency: order.currency,
    hasVoucherCode: Boolean(order.fulfillment?.voucherCode),
    refundedToWallet: order.refundedToWallet,
    statusHistory: order.statusHistory,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

function generateGiftCardVoucher(sku: string, orderId: string): string | undefined {
  const upper = sku.toUpperCase();
  if (!upper.includes('STEAM') && !upper.includes('GPLAY') && !upper.includes('GIFT')) {
    return undefined;
  }
  const seed = `${sku}-${orderId}-${Date.now()}`;
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const block = (offset: number) => {
    let out = '';
    for (let i = 0; i < 4; i += 1) {
      const code = seed.charCodeAt((offset + i * 3) % seed.length) + offset + i * 17;
      out += chars[code % chars.length];
    }
    return out;
  };
  return `${block(1)}-${block(5)}-${block(9)}-${block(13)}`;
}

async function loadSupplierSettings(): Promise<SupplierApiSettings> {
  const db = getAdminDb();
  if (!db) {
    return getDemoStore().supplierSettings;
  }
  const snap = await db.collection('settings').doc('supplier_api').get();
  if (!snap.exists) return DEFAULT_SUPPLIER_SETTINGS;
  return { ...DEFAULT_SUPPLIER_SETTINGS, ...(snap.data() as Partial<SupplierApiSettings>) };
}

interface SupplierCallResponse {
  success: boolean;
  httpStatus: number;
  supplierOrderId?: string;
  voucherCode?: string;
  errorMessage?: string;
  rawResponse: Record<string, unknown>;
  durationMs: number;
}

async function callExternalOrSandboxSupplier(
  order: Order,
  settings: SupplierApiSettings,
  idempotencyKey: string
): Promise<SupplierCallResponse> {
  const start = Date.now();
  const apiKey = process.env.SUPPLIER_API_KEY;
  const shouldSimulate =
    settings.simulationMode ||
    process.env.SUPPLIER_SIMULATION_MODE === 'true' ||
    !apiKey ||
    apiKey === 'your_automated_topup_supplier_api_key';

  // Deterministic failure trigger for testing auto-refund edge case when UID ends with "FAIL999"
  if (order.playerUid.trim().toUpperCase().endsWith('FAIL999')) {
    return {
      success: false,
      httpStatus: 422,
      errorMessage: 'Supplier rejected target Player UID (Simulated Permanent Failure Test)',
      rawResponse: {
        code: 'INVALID_TARGET_ACCOUNT',
        message: 'Target player account rejected top-up transfer.',
      },
      durationMs: Date.now() - start + 120,
    };
  }

  if (shouldSimulate) {
    const voucherCode = generateGiftCardVoucher(order.supplierSku, order.id);
    const supplierOrderId = `SUP-${Date.now().toString(36).toUpperCase()}-${order.id.slice(-4).toUpperCase()}`;
    return {
      success: true,
      httpStatus: 200,
      supplierOrderId,
      voucherCode,
      rawResponse: {
        status: 'DELIVERED',
        supplierOrderId,
        sku: order.supplierSku,
        targetUid: order.playerUid,
        zoneId: order.zoneId || null,
        voucherCode: voucherCode || null,
        mode: 'automated_sandbox',
      },
      durationMs: Math.max(45, Date.now() - start),
    };
  }

  // Real Supplier API HTTP Call with AbortController Timeout & Idempotency Header
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), settings.timeoutMs || 12000);

  try {
    const baseUrl = (process.env.SUPPLIER_API_BASE_URL || settings.baseUrl).replace(/\/$/, '');
    const res = await fetch(`${baseUrl}/topup/fulfill`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify({
        orderId: order.id,
        orderNumber: order.orderNumber,
        sku: order.supplierSku,
        playerUid: order.playerUid,
        zoneId: order.zoneId || undefined,
      }),
      signal: controller.signal,
    });

    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    clearTimeout(timeout);

    if (res.ok && (data.status === 'DELIVERED' || data.success === true)) {
      return {
        success: true,
        httpStatus: res.status,
        supplierOrderId: String(data.supplierOrderId || data.transactionId || `SUP-${Date.now()}`),
        voucherCode: typeof data.voucherCode === 'string' ? data.voucherCode : undefined,
        rawResponse: data,
        durationMs: Date.now() - start,
      };
    }

    return {
      success: false,
      httpStatus: res.status,
      errorMessage: String(data.message || data.error || `Supplier HTTP ${res.status}`),
      rawResponse: data,
      durationMs: Date.now() - start,
    };
  } catch (err) {
    clearTimeout(timeout);
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    return {
      success: false,
      httpStatus: isTimeout ? 504 : 502,
      errorMessage: isTimeout
        ? 'Supplier API timed out'
        : err instanceof Error
        ? err.message
        : 'Network error reaching supplier API',
      rawResponse: { error: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR' },
      durationMs: Date.now() - start,
    };
  }
}

/**
 * Executes Automated Top-Up Fulfillment for a paid order:
 * - Prevents duplicate fulfillment (idempotent state check)
 * - Retries transient failures up to `autoRetryLimit`
 * - Logs every supplier request/response in `fulfillment_logs`
 * - Updates `orders` and `order_tracking` in real time
 * - Auto-refunds to user's Onion Wallet atomically if permanent failure occurs
 */
export async function executeAutomatedFulfillment(orderId: string): Promise<Order | null> {
  const settings = await loadSupplierSettings();
  const db = getAdminDb();

  // ---------------- CLOUD FIRESTORE EXECUTION ----------------
  if (db) {
    const orderRef = db.collection('orders').doc(orderId);
    const trackingRef = db.collection('order_tracking').doc(orderId);

    // Atomic claim: transition to 'processing' only if paid and not already delivered/refunded
    const claimedOrder = await db.runTransaction(async (tx) => {
      const snap = await tx.get(orderRef);
      if (!snap.exists) return null;
      const current = snap.data() as Order;

      if (current.orderStatus === 'delivered' || current.orderStatus === 'refunded') {
        return current;
      }
      if (current.paymentStatus !== 'paid') {
        return current;
      }
      if (!settings.autoFulfillEnabled) {
        return current;
      }

      const now = new Date().toISOString();
      const updatedHistory = [
        ...current.statusHistory,
        {
          status: 'processing' as const,
          note: 'Payment verified. Automated supplier top-up transfer initiated.',
          timestamp: now,
          actor: 'system' as const,
        },
      ];

      const nextState: Order = {
        ...current,
        orderStatus: 'processing',
        statusHistory: updatedHistory,
        updatedAt: now,
      };

      tx.set(orderRef, nextState);
      tx.set(trackingRef, buildTrackingProjection(nextState));
      return nextState;
    });

    if (!claimedOrder) return null;
    if (
      claimedOrder.orderStatus === 'delivered' ||
      claimedOrder.orderStatus === 'refunded' ||
      claimedOrder.paymentStatus !== 'paid' ||
      !settings.autoFulfillEnabled
    ) {
      return claimedOrder;
    }

    const maxAttempts = Math.max(1, Math.min(settings.autoRetryLimit || 3, 4));
    let lastError = 'Unknown fulfillment failure';
    let finalSupplierResult: SupplierCallResponse | null = null;
    let attemptCount = claimedOrder.fulfillment?.attempts || 0;

    for (let i = 1; i <= maxAttempts; i += 1) {
      attemptCount += 1;
      const idempotencyKey = `idem_${orderId}_a${attemptCount}`;
      const requestPayload = {
        orderId: claimedOrder.id,
        orderNumber: claimedOrder.orderNumber,
        sku: claimedOrder.supplierSku,
        playerUid: claimedOrder.playerUid,
        zoneId: claimedOrder.zoneId || null,
      };

      const res = await callExternalOrSandboxSupplier(claimedOrder, settings, idempotencyKey);
      finalSupplierResult = res;

      const logDocRef = db.collection('fulfillment_logs').doc();
      const logEntry: FulfillmentLog = {
        id: logDocRef.id,
        orderId: claimedOrder.id,
        orderNumber: claimedOrder.orderNumber,
        idempotencyKey,
        supplierSku: claimedOrder.supplierSku,
        playerUid: claimedOrder.playerUid,
        zoneId: claimedOrder.zoneId,
        attemptNumber: attemptCount,
        httpStatus: res.httpStatus,
        success: res.success,
        durationMs: res.durationMs,
        requestPayload,
        responsePayload: res.rawResponse,
        createdAt: new Date().toISOString(),
      };
      await logDocRef.set(logEntry);

      if (res.success) break;

      lastError = res.errorMessage || `HTTP ${res.httpStatus}`;
      // Do not retry non-transient 4xx validation errors
      if (res.httpStatus >= 400 && res.httpStatus < 500) {
        break;
      }
    }

    if (finalSupplierResult?.success) {
      const now = new Date().toISOString();
      const deliveredOrder: Order = {
        ...claimedOrder,
        orderStatus: 'delivered',
        fulfillment: {
          attempts: attemptCount,
          lastAttemptAt: now,
          supplierOrderId: finalSupplierResult.supplierOrderId,
          voucherCode: finalSupplierResult.voucherCode,
          idempotencyKey: `idem_${orderId}_a${attemptCount}`,
        },
        statusHistory: [
          ...claimedOrder.statusHistory,
          {
            status: 'delivered',
            note: finalSupplierResult.voucherCode
              ? `Instant digital voucher generated & delivered (${finalSupplierResult.supplierOrderId}).`
              : `Top-up delivered automatically to UID ${claimedOrder.playerUid} (${finalSupplierResult.supplierOrderId}).`,
            timestamp: now,
            actor: 'supplier',
          },
        ],
        updatedAt: now,
      };

      await Promise.all([
        orderRef.set(deliveredOrder),
        trackingRef.set(buildTrackingProjection(deliveredOrder)),
      ]);

      await sendOrderNotification('order_delivered', deliveredOrder);
      return deliveredOrder;
    }

    // Permanent Failure -> Atomic Auto-Refund to User's Onion Wallet (if userId exists)
    const failedOrder = await db.runTransaction(async (tx) => {
      const latestSnap = await tx.get(orderRef);
      const latest = (latestSnap.exists ? latestSnap.data() : claimedOrder) as Order;
      const now = new Date().toISOString();

      let refundedToWallet = false;
      if (settings.autoRefundOnFailure && latest.userId && !latest.refundedToWallet) {
        const userRef = db.collection('users').doc(latest.userId);
        const userSnap = await tx.get(userRef);
        if (userSnap.exists) {
          const currentBalance = Number(userSnap.data()?.walletBalanceBdt || 0);
          const nextBalance = Number((currentBalance + latest.totalBdt).toFixed(2));
          tx.update(userRef, {
            walletBalanceBdt: nextBalance,
            updatedAt: now,
          });

          const walletTxRef = db.collection('wallet_transactions').doc();
          const walletRefund: WalletTransaction = {
            id: walletTxRef.id,
            userId: latest.userId,
            userEmail: latest.customerEmail,
            type: 'refund',
            amountBdt: latest.totalBdt,
            balanceBeforeBdt: currentBalance,
            balanceAfterBdt: nextBalance,
            status: 'completed',
            paymentMethod: 'wallet',
            trxId: null,
            senderNumber: null,
            bankName: null,
            bankReference: null,
            receiptUrl: null,
            relatedOrderId: latest.id,
            note: `Auto-refund for failed top-up order ${latest.orderNumber}`,
            createdAt: now,
            updatedAt: now,
          };
          tx.set(walletTxRef, walletRefund);
          refundedToWallet = true;
        }
      }

      const nextStatus = refundedToWallet ? ('refunded' as const) : ('failed' as const);
      const nextPaymentStatus = refundedToWallet ? ('refunded' as const) : latest.paymentStatus;

      const updated: Order = {
        ...latest,
        orderStatus: nextStatus,
        paymentStatus: nextPaymentStatus,
        refundedToWallet,
        fulfillment: {
          attempts: attemptCount,
          lastAttemptAt: now,
          idempotencyKey: `idem_${orderId}_a${attemptCount}`,
          error: lastError,
        },
        statusHistory: [
          ...latest.statusHistory,
          {
            status: nextStatus,
            note: refundedToWallet
              ? `Fulfillment failed (${lastError}). Full amount automatically refunded to Onion Wallet.`
              : `Fulfillment failed (${lastError}). Queued for instant admin resolution.`,
            timestamp: now,
            actor: 'system',
          },
        ],
        updatedAt: now,
      };

      tx.set(orderRef, updated);
      tx.set(trackingRef, buildTrackingProjection(updated));
      return updated;
    });

    await sendOrderNotification('order_failed_refunded', failedOrder);
    return failedOrder;
  }

  // ---------------- LOCAL DEMO STORE EXECUTION (Fallback) ----------------
  const demo = getDemoStore();
  const existing = demo.orders.get(orderId);
  if (!existing) return null;
  if (existing.orderStatus === 'delivered' || existing.orderStatus === 'refunded') return existing;
  if (existing.paymentStatus !== 'paid' || !settings.autoFulfillEnabled) return existing;

  const attemptNum = (existing.fulfillment?.attempts || 0) + 1;
  const idempotencyKey = `idem_${orderId}_a${attemptNum}`;
  const res = await callExternalOrSandboxSupplier(existing, settings, idempotencyKey);
  const now = new Date().toISOString();

  const logId = `log_${Date.now()}`;
  demo.fulfillmentLogs.set(logId, {
    id: logId,
    orderId: existing.id,
    orderNumber: existing.orderNumber,
    idempotencyKey,
    supplierSku: existing.supplierSku,
    playerUid: existing.playerUid,
    zoneId: existing.zoneId,
    attemptNumber: attemptNum,
    httpStatus: res.httpStatus,
    success: res.success,
    durationMs: res.durationMs,
    requestPayload: { sku: existing.supplierSku, playerUid: existing.playerUid },
    responsePayload: res.rawResponse,
    createdAt: now,
  });

  if (res.success) {
    const delivered: Order = {
      ...existing,
      orderStatus: 'delivered',
      fulfillment: {
        attempts: attemptNum,
        lastAttemptAt: now,
        supplierOrderId: res.supplierOrderId,
        voucherCode: res.voucherCode,
        idempotencyKey,
      },
      statusHistory: [
        ...existing.statusHistory,
        {
          status: 'processing',
          note: 'Payment verified. Automated supplier top-up transfer initiated.',
          timestamp: now,
          actor: 'system',
        },
        {
          status: 'delivered',
          note: res.voucherCode
            ? `Instant digital voucher generated & delivered (${res.supplierOrderId}).`
            : `Top-up delivered automatically to UID ${existing.playerUid} (${res.supplierOrderId}).`,
          timestamp: now,
          actor: 'supplier',
        },
      ],
      updatedAt: now,
    };
    demo.orders.set(orderId, delivered);
    demo.orderTracking.set(orderId, buildTrackingProjection(delivered));
    await sendOrderNotification('order_delivered', delivered);
    return delivered;
  }

  let refundedToWallet = false;
  if (settings.autoRefundOnFailure && existing.userId) {
    const u = demo.users.get(existing.userId);
    if (u) {
      const before = u.walletBalanceBdt;
      const after = before + existing.totalBdt;
      u.walletBalanceBdt = after;
      demo.users.set(u.uid, u);
      const wtxId = `wtx_ref_${Date.now()}`;
      demo.walletTransactions.set(wtxId, {
        id: wtxId,
        userId: u.uid,
        userEmail: u.email,
        type: 'refund',
        amountBdt: existing.totalBdt,
        balanceBeforeBdt: before,
        balanceAfterBdt: after,
        status: 'completed',
        paymentMethod: 'wallet',
        trxId: null,
        senderNumber: null,
        bankName: null,
        bankReference: null,
        receiptUrl: null,
        relatedOrderId: existing.id,
        note: `Auto-refund for failed top-up order ${existing.orderNumber}`,
        createdAt: now,
        updatedAt: now,
      });
      refundedToWallet = true;
    }
  }

  const nextStatus = refundedToWallet ? 'refunded' : 'failed';
  const failed: Order = {
    ...existing,
    orderStatus: nextStatus,
    paymentStatus: refundedToWallet ? 'refunded' : existing.paymentStatus,
    refundedToWallet,
    fulfillment: {
      attempts: attemptNum,
      lastAttemptAt: now,
      idempotencyKey,
      error: res.errorMessage,
    },
    statusHistory: [
      ...existing.statusHistory,
      {
        status: nextStatus,
        note: refundedToWallet
          ? `Fulfillment failed (${res.errorMessage}). Auto-refunded to Onion Wallet.`
          : `Fulfillment failed (${res.errorMessage}).`,
        timestamp: now,
        actor: 'system',
      },
    ],
    updatedAt: now,
  };
  demo.orders.set(orderId, failed);
  demo.orderTracking.set(orderId, buildTrackingProjection(failed));
  await sendOrderNotification('order_failed_refunded', failed);
  return failed;
}
