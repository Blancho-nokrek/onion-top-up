'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { doc, updateDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  ArrowUpRight,
  Copy,
  Download,
  Headphones,
  History,
  Loader2,
  LogOut,
  PlusCircle,
  Send,
  Settings,
  ShieldCheck,
  Upload,
  Wallet,
} from 'lucide-react';
import type {
  CurrencyCode,
  Order,
  PaymentExecutionMode,
  PaymentMethodId,
  PaymentSettings,
  SupportTicket,
  WalletTransaction,
} from '@/types';
import { downloadOrderInvoiceHtml } from '@/lib/invoice';
import { useApp } from '@/context/AppProviders';
import { getClientDb, getClientStorage } from '@/lib/firebase/client';
import { DEFAULT_PAYMENT_SETTINGS } from '@/lib/seed-data';
import { cn, formatDateTime, formatPrice, maskPlayerUid } from '@/lib/utils';

type DashTab = 'wallet' | 'orders' | 'tickets' | 'profile';

function UserDashboardInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get('tab') as DashTab) || 'wallet';

  const {
    authLoading,
    profile,
    isAdmin,
    firebaseReady,
    formatAmount,
    setCurrency,
    getIdToken,
    refreshProfile,
    logout,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<DashTab>(initialTab);
  const [orders, setOrders] = useState<Order[]>([]);
  const [walletTxs, setWalletTxs] = useState<WalletTransaction[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>(
    DEFAULT_PAYMENT_SETTINGS
  );
  const [loadingData, setLoadingData] = useState(false);

  // Add Money State
  const [depositAmount, setDepositAmount] = useState<number>(500);
  const [depositMethod, setDepositMethod] =
    useState<Exclude<PaymentMethodId, 'wallet'>>('bkash');
  const [depositMode, setDepositMode] =
    useState<Exclude<PaymentExecutionMode, 'wallet'>>('automated_gateway');
  const [depSender, setDepSender] = useState('');
  const [depTrxId, setDepTrxId] = useState('');
  const [depBankRef, setDepBankRef] = useState('');
  const [depBankName, setDepBankName] = useState(
    DEFAULT_PAYMENT_SETTINGS.bank.bankAccounts[0]?.bankName || 'The City Bank PLC'
  );
  const [depReceiptUrl, setDepReceiptUrl] = useState('');
  const [depReceiptName, setDepReceiptName] = useState('');
  const [uploadingSlip, setUploadingSlip] = useState(false);
  const [submittingDeposit, setSubmittingDeposit] = useState(false);

  // Support Ticket Form State
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketOrderId, setTicketOrderId] = useState('');
  const [ticketCategory, setTicketCategory] = useState<
    'order_delay' | 'payment_issue' | 'wrong_uid' | 'wallet' | 'general'
  >('payment_issue');
  const [ticketMessage, setTicketMessage] = useState('');
  const [replyMap, setReplyMap] = useState<Record<string, string>>({});
  const [submittingTicket, setSubmittingTicket] = useState(false);

  // Profile Settings State
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCurrency, setEditCurrency] = useState<CurrencyCode>('BDT');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (profile) {
      setEditName(profile.displayName || '');
      setEditPhone(profile.phone || '');
      setEditCurrency(profile.preferredCurrency || 'BDT');
    }
  }, [profile]);

  useEffect(() => {
    if (depositMethod === 'bank') {
      setDepositMode(
        paymentSettings.bank.mode === 'manual' ? 'bank_transfer' : 'automated_gateway'
      );
    } else {
      setDepositMode(
        paymentSettings[depositMethod].mode === 'manual'
          ? 'manual_trx'
          : 'automated_gateway'
      );
    }
  }, [depositMethod, paymentSettings]);

  const loadAllUserData = useCallback(async () => {
    if (!profile) return;
    setLoadingData(true);
    try {
      const token = await getIdToken();
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const demoQs = !firebaseReady
        ? `?demoUserId=${encodeURIComponent(profile.uid)}&demoEmail=${encodeURIComponent(
            profile.email
          )}`
        : '';

      const [ordersRes, walletRes, ticketsRes, catRes] = await Promise.all([
        fetch(`/api/orders${demoQs}`, { headers }),
        fetch(`/api/wallet${demoQs}`, { headers }),
        fetch(`/api/tickets${demoQs}`, { headers }),
        fetch('/api/catalog'),
      ]);

      if (ordersRes.ok) {
        const d = await ordersRes.json();
        setOrders(d.orders || []);
      }
      if (walletRes.ok) {
        const d = await walletRes.json();
        setWalletTxs(d.transactions || []);
      }
      if (ticketsRes.ok) {
        const d = await ticketsRes.json();
        setTickets(d.tickets || []);
      }
      if (catRes.ok) {
        const d = await catRes.json();
        if (d.paymentSettings) setPaymentSettings(d.paymentSettings);
      }
    } finally {
      setLoadingData(false);
    }
  }, [profile, firebaseReady, getIdToken]);

  useEffect(() => {
    if (profile) {
      loadAllUserData();
    }
  }, [profile, loadAllUserData]);

  const handleUploadDepositReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    if (file.size > 5 * 1024 * 1024) {
      showToast('Receipt must be 5MB or smaller.', 'error');
      return;
    }
    setUploadingSlip(true);
    try {
      const storage = getClientStorage();
      if (firebaseReady && storage) {
        const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const sRef = ref(storage, `receipts/${profile.uid}/${Date.now()}_${cleanName}`);
        await uploadBytes(sRef, file, { contentType: file.type });
        const url = await getDownloadURL(sRef);
        setDepReceiptUrl(url);
      } else {
        setDepReceiptUrl(
          `https://storage.googleapis.com/onion-top-up/demo/${Date.now()}_${encodeURIComponent(
            file.name
          )}`
        );
      }
      setDepReceiptName(file.name);
      showToast('Bank transfer slip attached!', 'success');
    } catch {
      showToast('Could not upload slip.', 'error');
    } finally {
      setUploadingSlip(false);
    }
  };

  const handleAddMoney = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSubmittingDeposit(true);
    try {
      const token = await getIdToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch('/api/wallet', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          amountBdt: Number(depositAmount),
          paymentMethod: depositMethod,
          paymentMode: depositMode,
          trxId: depositMode === 'manual_trx' ? depTrxId : null,
          senderNumber: depositMode === 'manual_trx' ? depSender : null,
          bankName: depositMode === 'bank_transfer' ? depBankName : null,
          bankReference: depositMode === 'bank_transfer' ? depBankRef : null,
          receiptUrl:
            depositMode === 'bank_transfer' && depReceiptUrl ? depReceiptUrl : null,
          demoUserId: !firebaseReady ? profile.uid : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Deposit request failed.', 'error');
        return;
      }

      if (data.paymentUrl) {
        window.location.href = data.paymentUrl;
        return;
      }

      showToast(data.message || 'Deposit submitted for verification!', 'success');
      setDepTrxId('');
      setDepBankRef('');
      await loadAllUserData();
    } finally {
      setSubmittingDeposit(false);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSubmittingTicket(true);
    try {
      const token = await getIdToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch('/api/tickets', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          subject: ticketSubject,
          orderId: ticketOrderId,
          category: ticketCategory,
          priority: 'normal',
          message: ticketMessage,
          demoUserId: !firebaseReady ? profile.uid : undefined,
          demoEmail: !firebaseReady ? profile.email : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to submit ticket.', 'error');
        return;
      }
      showToast('Support ticket submitted! Our 24/7 desk will reply shortly.', 'success');
      setTicketSubject('');
      setTicketOrderId('');
      setTicketMessage('');
      await loadAllUserData();
    } finally {
      setSubmittingTicket(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSavingProfile(true);
    try {
      const db = getClientDb();
      if (firebaseReady && db) {
        await updateDoc(doc(db, 'users', profile.uid), {
          displayName: editName.trim(),
          phone: editPhone.trim(),
          preferredCurrency: editCurrency,
          updatedAt: new Date().toISOString(),
        });
      }
      setCurrency(editCurrency);
      await refreshProfile();
      showToast('Profile preferences saved!', 'success');
    } catch {
      showToast('Could not update profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  if (authLoading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-onion-500" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="glass-card p-8 space-y-4">
          <Wallet className="mx-auto h-10 w-10 text-onion-500" />
          <h1 className="font-display text-2xl font-extrabold">Sign In Required</h1>
          <p className="text-xs text-gray-400">
            Sign in to access your Onion Wallet, downloadable order invoices, and 24/7 tickets.
          </p>
          <Link href="/login" className="btn-orange w-full py-3 text-sm">
            Sign In / Register
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      {/* Top Profile & Wallet Header */}
      <div className="glass-card mb-8 flex flex-col justify-between gap-6 p-6 sm:flex-row sm:items-center border-onion-500/30">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge-amber uppercase">{profile.role.replace('_', ' ')}</span>
            <span className="text-xs text-gray-400">{profile.email}</span>
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            Welcome, {profile.displayName}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-2xl border border-onion-500/40 bg-onion-500/10 px-5 py-3">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-onion-400">
              Onion Wallet Balance
            </span>
            <span className="font-display text-2xl font-extrabold text-onion-500 dark:text-onion-300">
              {formatAmount(profile.walletBalanceBdt)}
            </span>
          </div>

          {isAdmin && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-3 text-xs font-extrabold text-amber-300 hover:bg-amber-500/25 transition"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Admin Panel</span>
            </Link>
          )}

          <button
            type="button"
            onClick={async () => {
              await logout();
              router.push('/');
            }}
            className="btn-secondary py-3 px-4 text-xs"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {[
          { id: 'wallet' as const, label: 'Onion Wallet & Add Money', icon: Wallet },
          { id: 'orders' as const, label: `Order History (${orders.length})`, icon: History },
          { id: 'tickets' as const, label: `Support Tickets (${tickets.length})`, icon: Headphones },
          { id: 'profile' as const, label: 'Profile Settings', icon: Settings },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              'inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition',
              tab === t.id
                ? 'bg-orange-gradient text-white shadow-orange-glow'
                : 'glass-card text-slate-600 dark:text-gray-300 hover:border-onion-500/50'
            )}
          >
            <t.icon className="h-4 w-4" />
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: ONION WALLET & ADD MONEY */}
      {tab === 'wallet' && (
        <div className="grid gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleAddMoney}
            className="glass-card lg:col-span-5 p-6 space-y-4 h-fit"
          >
            <div className="flex items-center gap-2 border-b border-slate-200 dark:border-white/10 pb-3">
              <PlusCircle className="h-5 w-5 text-onion-500" />
              <h2 className="font-display text-lg font-bold">
                Add Money to Onion Wallet
              </h2>
            </div>

            {/* Quick Denomination Presets */}
            <div>
              <label className="mb-1.5 block text-xs font-bold text-gray-300">
                Deposit Amount (BDT)
              </label>
              <div className="grid grid-cols-4 gap-2 mb-2.5">
                {[200, 500, 1000, 2500].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setDepositAmount(amt)}
                    className={cn(
                      'rounded-xl border py-2 text-xs font-bold transition',
                      depositAmount === amt
                        ? 'border-onion-500 bg-onion-500/15 text-onion-400'
                        : 'border-white/10 text-gray-400 hover:border-onion-500/40'
                    )}
                  >
                    ৳{amt}
                  </button>
                ))}
              </div>
              <input
                type="number"
                min={50}
                max={100000}
                required
                value={depositAmount}
                onChange={(e) => setDepositAmount(Number(e.target.value))}
                className="input-gaming font-bold"
              />
            </div>

            {/* Method Selection */}
            <div>
              <label className="mb-1.5 block text-xs font-bold text-gray-300">
                Select Funding Channel
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['bkash', 'nagad', 'rocket', 'bank'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setDepositMethod(m)}
                    className={cn(
                      'rounded-xl border p-2.5 text-xs font-bold uppercase transition',
                      depositMethod === m
                        ? 'border-onion-500 bg-onion-500/15 text-white'
                        : 'border-white/10 text-gray-400'
                    )}
                  >
                    {m === 'bank' ? 'Bank / Card' : m}
                  </button>
                ))}
              </div>
            </div>

            {/* Mode Toggle */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setDepositMode('automated_gateway')}
                className={cn(
                  'rounded-xl border p-2.5 font-bold',
                  depositMode === 'automated_gateway'
                    ? 'border-onion-500 bg-onion-500/15 text-onion-300'
                    : 'border-white/10 text-gray-400'
                )}
              >
                Automated Gateway
              </button>
              <button
                type="button"
                onClick={() =>
                  setDepositMode(
                    depositMethod === 'bank' ? 'bank_transfer' : 'manual_trx'
                  )
                }
                className={cn(
                  'rounded-xl border p-2.5 font-bold',
                  depositMode !== 'automated_gateway'
                    ? 'border-onion-500 bg-onion-500/15 text-onion-300'
                    : 'border-white/10 text-gray-400'
                )}
              >
                {depositMethod === 'bank' ? 'Direct Bank Slip' : 'Manual TrxID'}
              </button>
            </div>

            {depositMode === 'manual_trx' && depositMethod !== 'bank' && (
              <div className="space-y-3 rounded-xl border border-white/10 bg-[#0B0D12] p-3.5 text-xs">
                <p className="text-gray-300">
                  Send <strong>{formatPrice(depositAmount, 'BDT')}</strong> to{' '}
                  <strong className="text-onion-400">
                    {paymentSettings[depositMethod].merchantNumber}
                  </strong>{' '}
                  ({paymentSettings[depositMethod].accountType})
                </p>
                <input
                  type="tel"
                  required
                  value={depSender}
                  onChange={(e) => setDepSender(e.target.value)}
                  placeholder={`Your Sender ${depositMethod.toUpperCase()} Number`}
                  className="input-gaming py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  value={depTrxId}
                  onChange={(e) => setDepTrxId(e.target.value.toUpperCase())}
                  placeholder="Transaction ID (TrxID)"
                  className="input-gaming py-2 text-xs uppercase font-mono"
                />
              </div>
            )}

            {depositMode === 'bank_transfer' && (
              <div className="space-y-3 rounded-xl border border-white/10 bg-[#0B0D12] p-3.5 text-xs">
                <select
                  value={depBankName}
                  onChange={(e) => setDepBankName(e.target.value)}
                  className="input-gaming py-2 text-xs"
                >
                  {paymentSettings.bank.bankAccounts.map((b) => (
                    <option key={b.id} value={b.bankName}>
                      {b.bankName} ({b.accountNumber})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={depBankRef}
                  onChange={(e) => setDepBankRef(e.target.value.toUpperCase())}
                  placeholder="Bank Transfer Reference / TrxID"
                  className="input-gaming py-2 text-xs uppercase font-mono"
                />
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-onion-500/40 py-2 text-onion-400">
                  {uploadingSlip ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  <span>{depReceiptName || 'Upload Bank Receipt (Optional)'}</span>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={handleUploadDepositReceipt}
                    className="hidden"
                  />
                </label>
              </div>
            )}

            <button
              type="submit"
              disabled={submittingDeposit}
              className="btn-orange w-full py-3 text-sm font-extrabold"
            >
              {submittingDeposit ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <span>
                  Add {formatPrice(depositAmount, 'BDT')} via{' '}
                  {depositMethod.toUpperCase()}
                </span>
              )}
            </button>
          </form>

          {/* Wallet Transaction History */}
          <div className="glass-card lg:col-span-7 p-6">
            <h2 className="font-display text-lg font-bold border-b border-slate-200 dark:border-white/10 pb-3">
              Wallet Transaction Ledger
            </h2>

            {loadingData ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-onion-500" />
              </div>
            ) : walletTxs.length === 0 ? (
              <p className="py-12 text-center text-xs text-gray-400">
                No wallet transactions yet. Add funds to enjoy 1-click instant top-ups!
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {walletTxs.map((tx) => {
                  const isCredit =
                    tx.type === 'deposit' ||
                    tx.type === 'refund' ||
                    (tx.type === 'admin_adjustment' &&
                      tx.balanceAfterBdt >= tx.balanceBeforeBdt);
                  return (
                    <div
                      key={tx.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-[#0B0D12] p-3.5 text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold uppercase text-slate-900 dark:text-white">
                            {tx.type.replace('_', ' ')}
                          </span>
                          <span
                            className={cn(
                              'rounded-full px-2 py-0.5 text-[10px] font-bold uppercase',
                              tx.status === 'completed'
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : tx.status === 'rejected'
                                ? 'bg-rose-500/15 text-rose-400'
                                : 'bg-amber-500/15 text-amber-400'
                            )}
                          >
                            {tx.status}
                          </span>
                        </div>
                        <p className="mt-0.5 text-gray-400">{tx.note}</p>
                        <span className="text-[10px] text-gray-500">
                          {formatDateTime(tx.createdAt)}
                        </span>
                      </div>

                      <div className="text-right">
                        <p
                          className={cn(
                            'font-display text-sm font-extrabold',
                            isCredit ? 'text-emerald-400' : 'text-onion-400'
                          )}
                        >
                          {isCredit ? '+' : '-'}
                          {formatAmount(tx.amountBdt)}
                        </p>
                        <span className="text-[10px] text-gray-500">
                          Bal: {formatAmount(tx.balanceAfterBdt)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ORDER HISTORY & INVOICES */}
      {tab === 'orders' && (
        <div className="glass-card p-6">
          <h2 className="font-display text-lg font-bold border-b border-slate-200 dark:border-white/10 pb-3">
            Your Top-Up Orders &amp; Invoices
          </h2>

          {orders.length === 0 ? (
            <div className="py-14 text-center space-y-3">
              <p className="text-sm text-gray-400">You haven&apos;t placed any top-up orders yet.</p>
              <Link href="/games" className="btn-orange py-2.5 px-5 text-xs">
                Browse Games
              </Link>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {orders.map((o) => (
                <div
                  key={o.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0D12] p-4 sm:flex-row sm:items-center text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {o.orderNumber}
                      </span>
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase',
                          o.orderStatus === 'delivered'
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : o.orderStatus === 'failed' || o.orderStatus === 'refunded'
                            ? 'bg-rose-500/15 text-rose-400'
                            : 'bg-amber-500/15 text-amber-400'
                        )}
                      >
                        {o.orderStatus.replace('_', ' ')}
                      </span>
                      <span className="text-gray-500">{formatDateTime(o.createdAt)}</span>
                    </div>

                    <p className="text-sm font-bold text-onion-400">
                      {o.gameTitle} — {o.packageName}
                    </p>
                    <p className="text-gray-400">
                      Target UID: {o.playerUid} • Method: {o.paymentMethod.toUpperCase()}
                      {o.trxId ? ` (TrxID: ${o.trxId})` : ''}
                    </p>

                    {o.fulfillment?.voucherCode && (
                      <div className="inline-flex items-center gap-2 rounded-lg bg-emerald-500/15 px-2.5 py-1 font-mono text-emerald-300 font-bold">
                        <span>PIN: {o.fulfillment.voucherCode}</span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard
                              .writeText(o.fulfillment.voucherCode!)
                              .catch(() => null);
                            showToast('PIN copied!', 'success');
                          }}
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="mr-2 font-display text-base font-extrabold text-slate-900 dark:text-white">
                      {formatAmount(o.totalBdt)}
                    </span>
                    <Link
                      href={`/track-order?order=${encodeURIComponent(o.orderNumber)}`}
                      className="btn-secondary py-2 px-3 text-xs"
                    >
                      <span>Track</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() =>
                        downloadOrderInvoiceHtml(
                          {
                            id: o.id,
                            orderNumber: o.orderNumber,
                            gameSlug: o.gameSlug,
                            gameTitle: o.gameTitle,
                            packageName: o.packageName,
                            maskedPlayerUid: maskPlayerUid(o.playerUid),
                            verifiedPlayerName: o.verifiedPlayerName,
                            paymentMethod: o.paymentMethod,
                            paymentMode: o.paymentMode,
                            paymentStatus: o.paymentStatus,
                            orderStatus: o.orderStatus,
                            totalBdt: o.totalBdt,
                            totalUsd: o.totalUsd,
                            currency: o.currency,
                            hasVoucherCode: Boolean(o.fulfillment?.voucherCode),
                            refundedToWallet: o.refundedToWallet,
                            statusHistory: o.statusHistory,
                            createdAt: o.createdAt,
                            updatedAt: o.updatedAt,
                          },
                          o.fulfillment?.voucherCode
                        )
                      }
                      className="btn-orange py-2 px-3 text-xs"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Invoice</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SUPPORT TICKETS */}
      {tab === 'tickets' && (
        <div className="grid gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleCreateTicket}
            className="glass-card lg:col-span-5 p-6 space-y-4 h-fit"
          >
            <h2 className="font-display text-lg font-bold">Open New Support Ticket</h2>
            <div>
              <label className="mb-1 block text-xs font-bold text-gray-300">Subject *</label>
              <input
                type="text"
                required
                value={ticketSubject}
                onChange={(e) => setTicketSubject(e.target.value)}
                placeholder="e.g. Manual bKash TrxID verification"
                className="input-gaming text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-300">
                  Category
                </label>
                <select
                  value={ticketCategory}
                  onChange={(e) =>
                    setTicketCategory(
                      e.target.value as
                        | 'order_delay'
                        | 'payment_issue'
                        | 'wrong_uid'
                        | 'wallet'
                        | 'general'
                    )
                  }
                  className="input-gaming text-xs"
                >
                  <option value="payment_issue">Payment / TrxID</option>
                  <option value="order_delay">Order Delivery</option>
                  <option value="wrong_uid">Wrong UID Entered</option>
                  <option value="wallet">Onion Wallet</option>
                  <option value="general">General Inquiry</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-300">
                  Order ID (Optional)
                </label>
                <input
                  type="text"
                  value={ticketOrderId}
                  onChange={(e) => setTicketOrderId(e.target.value.toUpperCase())}
                  placeholder="OTU-..."
                  className="input-gaming text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-gray-300">
                Describe Your Issue *
              </label>
              <textarea
                rows={4}
                required
                minLength={10}
                value={ticketMessage}
                onChange={(e) => setTicketMessage(e.target.value)}
                placeholder="Provide your Order ID, TrxID, or details..."
                className="input-gaming text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={submittingTicket}
              className="btn-orange w-full py-3 text-xs font-extrabold"
            >
              {submittingTicket ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" />
                  <span>Submit Ticket</span>
                </>
              )}
            </button>
          </form>

          <div className="glass-card lg:col-span-7 p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">Your Tickets</h2>
            {tickets.length === 0 ? (
              <p className="py-10 text-center text-xs text-gray-400">
                No open support tickets.
              </p>
            ) : (
              tickets.map((t) => (
                <div
                  key={t.id}
                  className="rounded-2xl border border-white/10 bg-[#0B0D12] p-4 space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">{t.subject}</span>
                    <span className="rounded-full bg-onion-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase text-onion-300">
                      {t.status}
                    </span>
                  </div>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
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
                        <div className="flex justify-between text-[10px] text-gray-400">
                          <strong className="text-onion-300">{m.senderName}</strong>
                          <span>{formatDateTime(m.createdAt)}</span>
                        </div>
                        <p className="mt-1 text-gray-200">{m.message}</p>
                      </div>
                    ))}
                  </div>
                  {t.status !== 'resolved' && (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={replyMap[t.id] || ''}
                        onChange={(e) =>
                          setReplyMap((prev) => ({ ...prev, [t.id]: e.target.value }))
                        }
                        placeholder="Write a reply..."
                        className="input-gaming py-2 text-xs"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const msg = replyMap[t.id];
                          if (!msg?.trim()) return;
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
                              replyMessage: msg,
                              demoEmail: !firebaseReady ? profile.email : undefined,
                            }),
                          });
                          setReplyMap((prev) => ({ ...prev, [t.id]: '' }));
                          await loadAllUserData();
                        }}
                        className="btn-secondary py-2 px-3 text-xs"
                      >
                        Reply
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: PROFILE SETTINGS */}
      {tab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="glass-card max-w-lg p-6 space-y-4">
          <h2 className="font-display text-lg font-bold">Profile &amp; Preferences</h2>
          <div>
            <label className="mb-1 block text-xs font-bold text-gray-300">
              Account Email
            </label>
            <input
              type="email"
              disabled
              value={profile.email}
              className="input-gaming opacity-60 cursor-not-allowed"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-gray-300">
              Display Name
            </label>
            <input
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="input-gaming"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-gray-300">
              Phone Number
            </label>
            <input
              type="tel"
              value={editPhone}
              onChange={(e) => setEditPhone(e.target.value)}
              placeholder="017XXXXXXXX"
              className="input-gaming"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-gray-300">
              Preferred Display Currency
            </label>
            <select
              value={editCurrency}
              onChange={(e) => setEditCurrency(e.target.value as CurrencyCode)}
              className="input-gaming"
            >
              <option value="BDT">Bangladeshi Taka (৳ BDT)</option>
              <option value="USD">US Dollar ($ USD)</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="btn-orange py-3 px-6 text-xs font-extrabold"
          >
            {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save Changes'}
          </button>
        </form>
      )}
    </div>
  );
}

export default function UserDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-24">
          <Loader2 className="h-8 w-8 animate-spin text-onion-500" />
        </div>
      }
    >
      <UserDashboardInner />
    </Suspense>
  );
}
