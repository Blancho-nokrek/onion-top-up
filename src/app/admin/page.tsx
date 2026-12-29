'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Cpu,
  CreditCard,
  Database,
  ExternalLink,
  Gamepad2,
  Headphones,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Tag,
  Trash2,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import type {
  Coupon,
  FulfillmentLog,
  Game,
  Order,
  OrderStatus,
  PaymentConfigMode,
  PaymentSettings,
  SupplierApiSettings,
  SupportTicket,
  TopUpPackage,
  UserProfile,
  WalletTransaction,
} from '@/types';
import { useApp } from '@/context/AppProviders';
import {
  DEFAULT_PAYMENT_SETTINGS,
  DEFAULT_SUPPLIER_SETTINGS,
} from '@/lib/seed-data';
import {
  cn,
  formatDateTime,
  formatPrice,
  isSuperAdminEmail,
  SUPER_ADMIN_EMAIL,
} from '@/lib/utils';

type AdminTab =
  | 'analytics'
  | 'orders'
  | 'deposits'
  | 'catalog'
  | 'payments'
  | 'supplier'
  | 'coupons'
  | 'users'
  | 'tickets';

export default function AdminDashboardPage() {
  const {
    authLoading,
    profile,
    isAdmin,
    firebaseReady,
    getIdToken,
    setUsdToBdtRate,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<AdminTab>('analytics');
  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [isSeeded, setIsSeeded] = useState(true);

  const [orders, setOrders] = useState<Order[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [games, setGames] = useState<Game[]>([]);
  const [packages, setPackages] = useState<TopUpPackage[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [walletTxs, setWalletTxs] = useState<WalletTransaction[]>([]);
  const [logs, setLogs] = useState<FulfillmentLog[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>(
    DEFAULT_PAYMENT_SETTINGS
  );
  const [supplierSettings, setSupplierSettings] = useState<SupplierApiSettings>(
    DEFAULT_SUPPLIER_SETTINGS
  );

  // Filters & Editor States
  const [orderFilter, setOrderFilter] = useState<string>('all');
  const [selectedCatalogGameId, setSelectedCatalogGameId] = useState<string>('free-fire');
  const [newPkg, setNewPkg] = useState({
    name: '',
    amount: 100,
    bonusText: '',
    priceBdt: 100,
    priceUsd: 0.85,
    supplierSku: '',
    bestValue: false,
    popular: false,
  });
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    title: '',
    description: '',
    discountType: 'percentage' as 'percentage' | 'flat',
    discountValue: 10,
    minOrderBdt: 100,
    maxDiscountBdt: 200,
    usageLimit: 500,
    isFlashSale: true,
    expiresAt: '2027-12-31',
  });
  const [walletDeltaMap, setWalletDeltaMap] = useState<Record<string, string>>({});
  const [ticketReplyMap, setTicketReplyMap] = useState<Record<string, string>>({});

  const fetchAdminSnapshot = useCallback(async () => {
    if (!profile || !isAdmin) return;
    setLoading(true);
    try {
      const token = await getIdToken();
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      if (!firebaseReady) headers['x-demo-email'] = profile.email;

      const demoQs = !firebaseReady
        ? `?demoEmail=${encodeURIComponent(profile.email)}`
        : '';

      const [adminRes, ticketRes] = await Promise.all([
        fetch(`/api/admin${demoQs}`, { headers }),
        fetch(
          `/api/tickets?scope=admin${
            !firebaseReady ? `&demoEmail=${encodeURIComponent(profile.email)}` : ''
          }`,
          { headers }
        ),
      ]);

      if (adminRes.ok) {
        const d = await adminRes.json();
        setIsSeeded(Boolean(d.isFirestoreSeeded));
        setOrders(d.orders || []);
        setUsers(d.users || []);
        setGames(d.games || []);
        setPackages(d.packages || []);
        setCoupons(d.coupons || []);
        setWalletTxs(d.walletTransactions || []);
        setLogs(d.fulfillmentLogs || []);
        if (d.paymentSettings) setPaymentSettings(d.paymentSettings);
        if (d.supplierSettings) setSupplierSettings(d.supplierSettings);
      }
      if (ticketRes.ok) {
        const td = await ticketRes.json();
        setTickets(td.tickets || []);
      }
    } finally {
      setLoading(false);
    }
  }, [profile, isAdmin, firebaseReady, getIdToken]);

  useEffect(() => {
    if (profile && isAdmin) {
      fetchAdminSnapshot();
    }
  }, [profile, isAdmin, fetchAdminSnapshot]);

  const runAdminAction = async (
    actionKey: string,
    payload: Record<string, unknown>,
    successMsg?: string
  ) => {
    if (!profile) return;
    setBusyAction(actionKey);
    try {
      const token = await getIdToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      if (!firebaseReady) headers['x-demo-email'] = profile.email;

      const res = await fetch('/api/admin', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...payload,
          demoEmail: !firebaseReady ? profile.email : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Admin operation failed.', 'error');
        return null;
      }
      if (successMsg || data.message) {
        showToast(successMsg || data.message, 'success');
      }
      await fetchAdminSnapshot();
      return data;
    } finally {
      setBusyAction(null);
    }
  };

  // Real-Time Computed Analytics
  const analytics = useMemo(() => {
    const paidOrders = orders.filter((o) => o.paymentStatus === 'paid');
    const totalRevenueBdt = paidOrders.reduce((acc, o) => acc + (o.totalBdt || 0), 0);
    const todayPrefix = new Date().toISOString().slice(0, 10);
    const todayOrders = orders.filter((o) => o.createdAt.startsWith(todayPrefix));
    const pendingVerifyCount = orders.filter(
      (o) => o.paymentStatus === 'verifying'
    ).length;
    const pendingDepositCount = walletTxs.filter(
      (t) => t.type === 'deposit' && t.status === 'verifying'
    ).length;

    const breakdown: Record<string, { count: number; volumeBdt: number }> = {
      bkash: { count: 0, volumeBdt: 0 },
      nagad: { count: 0, volumeBdt: 0 },
      rocket: { count: 0, volumeBdt: 0 },
      bank: { count: 0, volumeBdt: 0 },
      wallet: { count: 0, volumeBdt: 0 },
    };

    for (const o of paidOrders) {
      const m = breakdown[o.paymentMethod] || { count: 0, volumeBdt: 0 };
      m.count += 1;
      m.volumeBdt += o.totalBdt || 0;
      breakdown[o.paymentMethod] = m;
    }

    return {
      totalRevenueBdt,
      paidCount: paidOrders.length,
      todayCount: todayOrders.length,
      pendingVerifyCount,
      pendingDepositCount,
      breakdown,
    };
  }, [orders, walletTxs]);

  if (authLoading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-onion-500" />
      </div>
    );
  }

  // Strict RBAC Gate: Restricted strictly to blanchonokreksk@gmail.com & verified admins
  if (!profile || !isAdmin) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="glass-card border-rose-500/40 p-8 space-y-4">
          <ShieldAlert className="mx-auto h-12 w-12 text-rose-400" />
          <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            Restricted Super Admin Area
          </h1>
          <p className="text-xs leading-relaxed text-gray-400">
            Access to the Onion Top Up Admin Control Center is strictly restricted to the official Super Admin account (
            <strong className="text-onion-400">{SUPER_ADMIN_EMAIL}</strong>) and authorized RBAC administrators.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link href="/login" className="btn-orange py-2.5 px-5 text-xs">
              <Lock className="h-3.5 w-3.5" />
              <span>Sign In as Super Admin</span>
            </Link>
            <Link href="/" className="btn-secondary py-2.5 px-5 text-xs">
              Return Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const filteredOrders =
    orderFilter === 'all'
      ? orders
      : orders.filter(
          (o) => o.orderStatus === orderFilter || o.paymentStatus === orderFilter
        );

  const pendingDeposits = walletTxs.filter((t) => t.type === 'deposit');
  const gamePackages = packages.filter((p) => p.gameId === selectedCatalogGameId);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      {/* Admin Top Header */}
      <div className="glass-card mb-6 flex flex-col justify-between gap-4 border-onion-500/40 p-6 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-3 py-0.5 text-[11px] font-extrabold uppercase text-amber-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              {isSuperAdminEmail(profile.email) ? 'Super Admin' : 'Authorized Admin'}
            </span>
            <span className="text-xs text-gray-400">{profile.email}</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            Onion Top Up — Command &amp; Automation Center
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={busyAction === 'seed'}
            onClick={() => runAdminAction('seed', { action: 'seed_database' })}
            className="btn-secondary py-2.5 px-3.5 text-xs border-amber-500/40 text-amber-400"
          >
            {busyAction === 'seed' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Database className="h-3.5 w-3.5" />
            )}
            <span>{isSeeded ? 'Re-Sync Seed Data' : 'Seed Firestore Now'}</span>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={fetchAdminSnapshot}
            className="btn-orange py-2.5 px-4 text-xs"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            <span>Refresh Live Data</span>
          </button>
        </div>
      </div>

      {/* Admin Tab Bar */}
      <div className="mb-6 flex flex-wrap gap-2">
        {[
          { id: 'analytics' as const, label: 'Analytics', icon: BarChart3 },
          {
            id: 'orders' as const,
            label: `Orders (${orders.length})${
              analytics.pendingVerifyCount > 0
                ? ` • ${analytics.pendingVerifyCount} Verify`
                : ''
            }`,
            icon: Activity,
          },
          {
            id: 'deposits' as const,
            label: `Wallet Deposits${
              analytics.pendingDepositCount > 0
                ? ` (${analytics.pendingDepositCount})`
                : ''
            }`,
            icon: Wallet,
          },
          { id: 'catalog' as const, label: 'Games & Packages', icon: Gamepad2 },
          { id: 'payments' as const, label: 'bKash/Nagad/Rocket/Bank', icon: CreditCard },
          { id: 'supplier' as const, label: 'Supplier API & Logs', icon: Cpu },
          { id: 'coupons' as const, label: 'Coupons & Deals', icon: Tag },
          { id: 'users' as const, label: `Users (${users.length})`, icon: Users },
          { id: 'tickets' as const, label: `Support (${tickets.length})`, icon: Headphones },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition',
              tab === item.id
                ? 'bg-orange-gradient text-white shadow-orange-glow'
                : 'glass-card text-slate-600 dark:text-gray-300 hover:border-onion-500/40'
            )}
          >
            <item.icon className="h-3.5 w-3.5" />
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {/* ==================================================================== */}
      {/* 1. ANALYTICS & PAYMENT BREAKDOWN TAB                                 */}
      {/* ==================================================================== */}
      {tab === 'analytics' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="glass-card p-5">
              <span className="text-xs text-gray-400">Verified Revenue</span>
              <p className="mt-1 font-display text-2xl font-extrabold text-onion-500">
                {formatPrice(analytics.totalRevenueBdt, 'BDT')}
              </p>
              <span className="text-[11px] text-gray-500">
                ≈ $
                {(
                  analytics.totalRevenueBdt / (paymentSettings.usdToBdtRate || 120)
                ).toFixed(2)}{' '}
                USD ({analytics.paidCount} paid orders)
              </span>
            </div>

            <div className="glass-card p-5">
              <span className="text-xs text-gray-400">Today&apos;s Orders</span>
              <p className="mt-1 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
                {analytics.todayCount}
              </p>
              <span className="text-[11px] text-emerald-400">
                24/7 Automated Pipeline Active
              </span>
            </div>

            <div className="glass-card p-5">
              <span className="text-xs text-gray-400">Pending Approvals</span>
              <p className="mt-1 font-display text-2xl font-extrabold text-amber-400">
                {analytics.pendingVerifyCount + analytics.pendingDepositCount}
              </p>
              <span className="text-[11px] text-gray-500">
                {analytics.pendingVerifyCount} Orders • {analytics.pendingDepositCount} Wallet
              </span>
            </div>

            <div className="glass-card p-5">
              <span className="text-xs text-gray-400">Registered Gamers</span>
              <p className="mt-1 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
                {users.length}
              </p>
              <span className="text-[11px] text-gray-500">
                {games.filter((g) => g.active).length} Active Games • {packages.length} SKUs
              </span>
            </div>
          </div>

          {/* Payment Method Revenue Breakdown */}
          <div className="glass-card p-6">
            <h2 className="font-display text-base font-bold">
              Payment Method Breakdown (bKash, Nagad, Rocket, Bank &amp; Onion Wallet)
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-5">
              {[
                { key: 'bkash', label: 'bKash', bar: 'bg-[#E2136E]' },
                { key: 'nagad', label: 'Nagad', bar: 'bg-[#F7941D]' },
                { key: 'rocket', label: 'Rocket', bar: 'bg-[#8C3494]' },
                { key: 'bank', label: 'Bank / Card', bar: 'bg-[#2563EB]' },
                { key: 'wallet', label: 'Onion Wallet', bar: 'bg-onion-500' },
              ].map((m) => {
                const stat = analytics.breakdown[m.key] || { count: 0, volumeBdt: 0 };
                const pct =
                  analytics.totalRevenueBdt > 0
                    ? Math.round((stat.volumeBdt / analytics.totalRevenueBdt) * 100)
                    : 0;
                return (
                  <div
                    key={m.key}
                    className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0D12] p-4"
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>{m.label}</span>
                      <span className="text-gray-400">{pct}%</span>
                    </div>
                    <p className="mt-2 font-display text-lg font-extrabold text-slate-900 dark:text-white">
                      {formatPrice(stat.volumeBdt, 'BDT')}
                    </p>
                    <p className="text-[11px] text-gray-400">{stat.count} orders</p>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full ${m.bar}`}
                        style={{ width: `${Math.max(pct, stat.count > 0 ? 8 : 0)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 2. ORDERS, 1-CLICK PAYMENT APPROVALS & STATUS OVERRIDES              */}
      {/* ==================================================================== */}
      {tab === 'orders' && (
        <div className="glass-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold">
              Order Queue &amp; 1-Click Manual TrxID / Bank Approvals
            </h2>
            <div className="flex flex-wrap gap-1.5 text-xs">
              {['all', 'verifying', 'processing', 'delivered', 'failed', 'refunded'].map(
                (f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setOrderFilter(f)}
                    className={cn(
                      'rounded-lg px-3 py-1.5 font-bold uppercase',
                      orderFilter === f
                        ? 'bg-onion-500 text-white'
                        : 'bg-surface-800 text-gray-400'
                    )}
                  >
                    {f}
                  </button>
                )
              )}
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <p className="py-12 text-center text-xs text-gray-400">
              No orders in this filter.
            </p>
          ) : (
            <div className="space-y-3">
              {filteredOrders.map((o) => (
                <div
                  key={o.id}
                  className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0D12] p-4 text-xs space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-extrabold text-slate-900 dark:text-white">
                          {o.orderNumber}
                        </span>
                        <span className="rounded-md bg-onion-500/15 px-2 py-0.5 font-bold uppercase text-onion-400">
                          {o.paymentMethod} ({o.paymentMode})
                        </span>
                        <span className="rounded-md bg-white/10 px-2 py-0.5 font-bold uppercase">
                          Pay: {o.paymentStatus}
                        </span>
                        <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 font-bold uppercase text-emerald-400">
                          Order: {o.orderStatus}
                        </span>
                      </div>
                      <p className="mt-1 font-bold text-slate-800 dark:text-gray-200">
                        {o.gameTitle} — {o.packageName} (SKU: {o.supplierSku})
                      </p>
                      <p className="text-gray-400">
                        Target UID: <strong>{o.playerUid}</strong>
                        {o.zoneId ? ` (${o.zoneId})` : ''} • Customer: {o.customerEmail}
                      </p>
                      {(o.trxId || o.senderNumber || o.bankName) && (
                        <p className="mt-1 text-amber-300">
                          TrxID / Ref: <strong className="font-mono">{o.trxId || o.bankReference}</strong>
                          {o.senderNumber ? ` • Sender: ${o.senderNumber}` : ''}
                          {o.bankName ? ` • Bank: ${o.bankName}` : ''}
                        </p>
                      )}
                      {o.receiptUrl && (
                        <a
                          href={o.receiptUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-flex items-center gap-1 font-bold text-sky-400 hover:underline"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span>View Uploaded Bank Receipt Screenshot</span>
                        </a>
                      )}
                    </div>

                    <div className="text-right">
                      <p className="font-display text-lg font-extrabold text-onion-500">
                        {formatPrice(o.totalBdt, 'BDT')}
                      </p>
                      <span className="text-[11px] text-gray-500">
                        {formatDateTime(o.createdAt)}
                      </span>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 border-t border-white/5 pt-3">
                    {o.paymentStatus === 'verifying' && (
                      <>
                        <button
                          type="button"
                          disabled={busyAction === `app_${o.id}`}
                          onClick={() =>
                            runAdminAction(
                              `app_${o.id}`,
                              { action: 'approve_order_payment', orderId: o.id },
                              `Order ${o.orderNumber} approved & auto-fulfilled!`
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 font-bold text-white hover:bg-emerald-500 transition"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>1-Click Approve &amp; Auto-Fulfill</span>
                        </button>

                        <button
                          type="button"
                          disabled={busyAction === `rej_${o.id}`}
                          onClick={() =>
                            runAdminAction(
                              `rej_${o.id}`,
                              { action: 'reject_order_payment', orderId: o.id },
                              `Order ${o.orderNumber} rejected.`
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-xl bg-rose-600/20 border border-rose-500/40 px-3 py-2 font-bold text-rose-300 hover:bg-rose-600/30 transition"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Reject</span>
                        </button>
                      </>
                    )}

                    {o.paymentStatus === 'paid' && o.orderStatus !== 'delivered' && (
                      <button
                        type="button"
                        onClick={() =>
                          runAdminAction(
                            `retry_${o.id}`,
                            { action: 'retry_fulfillment', orderId: o.id },
                            'Triggered automated supplier retry!'
                          )
                        }
                        className="btn-orange py-1.5 px-3 text-xs"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Retry Auto-Fulfill</span>
                      </button>
                    )}

                    {/* Manual Status Override Dropdown */}
                    <select
                      value={o.orderStatus}
                      onChange={(e) =>
                        runAdminAction(
                          `ov_${o.id}`,
                          {
                            action: 'override_order_status',
                            orderId: o.id,
                            orderStatus: e.target.value as OrderStatus,
                          },
                          `Order status updated to ${e.target.value}`
                        )
                      }
                      className="rounded-xl border border-white/10 bg-surface-900 px-3 py-1.5 text-xs text-gray-200"
                    >
                      <option value="pending_payment">Override: Pending Payment</option>
                      <option value="verifying">Override: Verifying</option>
                      <option value="processing">Override: Processing</option>
                      <option value="delivered">Override: Delivered</option>
                      <option value="failed">Override: Failed</option>
                      <option value="refunded">Override: Refunded</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* 3. WALLET DEPOSIT APPROVALS TAB                                      */}
      {/* ==================================================================== */}
      {tab === 'deposits' && (
        <div className="glass-card p-6 space-y-4">
          <h2 className="font-display text-lg font-bold">
            Onion Wallet Add-Money Requests
          </h2>
          {pendingDeposits.length === 0 ? (
            <p className="py-10 text-center text-xs text-gray-400">
              No wallet deposit records yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {pendingDeposits.map((tx) => (
                <div
                  key={tx.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0B0D12] p-4 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white">{tx.userEmail}</span>
                      <span className="rounded-md bg-onion-500/20 px-2 py-0.5 font-bold uppercase text-onion-300">
                        {tx.paymentMethod}
                      </span>
                      <span className="uppercase text-gray-400">{tx.status}</span>
                    </div>
                    <p className="mt-1 text-gray-400">
                      TrxID / Ref: <strong className="font-mono text-amber-300">{tx.trxId || tx.bankReference || 'Auto'}</strong>
                      {tx.senderNumber ? ` • Sender: ${tx.senderNumber}` : ''}
                    </p>
                    {tx.receiptUrl && (
                      <a
                        href={tx.receiptUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-sky-400 hover:underline"
                      >
                        <ExternalLink className="h-3 w-3" />
                        <span>View Bank Slip</span>
                      </a>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="mr-2 font-display text-base font-extrabold text-emerald-400">
                      +{formatPrice(tx.amountBdt, 'BDT')}
                    </span>
                    {tx.status === 'verifying' && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            runAdminAction(
                              `wapp_${tx.id}`,
                              { action: 'approve_wallet_deposit', txId: tx.id },
                              'Wallet deposit approved & balance credited!'
                            )
                          }
                          className="rounded-xl bg-emerald-600 px-3 py-2 font-bold text-white"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            runAdminAction(
                              `wrej_${tx.id}`,
                              { action: 'reject_wallet_deposit', txId: tx.id },
                              'Wallet deposit rejected.'
                            )
                          }
                          className="rounded-xl bg-rose-600/20 px-3 py-2 font-bold text-rose-300"
                        >
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* 4. GAMES & PACKAGES CRUD MANAGER TAB                                 */}
      {/* ==================================================================== */}
      {tab === 'catalog' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Games List & Enable/Disable Toggle */}
          <div className="glass-card lg:col-span-5 p-6 space-y-3">
            <h2 className="font-display text-base font-bold">Games Catalog</h2>
            {games.map((g) => (
              <div
                key={g.id}
                onClick={() => setSelectedCatalogGameId(g.id)}
                className={cn(
                  'flex cursor-pointer items-center justify-between rounded-xl border p-3 text-xs transition',
                  selectedCatalogGameId === g.id
                    ? 'border-onion-500 bg-onion-500/15'
                    : 'border-white/10 hover:border-white/20'
                )}
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-lg">{g.iconEmoji}</span>
                  <div>
                    <p className="font-bold text-white">{g.title}</p>
                    <p className="text-[11px] text-gray-400">
                      From ৳{g.startingPriceBdt} • {g.category}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    runAdminAction(
                      `gtog_${g.id}`,
                      {
                        action: 'upsert_game',
                        game: { ...g, active: !g.active },
                      },
                      `${g.title} ${!g.active ? 'enabled' : 'disabled'}`
                    );
                  }}
                  className={cn(
                    'rounded-lg px-2.5 py-1 text-[10px] font-extrabold uppercase',
                    g.active
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-rose-500/20 text-rose-300'
                  )}
                >
                  {g.active ? 'Active' : 'Disabled'}
                </button>
              </div>
            ))}
          </div>

          {/* Packages for Selected Game + Add New Package */}
          <div className="glass-card lg:col-span-7 p-6 space-y-5">
            <h2 className="font-display text-base font-bold">
              Packages &amp; Supplier API SKUs ({selectedCatalogGameId})
            </h2>

            {/* Add Package Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const gameObj = games.find((g) => g.id === selectedCatalogGameId);
                if (!gameObj || !newPkg.name.trim()) return;
                const id = `${gameObj.slug}-${Date.now().toString(36)}`;
                runAdminAction(
                  'add_pkg',
                  {
                    action: 'upsert_package',
                    pkg: {
                      id,
                      gameId: gameObj.id,
                      gameSlug: gameObj.slug,
                      name: newPkg.name.trim(),
                      amount: Number(newPkg.amount),
                      bonusText: newPkg.bonusText.trim() || undefined,
                      priceBdt: Number(newPkg.priceBdt),
                      priceUsd: Number(newPkg.priceUsd),
                      supplierSku:
                        newPkg.supplierSku.trim() ||
                        `${gameObj.slug.toUpperCase()}_${newPkg.amount}`,
                      stock: null,
                      bestValue: newPkg.bestValue,
                      popular: newPkg.popular,
                      active: true,
                      sortOrder: gamePackages.length + 1,
                    },
                  },
                  'Package added to catalog!'
                );
                setNewPkg({
                  name: '',
                  amount: 100,
                  bonusText: '',
                  priceBdt: 100,
                  priceUsd: 0.85,
                  supplierSku: '',
                  bestValue: false,
                  popular: false,
                });
              }}
              className="grid gap-3 rounded-2xl border border-white/10 bg-[#0B0D12] p-4 sm:grid-cols-3 text-xs"
            >
              <input
                type="text"
                required
                placeholder="Package Name (e.g. 520 Diamonds)"
                value={newPkg.name}
                onChange={(e) => setNewPkg({ ...newPkg, name: e.target.value })}
                className="input-gaming py-2 text-xs sm:col-span-2"
              />
              <input
                type="text"
                placeholder="Supplier SKU (e.g. FF_520D)"
                value={newPkg.supplierSku}
                onChange={(e) => setNewPkg({ ...newPkg, supplierSku: e.target.value })}
                className="input-gaming py-2 text-xs font-mono"
              />
              <input
                type="number"
                required
                min={1}
                placeholder="Price BDT"
                value={newPkg.priceBdt}
                onChange={(e) =>
                  setNewPkg({
                    ...newPkg,
                    priceBdt: Number(e.target.value),
                    priceUsd: Number((Number(e.target.value) / 120).toFixed(2)),
                  })
                }
                className="input-gaming py-2 text-xs"
              />
              <input
                type="number"
                step="0.01"
                required
                placeholder="Price USD"
                value={newPkg.priceUsd}
                onChange={(e) => setNewPkg({ ...newPkg, priceUsd: Number(e.target.value) })}
                className="input-gaming py-2 text-xs"
              />
              <button type="submit" className="btn-orange py-2 text-xs">
                <Plus className="h-3.5 w-3.5" />
                <span>Add Package</span>
              </button>
            </form>

            <div className="space-y-2">
              {gamePackages.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0B0D12] p-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-white">
                      {p.name}{' '}
                      <span className="font-mono text-[11px] text-onion-400">
                        [{p.supplierSku}]
                      </span>
                    </p>
                    <p className="text-gray-400">
                      ৳{p.priceBdt} / ${p.priceUsd} {p.bonusText ? `• ${p.bonusText}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        runAdminAction(
                          `ptog_${p.id}`,
                          {
                            action: 'upsert_package',
                            pkg: { ...p, active: !p.active },
                          },
                          `Package ${!p.active ? 'enabled' : 'disabled'}`
                        )
                      }
                      className={cn(
                        'rounded-lg px-2.5 py-1 text-[10px] font-bold uppercase',
                        p.active
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-white/10 text-gray-400'
                      )}
                    >
                      {p.active ? 'Enabled' : 'Hidden'}
                    </button>
                    <button
                      type="button"
                      aria-label="Delete package"
                      onClick={() =>
                        runAdminAction(
                          `pdel_${p.id}`,
                          { action: 'delete_package', packageId: p.id },
                          'Package deleted'
                        )
                      }
                      className="rounded-lg bg-rose-500/15 p-1.5 text-rose-400 hover:bg-rose-500/30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 5. PAYMENT METHOD & GATEWAY MANAGER (bKash, Nagad, Rocket, Bank)     */}
      {/* ==================================================================== */}
      {tab === 'payments' && (
        <div className="glass-card p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <h2 className="font-display text-lg font-bold">
                Dynamic Payment Gateway &amp; Merchant Account Manager
              </h2>
              <p className="text-xs text-gray-400">
                Toggle bKash, Nagad, Rocket, and Bank between Automated Gateway API, Manual TrxID, or Both in real time.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 text-xs">
                <span className="text-gray-400">1 USD =</span>
                <input
                  type="number"
                  value={paymentSettings.usdToBdtRate}
                  onChange={(e) =>
                    setPaymentSettings({
                      ...paymentSettings,
                      usdToBdtRate: Number(e.target.value),
                    })
                  }
                  className="input-gaming w-20 py-1.5 text-xs font-bold"
                />
                <span className="text-gray-400">BDT</span>
              </div>

              <button
                type="button"
                onClick={async () => {
                  const res = await runAdminAction(
                    'save_pay',
                    {
                      action: 'update_payment_settings',
                      paymentSettings,
                    },
                    'Payment gateways & merchant numbers updated live!'
                  );
                  if (res?.paymentSettings?.usdToBdtRate) {
                    setUsdToBdtRate(res.paymentSettings.usdToBdtRate);
                  }
                }}
                className="btn-orange py-2.5 px-5 text-xs"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Save All Payment Settings</span>
              </button>
            </div>
          </div>

          {/* Mobile Wallets: bKash, Nagad, Rocket */}
          <div className="grid gap-4 lg:grid-cols-3">
            {(['bkash', 'nagad', 'rocket'] as const).map((key) => {
              const cfg = paymentSettings[key];
              return (
                <div
                  key={key}
                  className="rounded-2xl border border-white/10 bg-[#0B0D12] p-4 space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-base font-extrabold uppercase text-onion-400">
                      {cfg.label}
                    </span>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cfg.enabled}
                        onChange={(e) =>
                          setPaymentSettings({
                            ...paymentSettings,
                            [key]: { ...cfg, enabled: e.target.checked },
                          })
                        }
                      />
                      <span>Enabled</span>
                    </label>
                  </div>

                  <div>
                    <label className="mb-1 block text-gray-400">Checkout Mode</label>
                    <select
                      value={cfg.mode}
                      onChange={(e) =>
                        setPaymentSettings({
                          ...paymentSettings,
                          [key]: {
                            ...cfg,
                            mode: e.target.value as PaymentConfigMode,
                          },
                        })
                      }
                      className="input-gaming py-2 text-xs"
                    >
                      <option value="both">Both (Automated Gateway + Manual TrxID)</option>
                      <option value="automated">Automated Gateway API Only</option>
                      <option value="manual">Manual Merchant / Personal TrxID Only</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-gray-400">Merchant Number</label>
                    <input
                      type="text"
                      value={cfg.merchantNumber}
                      onChange={(e) =>
                        setPaymentSettings({
                          ...paymentSettings,
                          [key]: { ...cfg, merchantNumber: e.target.value },
                        })
                      }
                      className="input-gaming py-2 text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-gray-400">Personal Number</label>
                    <input
                      type="text"
                      value={cfg.personalNumber}
                      onChange={(e) =>
                        setPaymentSettings({
                          ...paymentSettings,
                          [key]: { ...cfg, personalNumber: e.target.value },
                        })
                      }
                      className="input-gaming py-2 text-xs font-mono"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bank Transfer / Card Configuration */}
          <div className="rounded-2xl border border-white/10 bg-[#0B0D12] p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="font-display text-base font-extrabold text-sky-400">
                Bank Transfer &amp; Card Gateway (SSLCommerz / UddoktaPay / Direct Bank)
              </span>
              <select
                value={paymentSettings.bank.mode}
                onChange={(e) =>
                  setPaymentSettings({
                    ...paymentSettings,
                    bank: {
                      ...paymentSettings.bank,
                      mode: e.target.value as PaymentConfigMode,
                    },
                  })
                }
                className="input-gaming w-72 py-2 text-xs"
              >
                <option value="both">Both (Automated Card + Direct Bank Transfer)</option>
                <option value="automated">Automated Bank Card Gateway Only</option>
                <option value="manual">Direct Bank Account Transfer Only</option>
              </select>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              {paymentSettings.bank.bankAccounts.map((acct, idx) => (
                <div
                  key={acct.id}
                  className="rounded-xl border border-white/10 bg-surface-900 p-3 space-y-2"
                >
                  <input
                    type="text"
                    value={acct.bankName}
                    onChange={(e) => {
                      const next = [...paymentSettings.bank.bankAccounts];
                      next[idx] = { ...acct, bankName: e.target.value };
                      setPaymentSettings({
                        ...paymentSettings,
                        bank: { ...paymentSettings.bank, bankAccounts: next },
                      });
                    }}
                    className="input-gaming py-1.5 text-xs font-bold"
                  />
                  <input
                    type="text"
                    value={acct.accountNumber}
                    onChange={(e) => {
                      const next = [...paymentSettings.bank.bankAccounts];
                      next[idx] = { ...acct, accountNumber: e.target.value };
                      setPaymentSettings({
                        ...paymentSettings,
                        bank: { ...paymentSettings.bank, bankAccounts: next },
                      });
                    }}
                    className="input-gaming py-1.5 text-xs font-mono"
                  />
                  <input
                    type="text"
                    value={acct.branchName}
                    onChange={(e) => {
                      const next = [...paymentSettings.bank.bankAccounts];
                      next[idx] = { ...acct, branchName: e.target.value };
                      setPaymentSettings({
                        ...paymentSettings,
                        bank: { ...paymentSettings.bank, bankAccounts: next },
                      });
                    }}
                    className="input-gaming py-1.5 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 6. AUTOMATED SUPPLIER API & FULFILLMENT LOGS TAB                     */}
      {/* ==================================================================== */}
      {tab === 'supplier' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="glass-card lg:col-span-5 p-6 space-y-4 text-xs h-fit">
            <h2 className="font-display text-base font-bold">
              Automated Top-Up Supplier Engine
            </h2>

            <div>
              <label className="mb-1 block text-gray-400">Supplier Hub Name</label>
              <input
                type="text"
                value={supplierSettings.providerName}
                onChange={(e) =>
                  setSupplierSettings({ ...supplierSettings, providerName: e.target.value })
                }
                className="input-gaming py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-gray-400">Supplier API Base URL</label>
              <input
                type="url"
                value={supplierSettings.baseUrl}
                onChange={(e) =>
                  setSupplierSettings({ ...supplierSettings, baseUrl: e.target.value })
                }
                className="input-gaming py-2 text-xs font-mono"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-gray-400">Auto-Retry Queue Limit</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={supplierSettings.autoRetryLimit}
                  onChange={(e) =>
                    setSupplierSettings({
                      ...supplierSettings,
                      autoRetryLimit: Number(e.target.value),
                    })
                  }
                  className="input-gaming py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-gray-400">Timeout (ms)</label>
                <input
                  type="number"
                  value={supplierSettings.timeoutMs}
                  onChange={(e) =>
                    setSupplierSettings({
                      ...supplierSettings,
                      timeoutMs: Number(e.target.value),
                    })
                  }
                  className="input-gaming py-2 text-xs"
                />
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={supplierSettings.autoFulfillEnabled}
                  onChange={(e) =>
                    setSupplierSettings({
                      ...supplierSettings,
                      autoFulfillEnabled: e.target.checked,
                    })
                  }
                />
                <span>Enable Instant Automated Fulfillment on Payment</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={supplierSettings.autoRefundOnFailure}
                  onChange={(e) =>
                    setSupplierSettings({
                      ...supplierSettings,
                      autoRefundOnFailure: e.target.checked,
                    })
                  }
                />
                <span>Auto-Refund to Onion Wallet if Supplier Permanently Fails</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-onion-300">
                <input
                  type="checkbox"
                  checked={supplierSettings.simulationMode}
                  onChange={(e) =>
                    setSupplierSettings({
                      ...supplierSettings,
                      simulationMode: e.target.checked,
                    })
                  }
                />
                <span>Sandbox Instant Simulation Mode (For Testing Without Live Supplier Balance)</span>
              </label>
            </div>

            <button
              type="button"
              onClick={() =>
                runAdminAction(
                  'save_sup',
                  { action: 'update_supplier_settings', supplierSettings },
                  'Supplier API automation settings saved!'
                )
              }
              className="btn-orange w-full py-2.5 text-xs"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Supplier Configuration</span>
            </button>
          </div>

          {/* Live Supplier API Request/Response Logs */}
          <div className="glass-card lg:col-span-7 p-6 space-y-3">
            <h2 className="font-display text-base font-bold">
              Real-Time Supplier API Audit Logs
            </h2>
            {logs.length === 0 ? (
              <p className="py-10 text-center text-xs text-gray-400">
                No supplier API calls logged yet. Complete an order to inspect live idempotency &amp; response logs!
              </p>
            ) : (
              <div className="space-y-2 max-h-[520px] overflow-y-auto">
                {logs.map((l) => (
                  <div
                    key={l.id}
                    className="rounded-xl border border-white/10 bg-[#0B0D12] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-white">
                        {l.orderNumber} • {l.supplierSku}
                      </span>
                      <span
                        className={cn(
                          'rounded-md px-2 py-0.5 text-[10px] font-bold',
                          l.success
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-300'
                        )}
                      >
                        HTTP {l.httpStatus} • {l.durationMs}ms
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-gray-400">
                      Idempotency: <code>{l.idempotencyKey}</code> • Attempt #{l.attemptNumber}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 7. COUPON & FLASH SALE MANAGER TAB                                   */}
      {/* ==================================================================== */}
      {tab === 'coupons' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newCoupon.code.trim()) return;
              runAdminAction(
                'add_cpn',
                {
                  action: 'upsert_coupon',
                  coupon: {
                    code: newCoupon.code.trim().toUpperCase(),
                    title: newCoupon.title.trim() || `${newCoupon.discountValue} Discount`,
                    description:
                      newCoupon.description.trim() || 'Special Onion Top Up Gamer Deal',
                    discountType: newCoupon.discountType,
                    discountValue: Number(newCoupon.discountValue),
                    minOrderBdt: Number(newCoupon.minOrderBdt),
                    maxDiscountBdt: Number(newCoupon.maxDiscountBdt) || null,
                    usageLimit: Number(newCoupon.usageLimit),
                    usedCount: 0,
                    applicableGames: [],
                    isFlashSale: newCoupon.isFlashSale,
                    badgeText: newCoupon.isFlashSale ? 'FLASH SALE' : 'PROMO',
                    expiresAt: `${newCoupon.expiresAt}T23:59:59.000Z`,
                    active: true,
                  },
                },
                'Coupon saved!'
              );
              setNewCoupon({ ...newCoupon, code: '', title: '' });
            }}
            className="glass-card lg:col-span-5 p-6 space-y-3 text-xs h-fit"
          >
            <h2 className="font-display text-base font-bold">Create Promo / Flash Sale</h2>
            <input
              type="text"
              required
              placeholder="Promo Code (e.g. WINTER20)"
              value={newCoupon.code}
              onChange={(e) =>
                setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })
              }
              className="input-gaming py-2 text-xs uppercase font-bold"
            />
            <input
              type="text"
              required
              placeholder="Offer Title (e.g. 20% Winter Gamer Sale)"
              value={newCoupon.title}
              onChange={(e) => setNewCoupon({ ...newCoupon, title: e.target.value })}
              className="input-gaming py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newCoupon.discountType}
                onChange={(e) =>
                  setNewCoupon({
                    ...newCoupon,
                    discountType: e.target.value as 'percentage' | 'flat',
                  })
                }
                className="input-gaming py-2 text-xs"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="flat">Flat BDT (৳)</option>
              </select>
              <input
                type="number"
                required
                min={1}
                placeholder="Value"
                value={newCoupon.discountValue}
                onChange={(e) =>
                  setNewCoupon({ ...newCoupon, discountValue: Number(e.target.value) })
                }
                className="input-gaming py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                placeholder="Min Order BDT"
                value={newCoupon.minOrderBdt}
                onChange={(e) =>
                  setNewCoupon({ ...newCoupon, minOrderBdt: Number(e.target.value) })
                }
                className="input-gaming py-2 text-xs"
              />
              <input
                type="date"
                value={newCoupon.expiresAt}
                onChange={(e) =>
                  setNewCoupon({ ...newCoupon, expiresAt: e.target.value })
                }
                className="input-gaming py-2 text-xs"
              />
            </div>
            <button type="submit" className="btn-orange w-full py-2.5 text-xs">
              Save Promo Code
            </button>
          </form>

          <div className="glass-card lg:col-span-7 p-6 space-y-3">
            <h2 className="font-display text-base font-bold">Active Promo Codes</h2>
            {coupons.map((c) => (
              <div
                key={c.code}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0B0D12] p-3.5 text-xs"
              >
                <div>
                  <span className="font-mono text-sm font-extrabold text-onion-400">
                    {c.code}
                  </span>{' '}
                  — <span className="font-bold text-white">{c.title}</span>
                  <p className="text-[11px] text-gray-400">
                    {c.discountType === 'percentage'
                      ? `${c.discountValue}% OFF`
                      : `৳${c.discountValue} OFF`}{' '}
                    • Min ৳{c.minOrderBdt} • Used {c.usedCount}/{c.usageLimit}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    runAdminAction(
                      `cdel_${c.code}`,
                      { action: 'delete_coupon', code: c.code },
                      'Coupon removed'
                    )
                  }
                  className="rounded-lg bg-rose-500/15 p-2 text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 8. USERS, RBAC & WALLET BALANCE MANAGER TAB                          */}
      {/* ==================================================================== */}
      {tab === 'users' && (
        <div className="glass-card p-6 space-y-3">
          <h2 className="font-display text-lg font-bold">
            User Accounts, RBAC &amp; Atomic Wallet Balance Manager
          </h2>
          {users.length === 0 ? (
            <p className="py-10 text-center text-xs text-gray-400">
              No registered users loaded yet.
            </p>
          ) : (
            users.map((u) => (
              <div
                key={u.uid}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0B0D12] p-4 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white">{u.displayName}</span>
                    <span className="rounded-md bg-onion-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-onion-300">
                      {u.role}
                    </span>
                    {u.isBanned && (
                      <span className="rounded-md bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                        SUSPENDED
                      </span>
                    )}
                  </div>
                  <p className="text-gray-400">
                    {u.email} • Wallet:{' '}
                    <strong className="text-onion-400">
                      {formatPrice(u.walletBalanceBdt, 'BDT')}
                    </strong>{' '}
                    • Orders: {u.totalOrders || 0}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    placeholder="+/- BDT"
                    value={walletDeltaMap[u.uid] || ''}
                    onChange={(e) =>
                      setWalletDeltaMap((prev) => ({ ...prev, [u.uid]: e.target.value }))
                    }
                    className="input-gaming w-28 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const delta = Number(walletDeltaMap[u.uid] || 0);
                      if (!delta) return;
                      runAdminAction(
                        `wadj_${u.uid}`,
                        {
                          action: 'adjust_user_wallet',
                          uid: u.uid,
                          deltaBdt: delta,
                          note: 'Admin dashboard wallet adjustment',
                        },
                        'User wallet updated atomically!'
                      );
                      setWalletDeltaMap((prev) => ({ ...prev, [u.uid]: '' }));
                    }}
                    className="btn-secondary py-1.5 px-3 text-xs"
                  >
                    Adjust Wallet
                  </button>

                  {!isSuperAdminEmail(u.email) && (
                    <button
                      type="button"
                      onClick={() =>
                        runAdminAction(
                          `role_${u.uid}`,
                          {
                            action: 'update_user_role',
                            uid: u.uid,
                            role: u.role === 'admin' ? 'user' : 'admin',
                            isBanned: u.isBanned,
                          },
                          `Updated ${u.email} role!`
                        )
                      }
                      className="rounded-xl border border-amber-500/40 px-3 py-1.5 font-bold text-amber-300"
                    >
                      {u.role === 'admin' ? 'Revoke Admin' : 'Make Admin'}
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* 9. ADMIN SUPPORT TICKET DESK TAB                                     */}
      {/* ==================================================================== */}
      {tab === 'tickets' && (
        <div className="glass-card p-6 space-y-4">
          <h2 className="font-display text-lg font-bold">24/7 Gamer Support Desk</h2>
          {tickets.length === 0 ? (
            <p className="py-10 text-center text-xs text-gray-400">
              No support tickets open.
            </p>
          ) : (
            tickets.map((t) => (
              <div
                key={t.id}
                className="rounded-2xl border border-white/10 bg-[#0B0D12] p-4 space-y-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-white">{t.subject}</span>
                    <span className="ml-2 text-gray-400">
                      ({t.userEmail} {t.orderId ? `• Order: ${t.orderId}` : ''})
                    </span>
                  </div>
                  <span className="rounded-full bg-onion-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase text-onion-300">
                    {t.status}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {t.messages.map((m) => (
                    <div
                      key={m.id}
                      className={cn(
                        'rounded-xl p-2.5',
                        m.senderRole === 'admin'
                          ? 'bg-onion-500/15 border border-onion-500/30'
                          : 'bg-surface-900'
                      )}
                    >
                      <strong className="text-onion-300">{m.senderName}: </strong>
                      <span className="text-gray-200">{m.message}</span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={ticketReplyMap[t.id] || ''}
                    onChange={(e) =>
                      setTicketReplyMap((prev) => ({ ...prev, [t.id]: e.target.value }))
                    }
                    placeholder="Reply as Onion Top Up Support..."
                    className="input-gaming flex-1 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const token = await getIdToken();
                      const headers: Record<string, string> = {
                        'Content-Type': 'application/json',
                      };
                      if (token) headers.Authorization = `Bearer ${token}`;
                      await fetch('/api/tickets', {
                        method: 'PATCH',
                        headers,
                        body: JSON.stringify({
                          ticketId: t.id,
                          replyMessage: ticketReplyMap[t.id] || '',
                          status: 'resolved',
                          demoEmail: !firebaseReady ? profile.email : undefined,
                        }),
                      });
                      setTicketReplyMap((prev) => ({ ...prev, [t.id]: '' }));
                      showToast('Replied & marked resolved!', 'success');
                      await fetchAdminSnapshot();
                    }}
                    className="btn-orange py-2 px-4 text-xs"
                  >
                    Reply &amp; Resolve
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
