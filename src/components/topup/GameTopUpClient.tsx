'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  HelpCircle,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Tag,
  Upload,
  UserCheck,
  Wallet,
  Zap,
} from 'lucide-react';
import type {
  Coupon,
  Game,
  PaymentExecutionMode,
  PaymentMethodId,
  PaymentSettings,
  TopUpPackage,
} from '@/types';
import { useApp } from '@/context/AppProviders';
import { getClientStorage } from '@/lib/firebase/client';
import { cn, formatPrice } from '@/lib/utils';

interface Props {
  game: Game;
  packages: TopUpPackage[];
  paymentSettings: PaymentSettings;
  coupons: Coupon[];
}

export function GameTopUpClient({
  game,
  packages,
  paymentSettings,
  coupons,
}: Props) {
  const router = useRouter();
  const {
    currency,
    formatAmount,
    profile,
    firebaseReady,
    getIdToken,
    refreshProfile,
    showToast,
  } = useApp();

  // Step 1: Player UID & Verification
  const [playerUid, setPlayerUid] = useState('');
  const [zoneId, setZoneId] = useState(game.serverOptions?.[0] || '');
  const [verifyingUid, setVerifyingUid] = useState(false);
  const [verifiedPlayerName, setVerifiedPlayerName] = useState('');
  const [uidError, setUidError] = useState('');

  // Step 2: Package Selection
  const defaultPkg = useMemo(
    () => packages.find((p) => p.popular || p.bestValue) || packages[0] || null,
    [packages]
  );
  const [selectedPkgId, setSelectedPkgId] = useState<string>(defaultPkg?.id || '');
  const selectedPkg = useMemo(
    () => packages.find((p) => p.id === selectedPkgId) || defaultPkg,
    [packages, selectedPkgId, defaultPkg]
  );

  // Step 3: Payment Method & Execution Mode
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>('bkash');
  const [paymentMode, setPaymentMode] =
    useState<PaymentExecutionMode>('automated_gateway');

  // Manual TrxID & Bank Transfer inputs
  const [senderNumber, setSenderNumber] = useState('');
  const [trxId, setTrxId] = useState('');
  const [selectedBankId, setSelectedBankId] = useState(
    paymentSettings.bank.bankAccounts[0]?.id || ''
  );
  const [bankReference, setBankReference] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [receiptFileName, setReceiptFileName] = useState('');
  const [uploadingReceipt, setUploadingReceipt] = useState(false);

  // Step 4: Coupon & Customer Contact
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountBdt: number;
    title: string;
  } | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');

  // Pre-populate email/phone when profile loads
  useEffect(() => {
    if (profile?.email && !customerEmail) {
      setCustomerEmail(profile.email);
    }
    if (profile?.phone && !customerPhone) {
      setCustomerPhone(profile.phone);
    }
  }, [profile, customerEmail, customerPhone]);

  // Synchronize paymentMode whenever paymentMethod changes based on Admin PaymentSettings
  useEffect(() => {
    if (paymentMethod === 'wallet') {
      setPaymentMode('wallet');
      return;
    }
    if (paymentMethod === 'bank') {
      const cfgMode = paymentSettings.bank.mode;
      setPaymentMode(cfgMode === 'manual' ? 'bank_transfer' : 'automated_gateway');
      return;
    }
    const cfgMode = paymentSettings[paymentMethod].mode;
    setPaymentMode(cfgMode === 'manual' ? 'manual_trx' : 'automated_gateway');
  }, [paymentMethod, paymentSettings]);

  // Reset verified name if UID changes
  const handleUidChange = (val: string) => {
    setPlayerUid(val);
    setVerifiedPlayerName('');
    setUidError('');
  };

  const handleVerifyUid = async () => {
    if (!playerUid.trim()) {
      setUidError(`Please enter your ${game.uidLabel}.`);
      return;
    }
    if (game.requiresZoneId && !zoneId.trim()) {
      setUidError(`Please enter your ${game.zoneLabel || 'Zone / Server'}.`);
      return;
    }

    setVerifyingUid(true);
    setUidError('');
    try {
      const res = await fetch('/api/topup/lookup-uid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gameSlug: game.slug,
          playerUid: playerUid.trim(),
          zoneId: zoneId.trim(),
        }),
      });
      const data = (await res.json()) as {
        verified?: boolean;
        playerName?: string;
        error?: string;
      };
      if (!res.ok || !data.verified) {
        setUidError(data.error || 'Could not verify Player UID.');
        setVerifiedPlayerName('');
      } else {
        setVerifiedPlayerName(data.playerName || 'Verified Gamer');
        showToast(`Verified account: ${data.playerName}`, 'success');
      }
    } catch {
      setUidError('Network error while checking UID. Please try again.');
    } finally {
      setVerifyingUid(false);
    }
  };

  // Price Calculations
  const subtotalBdt = selectedPkg?.priceBdt || 0;
  const discountBdt = appliedCoupon
    ? Math.min(appliedCoupon.discountBdt, Math.max(0, subtotalBdt - 1))
    : 0;
  const netAfterDiscount = Math.max(1, subtotalBdt - discountBdt);
  const feePercent =
    paymentMethod === 'wallet'
      ? 0
      : Number(paymentSettings[paymentMethod]?.feePercent || 0);
  const gatewayFeeBdt = Math.round((netAfterDiscount * feePercent) / 100);
  const totalBdt = netAfterDiscount + gatewayFeeBdt;

  // Re-validate coupon if selected package changes
  useEffect(() => {
    if (!appliedCoupon || !selectedPkg) return;
    fetch('/api/coupons/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: appliedCoupon.code,
        gameSlug: game.slug,
        subtotalBdt: selectedPkg.priceBdt,
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.valid) {
          setAppliedCoupon({
            code: data.code,
            title: data.title,
            discountBdt: data.discountBdt,
          });
        } else {
          setAppliedCoupon(null);
        }
      })
      .catch(() => null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPkgId]);

  const handleApplyCoupon = async (overrideCode?: string) => {
    const codeToTest = (overrideCode ?? couponInput).trim().toUpperCase();
    if (!codeToTest || !selectedPkg) return;

    setValidatingCoupon(true);
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: codeToTest,
          gameSlug: game.slug,
          subtotalBdt: selectedPkg.priceBdt,
        }),
      });
      const data = (await res.json()) as {
        valid?: boolean;
        code?: string;
        title?: string;
        discountBdt?: number;
        message?: string;
      };
      if (!res.ok || !data.valid) {
        showToast(data.message || 'Promo code not applicable.', 'error');
      } else {
        setCouponInput(data.code || codeToTest);
        setAppliedCoupon({
          code: data.code || codeToTest,
          title: data.title || 'Promo Applied',
          discountBdt: data.discountBdt || 0,
        });
        showToast(data.message || 'Promo code applied!', 'success');
      }
    } catch {
      showToast('Failed to validate promo code.', 'error');
    } finally {
      setValidatingCoupon(false);
    }
  };

  // Bank Receipt Upload to Firebase Storage
  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      showToast('Receipt file must be under 5 MB.', 'error');
      return;
    }

    const validMime = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!validMime.includes(file.type)) {
      showToast('Upload a JPG, PNG, WEBP image or PDF receipt.', 'error');
      return;
    }

    setUploadingReceipt(true);
    try {
      const storage = getClientStorage();
      if (firebaseReady && storage && profile?.uid) {
        const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-60);
        const storageRef = ref(
          storage,
          `receipts/${profile.uid}/${Date.now()}_${cleanName}`
        );
        await uploadBytes(storageRef, file, { contentType: file.type });
        const url = await getDownloadURL(storageRef);
        setReceiptUrl(url);
        setReceiptFileName(file.name);
        showToast('Bank transfer receipt uploaded securely!', 'success');
      } else {
        // Local Sandbox Fallback Receipt URL when Firebase Storage isn't configured yet
        const simulatedUrl = `https://storage.googleapis.com/onion-top-up-receipts/demo/${Date.now()}_${encodeURIComponent(
          file.name
        )}`;
        setReceiptUrl(simulatedUrl);
        setReceiptFileName(file.name);
        showToast('Receipt attached for verification!', 'success');
      }
    } catch {
      showToast('Could not upload receipt. Please sign in or enter reference number.', 'error');
    } finally {
      setUploadingReceipt(false);
    }
  };

  const copyText = (txt: string, label: string) => {
    navigator.clipboard.writeText(txt).catch(() => null);
    showToast(`${label} copied to clipboard`, 'info');
  };

  // Final Checkout Submission
  const handleCheckout = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setCheckoutError('');

    if (!selectedPkg) {
      setCheckoutError('Please select a top-up package.');
      return;
    }
    if (!playerUid.trim()) {
      setCheckoutError(`Step 1: Please enter your ${game.uidLabel}.`);
      return;
    }
    if (game.requiresZoneId && !zoneId.trim()) {
      setCheckoutError(`Step 1: Please enter your ${game.zoneLabel || 'Zone ID'}.`);
      return;
    }
    if (!customerEmail.trim() || !customerEmail.includes('@')) {
      setCheckoutError('Step 4: Enter a valid email address to receive your instant receipt.');
      return;
    }

    if (paymentMethod === 'wallet' && !profile) {
      setCheckoutError('Please Login / Register to pay with your Onion Wallet.');
      return;
    }

    const activeBank = paymentSettings.bank.bankAccounts.find(
      (b) => b.id === selectedBankId
    );

    setSubmitting(true);
    try {
      const token = await getIdToken();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          gameId: game.id,
          gameSlug: game.slug,
          packageId: selectedPkg.id,
          playerUid: playerUid.trim(),
          zoneId: zoneId.trim(),
          verifiedPlayerName,
          customerEmail: customerEmail.trim(),
          customerPhone: customerPhone.trim(),
          currency,
          paymentMethod,
          paymentMode,
          couponCode: appliedCoupon?.code || null,
          trxId: paymentMode === 'manual_trx' ? trxId.trim() : null,
          senderNumber: paymentMode === 'manual_trx' ? senderNumber.trim() : null,
          bankName:
            paymentMode === 'bank_transfer'
              ? activeBank?.bankName || 'Direct Bank Transfer'
              : null,
          bankReference:
            paymentMode === 'bank_transfer' ? bankReference.trim() : null,
          receiptUrl:
            paymentMode === 'bank_transfer' && receiptUrl ? receiptUrl : null,
          demoUserId: !firebaseReady && profile ? profile.uid : undefined,
        }),
      });

      const data = (await res.json()) as {
        order?: { orderNumber: string };
        paymentUrl?: string;
        redirectUrl?: string;
        error?: string;
      };

      if (!res.ok) {
        setCheckoutError(data.error || 'Unable to process checkout. Please review details.');
        showToast(data.error || 'Checkout error', 'error');
        return;
      }

      if (paymentMethod === 'wallet') {
        await refreshProfile();
        showToast('Instant Wallet Top-Up Completed!', 'success');
      }

      if (data.paymentUrl) {
        window.location.href = data.paymentUrl;
        return;
      }

      if (data.redirectUrl) {
        router.push(data.redirectUrl);
      }
    } catch {
      setCheckoutError('Network error during checkout. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const activeMobileConfig =
    paymentMethod === 'bkash' || paymentMethod === 'nagad' || paymentMethod === 'rocket'
      ? paymentSettings[paymentMethod]
      : null;

  const activeBankAccount =
    paymentSettings.bank.bankAccounts.find((b) => b.id === selectedBankId) ||
    paymentSettings.bank.bankAccounts[0];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 pb-28 lg:pb-14">
      {/* Top Game Banner Header */}
      <div className="glass-card relative mb-8 overflow-hidden rounded-3xl p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-20"
          style={{
            background: `linear-gradient(135deg, ${game.accentFrom} 0%, ${game.accentTo} 100%)`,
          }}
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div
              className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl text-3xl shadow-xl border border-white/25"
              style={{
                background: `linear-gradient(135deg, ${game.accentFrom} 0%, ${game.accentTo} 100%)`,
              }}
            >
              {game.iconUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={game.iconUrl}
                  alt={game.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                game.iconEmoji
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge-amber">
                  <Zap className="h-3 w-3 fill-current" />
                  <span>24/7 Instant Auto Delivery</span>
                </span>
                <span className="text-xs font-medium text-slate-500 dark:text-gray-400">
                  {game.publisher}
                </span>
              </div>
              <h1 className="mt-1 font-display text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">
                {game.title}
              </h1>
              <p className="text-xs text-slate-600 dark:text-gray-300 sm:text-sm">
                {game.subtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 font-semibold text-emerald-500 dark:text-emerald-400">
              <ShieldCheck className="h-4 w-4" />
              <span>Official Direct Channel</span>
            </span>
          </div>
        </div>
      </div>

      {/* Main 2-Column 4-Step Flow Layout */}
      <form onSubmit={handleCheckout} className="grid gap-8 lg:grid-cols-12">
        {/* LEFT COLUMN: Steps 1, 2, 3 */}
        <div className="lg:col-span-8 space-y-6">
          {/* ================================================================ */}
          {/* STEP 1: ENTER PLAYER UID / ZONE ID + AUTOMATED LOOKUP            */}
          {/* ================================================================ */}
          <section className="glass-card p-6" aria-labelledby="step-1-heading">
            <div className="flex items-center gap-3 border-b border-slate-200 dark:border-white/10 pb-4">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-gradient font-display text-sm font-extrabold text-white shadow-orange-glow">
                1
              </span>
              <div>
                <h2
                  id="step-1-heading"
                  className="font-display text-base font-bold text-slate-900 dark:text-white sm:text-lg"
                >
                  Enter Account Details &amp; Verify Player
                </h2>
                <p className="text-xs text-slate-500 dark:text-gray-400">
                  Instant automated lookup confirms your gamer tag before payment.
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-12">
              <div className={game.requiresZoneId ? 'sm:col-span-6' : 'sm:col-span-8'}>
                <label
                  htmlFor="player-uid-input"
                  className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-gray-300"
                >
                  {game.uidLabel} <span className="text-onion-500">*</span>
                </label>
                <input
                  id="player-uid-input"
                  type="text"
                  required
                  value={playerUid}
                  onChange={(e) => handleUidChange(e.target.value)}
                  placeholder={game.uidPlaceholder}
                  className="input-gaming"
                />
              </div>

              {game.requiresZoneId && (
                <div className="sm:col-span-3">
                  <label
                    htmlFor="zone-id-input"
                    className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-gray-300"
                  >
                    {game.zoneLabel || 'Zone ID'} <span className="text-onion-500">*</span>
                  </label>
                  {game.serverOptions && game.serverOptions.length > 0 ? (
                    <select
                      id="zone-id-input"
                      value={zoneId}
                      onChange={(e) => {
                        setZoneId(e.target.value);
                        setVerifiedPlayerName('');
                      }}
                      className="input-gaming"
                    >
                      {game.serverOptions.map((srv) => (
                        <option key={srv} value={srv}>
                          {srv}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id="zone-id-input"
                      type="text"
                      required
                      value={zoneId}
                      onChange={(e) => {
                        setZoneId(e.target.value);
                        setVerifiedPlayerName('');
                      }}
                      placeholder={game.zonePlaceholder || '1234'}
                      className="input-gaming"
                    />
                  )}
                </div>
              )}

              <div
                className={cn(
                  'flex items-end',
                  game.requiresZoneId ? 'sm:col-span-3' : 'sm:col-span-4'
                )}
              >
                <button
                  type="button"
                  onClick={handleVerifyUid}
                  disabled={verifyingUid}
                  className="btn-secondary w-full py-3 text-xs font-bold border-onion-500/40 text-onion-500 dark:text-onion-300"
                >
                  {verifyingUid ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Checking...</span>
                    </>
                  ) : (
                    <>
                      <UserCheck className="h-4 w-4" />
                      <span>Verify Player</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Verified Player Result / Error */}
            {verifiedPlayerName && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-semibold text-emerald-500 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  Verified Player: <strong>{verifiedPlayerName}</strong>
                  {zoneId ? ` (${zoneId})` : ''}
                </span>
              </div>
            )}

            {uidError && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-400">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{uidError}</span>
              </div>
            )}

            <p className="mt-3 flex items-start gap-1.5 text-[11px] text-slate-500 dark:text-gray-400">
              <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-onion-500" />
              <span>{game.uidHelpText}</span>
            </p>
          </section>

          {/* ================================================================ */}
          {/* STEP 2: SELECT TOP-UP PACKAGE                                    */}
          {/* ================================================================ */}
          <section className="glass-card p-6" aria-labelledby="step-2-heading">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-gradient font-display text-sm font-extrabold text-white shadow-orange-glow">
                  2
                </span>
                <div>
                  <h2
                    id="step-2-heading"
                    className="font-display text-base font-bold text-slate-900 dark:text-white sm:text-lg"
                  >
                    Select {game.currencyName} Package
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-gray-400">
                    All prices include instant automated delivery.
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-onion-500">
                {packages.length} Options
              </span>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {packages.map((pkg) => {
                const isSelected = selectedPkg?.id === pkg.id;
                const outOfStock = pkg.stock !== null && pkg.stock <= 0;

                return (
                  <button
                    key={pkg.id}
                    type="button"
                    disabled={outOfStock}
                    onClick={() => setSelectedPkgId(pkg.id)}
                    className={cn(
                      'relative flex flex-col justify-between rounded-2xl border p-4 text-left transition-all',
                      outOfStock
                        ? 'cursor-not-allowed opacity-45 border-white/5'
                        : isSelected
                        ? 'border-onion-500 bg-onion-500/10 shadow-orange-glow ring-1 ring-onion-500'
                        : 'border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0B0D12]/70 hover:border-onion-500/50'
                    )}
                  >
                    {/* Top Badges */}
                    <div className="flex items-center justify-between gap-2">
                      {pkg.bestValue ? (
                        <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-400">
                          ★ Best Value
                        </span>
                      ) : pkg.popular ? (
                        <span className="rounded-md bg-onion-500/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-onion-400">
                          🔥 Popular
                        </span>
                      ) : (
                        <span className="text-[10px] font-medium text-gray-400">
                          Instant {game.currencyName}
                        </span>
                      )}

                      {isSelected && (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-onion-500 text-white">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                    </div>

                    <div className="mt-2.5">
                      <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        {pkg.name}
                      </p>
                      {pkg.bonusText && (
                        <p className="mt-0.5 text-[11px] font-medium text-emerald-500 dark:text-emerald-400">
                          {pkg.bonusText}
                        </p>
                      )}
                    </div>

                    <div className="mt-3 flex items-baseline gap-2 border-t border-slate-200/70 dark:border-white/5 pt-2.5">
                      <span className="font-display text-base font-extrabold text-onion-500 dark:text-onion-400">
                        {formatAmount(pkg.priceBdt)}
                      </span>
                      {pkg.originalPriceBdt && pkg.originalPriceBdt > pkg.priceBdt && (
                        <span className="text-xs text-gray-500 line-through">
                          {formatAmount(pkg.originalPriceBdt)}
                        </span>
                      )}
                      {outOfStock && (
                        <span className="ml-auto text-[10px] font-bold text-rose-400">
                          Sold Out
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* ================================================================ */}
          {/* STEP 3: SELECT PAYMENT METHOD (WALLET, bKASH, NAGAD, ROCKET, BANK)*/}
          {/* ================================================================ */}
          <section className="glass-card p-6" aria-labelledby="step-3-heading">
            <div className="flex items-center gap-3 border-b border-slate-200 dark:border-white/10 pb-4">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-gradient font-display text-sm font-extrabold text-white shadow-orange-glow">
                3
              </span>
              <div>
                <h2
                  id="step-3-heading"
                  className="font-display text-base font-bold text-slate-900 dark:text-white sm:text-lg"
                >
                  Choose Payment Method
                </h2>
                <p className="text-xs text-slate-500 dark:text-gray-400">
                  Pay instantly via Onion Wallet, Automated Gateway, or Direct TrxID / Bank Transfer.
                </p>
              </div>
            </div>

            {/* Payment Method Selector Cards */}
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {[
                {
                  id: 'wallet' as const,
                  name: 'Onion Wallet',
                  sub: profile
                    ? `Bal: ${formatAmount(profile.walletBalanceBdt)}`
                    : '1-Click Instant',
                  accent: 'bg-onion-500',
                  enabled: paymentSettings.walletEnabled,
                },
                {
                  id: 'bkash' as const,
                  name: 'bKash',
                  sub: 'Auto / TrxID',
                  accent: 'bg-[#E2136E]',
                  enabled: paymentSettings.bkash.enabled,
                },
                {
                  id: 'nagad' as const,
                  name: 'Nagad',
                  sub: 'Auto / TrxID',
                  accent: 'bg-[#F7941D]',
                  enabled: paymentSettings.nagad.enabled,
                },
                {
                  id: 'rocket' as const,
                  name: 'Rocket',
                  sub: 'Auto / TrxID',
                  accent: 'bg-[#8C3494]',
                  enabled: paymentSettings.rocket.enabled,
                },
                {
                  id: 'bank' as const,
                  name: 'Bank / Card',
                  sub: 'Card / Transfer',
                  accent: 'bg-[#2563EB]',
                  enabled: paymentSettings.bank.enabled,
                },
              ]
                .filter((m) => m.enabled)
                .map((m) => {
                  const active = paymentMethod === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id)}
                      className={cn(
                        'flex flex-col justify-between rounded-2xl border p-3.5 text-left transition-all',
                        active
                          ? 'border-onion-500 bg-onion-500/10 shadow-orange-glow ring-1 ring-onion-500'
                          : 'border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0B0D12]/70 hover:border-onion-500/40'
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`h-3 w-3 rounded-full ${m.accent}`} />
                        {active && <Check className="h-3.5 w-3.5 text-onion-500" />}
                      </div>
                      <div className="mt-3">
                        <p className="font-display text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
                          {m.name}
                        </p>
                        <p className="mt-0.5 truncate text-[10px] text-gray-400">{m.sub}</p>
                      </div>
                    </button>
                  );
                })}
            </div>

            {/* Dynamic Payment Method Sub-Panel */}
            <div className="mt-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0D12] p-4 sm:p-5">
              {/* CASE 1: ONION WALLET */}
              {paymentMethod === 'wallet' && (
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-onion-500/15 text-onion-500">
                      <Wallet className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        1-Click Instant Onion Wallet Deduction
                      </p>
                      {profile ? (
                        <p className="mt-0.5 text-xs text-gray-400">
                          Available Balance:{' '}
                          <strong className="text-onion-400">
                            {formatAmount(profile.walletBalanceBdt)}
                          </strong>
                          {profile.walletBalanceBdt < totalBdt && (
                            <span className="ml-2 text-rose-400">
                              (Need {formatAmount(totalBdt - profile.walletBalanceBdt)} more)
                            </span>
                          )}
                        </p>
                      ) : (
                        <p className="mt-0.5 text-xs text-amber-400">
                          Sign in to pay instantly with your Onion Wallet balance.
                        </p>
                      )}
                    </div>
                  </div>
                  {profile ? (
                    <Link
                      href="/dashboard?tab=wallet"
                      className="btn-secondary py-2 px-3.5 text-xs"
                    >
                      + Add Money
                    </Link>
                  ) : (
                    <Link href="/login" className="btn-orange py-2 px-4 text-xs">
                      Sign In
                    </Link>
                  )}
                </div>
              )}

              {/* CASE 2: bKASH / NAGAD / ROCKET */}
              {activeMobileConfig && (
                <div className="space-y-4">
                  {/* Mode Switcher when Admin enabled 'both' */}
                  {activeMobileConfig.mode === 'both' && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setPaymentMode('automated_gateway')}
                        className={cn(
                          'flex items-center gap-2.5 rounded-xl border p-3 text-left text-xs transition',
                          paymentMode === 'automated_gateway'
                            ? 'border-onion-500 bg-onion-500/15 text-slate-900 dark:text-white font-bold'
                            : 'border-slate-200 dark:border-white/10 text-gray-400'
                        )}
                      >
                        <Zap className="h-4 w-4 shrink-0 text-onion-500" />
                        <div>
                          <p>Automated {activeMobileConfig.label} Checkout</p>
                          <p className="text-[10px] font-normal text-gray-400">
                            Instant OTP/PIN verification &amp; 10-sec delivery
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentMode('manual_trx')}
                        className={cn(
                          'flex items-center gap-2.5 rounded-xl border p-3 text-left text-xs transition',
                          paymentMode === 'manual_trx'
                            ? 'border-onion-500 bg-onion-500/15 text-slate-900 dark:text-white font-bold'
                            : 'border-slate-200 dark:border-white/10 text-gray-400'
                        )}
                      >
                        <CreditCard className="h-4 w-4 shrink-0 text-amber-400" />
                        <div>
                          <p>Send Money / Make Payment (TrxID)</p>
                          <p className="text-[10px] font-normal text-gray-400">
                            Pay via {activeMobileConfig.label} App &amp; submit TrxID
                          </p>
                        </div>
                      </button>
                    </div>
                  )}

                  {paymentMode === 'automated_gateway' ? (
                    <div className="flex items-start gap-3 text-xs text-slate-600 dark:text-gray-300">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <p>
                        You will be redirected to our secure{' '}
                        <strong>{activeMobileConfig.label} Automated Checkout</strong> to authorize{' '}
                        <strong>{formatPrice(totalBdt, 'BDT')}</strong>. As soon as payment succeeds, your{' '}
                        <strong>{selectedPkg?.name}</strong> is delivered automatically!
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Merchant / Personal Number Box */}
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-onion-500/30 bg-onion-500/10 p-3.5">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-onion-400">
                            {activeMobileConfig.label} {activeMobileConfig.accountType} Number
                          </span>
                          <p className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                            {activeMobileConfig.merchantNumber}
                          </p>
                          <p className="text-[11px] text-gray-400">
                            Send exact amount:{' '}
                            <strong className="text-onion-400">
                              {formatPrice(totalBdt, 'BDT')}
                            </strong>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            copyText(
                              activeMobileConfig.merchantNumber,
                              `${activeMobileConfig.label} Number`
                            )
                          }
                          className="btn-secondary py-2 px-3 text-xs"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy Number</span>
                        </button>
                      </div>

                      {/* Step-by-Step Instructions */}
                      <ul className="space-y-1.5 text-xs text-slate-600 dark:text-gray-400">
                        {activeMobileConfig.instructions.map((step, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="font-bold text-onion-500">{idx + 1}.</span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ul>

                      {/* Sender Number & TrxID Inputs */}
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-gray-300">
                            Your Sender {activeMobileConfig.label} Number *
                          </label>
                          <input
                            type="tel"
                            required={paymentMode === 'manual_trx'}
                            value={senderNumber}
                            onChange={(e) => setSenderNumber(e.target.value)}
                            placeholder="e.g. 017XXXXXXXX"
                            className="input-gaming"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-gray-300">
                            Transaction ID (TrxID) *
                          </label>
                          <input
                            type="text"
                            required={paymentMode === 'manual_trx'}
                            value={trxId}
                            onChange={(e) => setTrxId(e.target.value.toUpperCase())}
                            placeholder="e.g. BKS94K28LP"
                            className="input-gaming uppercase font-mono"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* CASE 3: BANK TRANSFER / BANK CARD */}
              {paymentMethod === 'bank' && (
                <div className="space-y-4">
                  {paymentSettings.bank.mode === 'both' && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setPaymentMode('automated_gateway')}
                        className={cn(
                          'flex items-center gap-2.5 rounded-xl border p-3 text-left text-xs transition',
                          paymentMode === 'automated_gateway'
                            ? 'border-onion-500 bg-onion-500/15 text-slate-900 dark:text-white font-bold'
                            : 'border-slate-200 dark:border-white/10 text-gray-400'
                        )}
                      >
                        <CreditCard className="h-4 w-4 shrink-0 text-onion-500" />
                        <div>
                          <p>Automated Bank Card / Net Banking</p>
                          <p className="text-[10px] font-normal text-gray-400">
                            Visa, Mastercard, AMEX, Citytouch, NexusPay
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentMode('bank_transfer')}
                        className={cn(
                          'flex items-center gap-2.5 rounded-xl border p-3 text-left text-xs transition',
                          paymentMode === 'bank_transfer'
                            ? 'border-onion-500 bg-onion-500/15 text-slate-900 dark:text-white font-bold'
                            : 'border-slate-200 dark:border-white/10 text-gray-400'
                        )}
                      >
                        <Building2 className="h-4 w-4 shrink-0 text-sky-400" />
                        <div>
                          <p>Direct Bank Account Transfer (NPSB/BEFTN)</p>
                          <p className="text-[10px] font-normal text-gray-400">
                            Transfer to our BD bank account &amp; upload slip
                          </p>
                        </div>
                      </button>
                    </div>
                  )}

                  {paymentMode === 'automated_gateway' ? (
                    <div className="flex items-start gap-3 text-xs text-slate-600 dark:text-gray-300">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <p>
                        Pay securely with any local or international{' '}
                        <strong>Visa, Mastercard, AMEX, or Internet Banking</strong> via our encrypted gateway. Delivery triggers automatically upon bank authorization.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Select Bank Account */}
                      <div>
                        <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-gray-300">
                          Select Official Bank Account
                        </label>
                        <select
                          value={selectedBankId}
                          onChange={(e) => setSelectedBankId(e.target.value)}
                          className="input-gaming"
                        >
                          {paymentSettings.bank.bankAccounts.map((acct) => (
                            <option key={acct.id} value={acct.id}>
                              {acct.bankName} — {acct.accountNumber}
                            </option>
                          ))}
                        </select>
                      </div>

                      {activeBankAccount && (
                        <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-4 text-xs space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-sky-400">
                              {activeBankAccount.bankName}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                copyText(activeBankAccount.accountNumber, 'Account Number')
                              }
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-onion-400 hover:underline"
                            >
                              <Copy className="h-3 w-3" />
                              Copy A/C No
                            </button>
                          </div>
                          <p className="text-slate-700 dark:text-gray-200">
                            Account Name: <strong>{activeBankAccount.accountName}</strong>
                          </p>
                          <p className="text-slate-700 dark:text-gray-200">
                            Account Number:{' '}
                            <strong className="font-mono text-sm">
                              {activeBankAccount.accountNumber}
                            </strong>
                          </p>
                          <p className="text-gray-400">
                            Branch: {activeBankAccount.branchName} • Routing:{' '}
                            {activeBankAccount.routingNumber}
                          </p>
                        </div>
                      )}

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-gray-300">
                            Bank Transfer Reference / TrxID *
                          </label>
                          <input
                            type="text"
                            required={paymentMode === 'bank_transfer'}
                            value={bankReference}
                            onChange={(e) => setBankReference(e.target.value.toUpperCase())}
                            placeholder="e.g. NPSB84920142"
                            className="input-gaming uppercase font-mono"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-gray-300">
                            Receipt Screenshot (Optional / Faster Verify)
                          </label>
                          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-onion-500/40 bg-onion-500/5 px-3 py-2.5 text-xs font-semibold text-onion-400 hover:bg-onion-500/10 transition">
                            {uploadingReceipt ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                <span>Uploading...</span>
                              </>
                            ) : (
                              <>
                                <Upload className="h-4 w-4" />
                                <span className="truncate">
                                  {receiptFileName || 'Upload Receipt (JPG/PNG/PDF)'}
                                </span>
                              </>
                            )}
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,application/pdf"
                              onChange={handleReceiptUpload}
                              className="hidden"
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* How to Top Up Guide Accordion Card */}
          <section className="glass-card p-6">
            <h3 className="font-display text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              How {game.title} Automated Delivery Works
            </h3>
            <ol className="mt-3 grid gap-2.5 sm:grid-cols-2 text-xs text-slate-600 dark:text-gray-400">
              {game.howToTopUp.map((tip, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-[#0B0D12]/60 p-3"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-onion-500/20 text-[11px] font-bold text-onion-400">
                    {i + 1}
                  </span>
                  <span>{tip}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* ================================================================== */}
        {/* RIGHT COLUMN: STEP 4 (PROMO CODE, SUMMARY & INSTANT CHECKOUT CTA)  */}
        {/* ================================================================== */}
        <div className="lg:col-span-4">
          <div className="glass-card sticky top-20 p-6 space-y-5 border-onion-500/30">
            <div className="flex items-center gap-3 border-b border-slate-200 dark:border-white/10 pb-4">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-gradient font-display text-sm font-extrabold text-white shadow-orange-glow">
                4
              </span>
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Promo &amp; Instant Checkout
                </h2>
                <p className="text-xs text-gray-400">Review summary &amp; complete order</p>
              </div>
            </div>

            {/* Delivery Contact Details */}
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="checkout-email"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-gray-300"
                >
                  Delivery Receipt Email <span className="text-onion-500">*</span>
                </label>
                <input
                  id="checkout-email"
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="gamer@gmail.com"
                  className="input-gaming py-2.5 text-xs"
                />
              </div>

              <div>
                <label
                  htmlFor="checkout-phone"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-gray-300"
                >
                  Mobile Number (Optional SMS/Support)
                </label>
                <input
                  id="checkout-phone"
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="input-gaming py-2.5 text-xs"
                />
              </div>
            </div>

            {/* Promo / Coupon Code Input */}
            <div className="space-y-2 pt-1">
              <label className="block text-xs font-bold text-slate-700 dark:text-gray-300">
                Promo / Coupon Code
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="e.g. ONION10"
                    className="input-gaming py-2.5 pl-8 text-xs uppercase font-bold"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleApplyCoupon()}
                  disabled={validatingCoupon || !couponInput.trim()}
                  className="btn-secondary py-2.5 px-4 text-xs"
                >
                  {validatingCoupon ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    'Apply'
                  )}
                </button>
              </div>

              {/* Available Promo Chips */}
              {coupons.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {coupons.map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => handleApplyCoupon(c.code)}
                      className="inline-flex items-center gap-1 rounded-lg border border-dashed border-onion-500/40 bg-onion-500/10 px-2 py-1 text-[10px] font-bold text-onion-400 hover:bg-onion-500/20 transition"
                    >
                      <Sparkles className="h-2.5 w-2.5" />
                      <span>{c.code}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Order Summary Breakdown */}
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0D12] p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-gray-400">Game</span>
                <span className="font-bold text-slate-900 dark:text-white">{game.title}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-400">Package</span>
                <span className="font-bold text-onion-400">
                  {selectedPkg?.name || 'Select package'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-400">Target Account</span>
                <span className="font-semibold text-slate-900 dark:text-white truncate max-w-[160px]">
                  {verifiedPlayerName || playerUid || 'Not entered'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-400">Payment</span>
                <span className="font-bold uppercase text-slate-900 dark:text-white">
                  {paymentMethod} ({paymentMode === 'automated_gateway' ? 'Auto' : paymentMode === 'wallet' ? '1-Click' : 'Verify'})
                </span>
              </div>

              <div className="border-t border-slate-200 dark:border-white/10 pt-2.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-gray-400">Subtotal</span>
                  <span>{formatAmount(subtotalBdt)}</span>
                </div>

                {discountBdt > 0 && (
                  <div className="flex items-center justify-between text-emerald-400 font-semibold">
                    <span>Promo ({appliedCoupon?.code})</span>
                    <span>-{formatAmount(discountBdt)}</span>
                  </div>
                )}

                {gatewayFeeBdt > 0 && (
                  <div className="flex items-center justify-between text-gray-400">
                    <span>Gateway Fee</span>
                    <span>+{formatAmount(gatewayFeeBdt)}</span>
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-slate-200 dark:border-white/10 pt-2 text-base font-extrabold">
                  <span className="text-slate-900 dark:text-white">Total Payable</span>
                  <div className="text-right">
                    <span className="font-display text-lg text-onion-500">
                      {formatAmount(totalBdt)}
                    </span>
                    {currency === 'USD' && (
                      <span className="block text-[10px] font-normal text-gray-400">
                        ({formatPrice(totalBdt, 'BDT')} BDT)
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {checkoutError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-400">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{checkoutError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !selectedPkg}
              className="btn-orange w-full py-3.5 text-sm font-extrabold"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Processing Top-Up...</span>
                </>
              ) : (
                <>
                  <Zap className="h-4 w-4 fill-white" />
                  <span>Pay &amp; Top Up Instantly ({formatAmount(totalBdt)})</span>
                </>
              )}
            </button>

            <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-gray-400">
              <Lock className="h-3 w-3 text-emerald-400" />
              <span>256-bit Encrypted Checkout • Auto Wallet Refund Guarantee</span>
            </p>
          </div>
        </div>
      </form>

      {/* ==================================================================== */}
      {/* MOBILE STICKY BOTTOM CHECKOUT BAR (Mobile-First Optimization)        */}
      {/* ==================================================================== */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-onion-500/30 bg-white/95 dark:bg-[#0B0D12]/95 px-4 py-3 backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium text-gray-400">
              {selectedPkg?.name || 'Select a package'}
            </p>
            <p className="font-display text-base font-extrabold text-onion-500">
              {formatAmount(totalBdt)}
            </p>
          </div>
          <button
            type="button"
            disabled={submitting || !selectedPkg}
            onClick={() => handleCheckout()}
            className="btn-orange py-2.5 px-5 text-xs font-extrabold"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Zap className="h-3.5 w-3.5 fill-white" />
                <span>Pay &amp; Top Up</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
