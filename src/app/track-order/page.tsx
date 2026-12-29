'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import type { OrderStatus, OrderTrackingProjection } from '@/types';
import { useApp } from '@/context/AppProviders';
import { getClientDb } from '@/lib/firebase/client';
import { downloadOrderInvoiceHtml } from '@/lib/invoice';
import {
  cn,
  formatDateTime,
  formatPrice,
} from '@/lib/utils';

const STATUS_STEPS: {
  key: OrderStatus;
  label: string;
  desc: string;
}[] = [
  {
    key: 'pending_payment',
    label: 'Pending Payment',
    desc: 'Order created & awaiting gateway confirmation',
  },
  {
    key: 'verifying',
    label: 'Verifying TrxID',
    desc: 'Validating payment reference & anti-fraud check',
  },
  {
    key: 'processing',
    label: 'Auto-Processing',
    desc: 'Connected to game supplier API for instant transfer',
  },
  {
    key: 'delivered',
    label: 'Delivered',
    desc: 'In-game currency / voucher credited successfully',
  },
];

function getStepRank(status: OrderStatus): number {
  switch (status) {
    case 'pending_payment':
      return 0;
    case 'verifying':
      return 1;
    case 'processing':
      return 2;
    case 'delivered':
      return 3;
    case 'failed':
    case 'refunded':
      return -1;
  }
}

function TrackOrderInner() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('order') || '';
  const { firebaseReady, getIdToken, formatAmount, showToast } = useApp();

  const [queryInput, setQueryInput] = useState(initialQuery);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [trackingDocId, setTrackingDocId] = useState<string | null>(null);
  const [tracking, setTracking] = useState<OrderTrackingProjection | null>(null);
  const [voucherCode, setVoucherCode] = useState<string | null>(null);

  const performLookup = useCallback(
    async (q: string) => {
      if (!q.trim()) return;
      setLoading(true);
      setError('');
      try {
        const token = await getIdToken();
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers.Authorization = `Bearer ${token}`;

        const res = await fetch('/api/orders/track', {
          method: 'POST',
          headers,
          body: JSON.stringify({ query: q.trim() }),
        });
        const data = (await res.json()) as {
          trackingDocId?: string;
          tracking?: OrderTrackingProjection;
          voucherCode?: string | null;
          error?: string;
        };

        if (!res.ok || !data.tracking) {
          setError(data.error || 'Order not found.');
          setTracking(null);
          setTrackingDocId(null);
          return;
        }

        setTracking(data.tracking);
        setTrackingDocId(data.trackingDocId || data.tracking.id);
        setVoucherCode(data.voucherCode || null);
      } catch {
        setError('Unable to reach order tracking server.');
      } finally {
        setLoading(false);
      }
    },
    [getIdToken]
  );

  useEffect(() => {
    if (initialQuery) {
      performLookup(initialQuery);
    }
  }, [initialQuery, performLookup]);

  // Attach Real-Time Firestore onSnapshot Listener to `order_tracking/{trackingDocId}`
  useEffect(() => {
    if (!trackingDocId || !firebaseReady) return;
    const db = getClientDb();
    if (!db) return;

    const unsubscribe = onSnapshot(
      doc(db, 'order_tracking', trackingDocId),
      (snap) => {
        if (snap.exists()) {
          setTracking(snap.data() as OrderTrackingProjection);
        }
      },
      () => null
    );

    return () => unsubscribe();
  }, [trackingDocId, firebaseReady]);

  const currentRank = tracking ? getStepRank(tracking.orderStatus) : 0;
  const isFailedOrRefunded =
    tracking?.orderStatus === 'failed' || tracking?.orderStatus === 'refunded';

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <div className="text-center max-w-xl mx-auto">
        <span className="badge-amber">
          <Zap className="h-3.5 w-3.5" />
          <span>Real-Time Firestore Live Listener</span>
        </span>
        <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900 dark:text-white sm:text-4xl">
          Track Your Top-Up Order
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-gray-400">
          Enter your <strong>Order ID</strong> (e.g., <code>OTU-20261229-XXXXXX</code>) or payment{' '}
          <strong>Transaction ID (TrxID)</strong> for real-time delivery status.
        </p>
      </div>

      {/* Search Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          performLookup(queryInput);
        }}
        className="glass-card mt-8 flex flex-col gap-3 p-4 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value.toUpperCase())}
            placeholder="Enter Order ID (OTU-...) or bKash/Nagad/Rocket/Bank TrxID"
            aria-label="Order ID or Transaction ID"
            className="input-gaming pl-10 uppercase font-mono"
          />
        </div>
        <button
          type="submit"
          disabled={loading || !queryInput.trim()}
          className="btn-orange px-7 py-3 text-sm"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Searching...</span>
            </>
          ) : (
            <span>Track Live</span>
          )}
        </button>
      </form>

      {error && (
        <div className="glass-card mt-6 border-rose-500/40 bg-rose-500/10 p-5 text-center text-sm text-rose-400">
          {error}
        </div>
      )}

      {/* Live Tracking Result Card */}
      {tracking && (
        <div className="glass-card mt-8 overflow-hidden border-onion-500/35">
          {/* Header Banner */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-white/10 bg-onion-500/10 px-6 py-5">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs uppercase tracking-wider text-gray-400">
                  Order Number
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Live Sync
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                  {tracking.orderNumber}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(tracking.orderNumber).catch(() => null);
                    showToast('Order Number copied!', 'info');
                  }}
                  aria-label="Copy order number"
                  className="text-gray-400 hover:text-onion-400"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => performLookup(tracking.orderNumber)}
                className="btn-secondary py-2 px-3 text-xs"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={() => downloadOrderInvoiceHtml(tracking, voucherCode)}
                className="btn-orange py-2 px-3.5 text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Invoice</span>
              </button>
            </div>
          </div>

          <div className="p-6 space-y-6">
            {/* Failed / Auto-Refunded Alert */}
            {isFailedOrRefunded ? (
              <div className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-300">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                <div>
                  <p className="text-sm font-bold text-white">
                    {tracking.orderStatus === 'refunded'
                      ? 'Order Auto-Refunded to Onion Wallet'
                      : 'Order Verification / Fulfillment Issue'}
                  </p>
                  <p className="mt-1 leading-relaxed">
                    {tracking.refundedToWallet
                      ? `Your full payment of ${formatPrice(
                          tracking.totalBdt,
                          'BDT'
                        )} has been automatically credited back to your Onion Wallet.`
                      : 'Please check the status log below or open a support ticket with your Order ID.'}
                  </p>
                </div>
              </div>
            ) : (
              /* 4-Stage Visual Progress Pipeline */
              <div className="grid gap-3 sm:grid-cols-4">
                {STATUS_STEPS.map((st, idx) => {
                  const completed = currentRank >= idx;
                  const isCurrent = currentRank === idx && tracking.orderStatus !== 'delivered';

                  return (
                    <div
                      key={st.key}
                      className={cn(
                        'rounded-2xl border p-4 transition-all',
                        completed
                          ? 'border-onion-500/50 bg-onion-500/10'
                          : 'border-slate-200 dark:border-white/10 opacity-50'
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-onion-400">
                          Stage {idx + 1}
                        </span>
                        {completed ? (
                          isCurrent ? (
                            <Clock className="h-4 w-4 animate-spin text-onion-400" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                          )
                        ) : null}
                      </div>
                      <p className="mt-1.5 font-display text-sm font-bold text-slate-900 dark:text-white">
                        {st.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-gray-400">{st.desc}</p>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Gift Card Redeem Voucher Display (if applicable) */}
            {voucherCode && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4">
                <div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
                    <Sparkles className="h-3 w-3" />
                    Instant Digital Voucher / PIN Code
                  </span>
                  <p className="mt-1 font-mono text-lg font-extrabold tracking-wider text-slate-900 dark:text-white">
                    {voucherCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(voucherCode).catch(() => null);
                    showToast('Voucher PIN copied!', 'success');
                  }}
                  className="btn-orange py-2 px-4 text-xs"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy PIN</span>
                </button>
              </div>
            )}

            {/* Order Metadata Grid */}
            <div className="grid gap-3 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0D12] p-4 sm:grid-cols-3 text-xs">
              <div>
                <span className="text-gray-400">Game &amp; Package</span>
                <p className="mt-0.5 font-bold text-slate-900 dark:text-white">
                  {tracking.gameTitle}
                </p>
                <p className="text-onion-400 font-semibold">{tracking.packageName}</p>
              </div>

              <div>
                <span className="text-gray-400">Target Account</span>
                <p className="mt-0.5 font-bold text-slate-900 dark:text-white">
                  {tracking.verifiedPlayerName || tracking.maskedPlayerUid}
                </p>
                <p className="text-gray-500">UID: {tracking.maskedPlayerUid}</p>
              </div>

              <div>
                <span className="text-gray-400">Payment &amp; Total</span>
                <p className="mt-0.5 font-bold uppercase text-slate-900 dark:text-white">
                  {tracking.paymentMethod} • {tracking.paymentStatus}
                </p>
                <p className="font-display text-sm font-extrabold text-onion-500">
                  {formatAmount(tracking.totalBdt)}
                </p>
              </div>
            </div>

            {/* Live Timestamped Event History */}
            <div>
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-gray-400">
                Automated Fulfillment Timeline
              </h3>
              <div className="mt-3 space-y-2.5">
                {tracking.statusHistory.map((ev, i) => (
                  <div
                    key={i}
                    className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 dark:border-white/5 bg-slate-50/50 dark:bg-surface-900/60 px-4 py-3 text-xs"
                  >
                    <div className="flex items-start gap-2.5">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-onion-500" />
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {ev.note}
                        </p>
                        <span className="text-[10px] uppercase text-gray-500">
                          Actor: {ev.actor}
                        </span>
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] text-gray-400">
                      {formatDateTime(ev.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-white/10 pt-4 text-xs">
              <Link
                href={`/topup/${tracking.gameSlug}`}
                className="font-bold text-onion-500 hover:underline"
              >
                ← Buy Another {tracking.gameTitle} Package
              </Link>
              <Link href="/support" className="text-gray-400 hover:text-white">
                Need help with this order? Contact 24/7 Support →
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-24">
          <Loader2 className="h-8 w-8 animate-spin text-onion-500" />
        </div>
      }
    >
      <TrackOrderInner />
    </Suspense>
  );
}
