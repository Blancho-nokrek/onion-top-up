'use client';

import React, { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { PaymentMethodId } from '@/types';
import { useApp } from '@/context/AppProviders';
import { formatPrice } from '@/lib/utils';

const METHOD_THEMES: Record<
  Exclude<PaymentMethodId, 'wallet'>,
  { name: string; gradient: string; badge: string; placeholder: string }
> = {
  bkash: {
    name: 'bKash Automated Checkout',
    gradient: 'from-[#E2136E] to-[#A10C4E]',
    badge: 'bKash Tokenized API',
    placeholder: '017XXXXXXXX',
  },
  nagad: {
    name: 'Nagad Automated Gateway',
    gradient: 'from-[#F7941D] to-[#D9381E]',
    badge: 'Nagad Merchant Express',
    placeholder: '018XXXXXXXX',
  },
  rocket: {
    name: 'Rocket DBBL Instant Pay',
    gradient: 'from-[#8C3494] to-[#5E1F64]',
    badge: 'DBBL Nexus Gateway',
    placeholder: '019XXXXXXXXX',
  },
  bank: {
    name: 'SSLCommerz Bank / Card Checkout',
    gradient: 'from-[#2563EB] to-[#1E40AF]',
    badge: '3D Secure Card / NPSB',
    placeholder: '4532 •••• •••• 8891 / Account No',
  },
};

function GatewayCheckoutInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshProfile, showToast } = useApp();

  const targetType =
    (searchParams.get('target') as 'order' | 'wallet_deposit') || 'order';
  const referenceId = searchParams.get('ref') || '';
  const referenceNumber = searchParams.get('num') || referenceId;
  const invoiceId = searchParams.get('inv') || '';
  const method =
    (searchParams.get('method') as Exclude<PaymentMethodId, 'wallet'>) || 'bkash';
  const amountBdt = Number(searchParams.get('amount') || 0);
  const sigOk = searchParams.get('sigOk') || '';
  const sigFail = searchParams.get('sigFail') || '';

  const theme = METHOD_THEMES[method] || METHOD_THEMES.bkash;

  const [accountNumber, setAccountNumber] = useState('01712345678');
  const [otpCode, setOtpCode] = useState('123456');
  const [pin, setPin] = useState('12121');
  const [processing, setProcessing] = useState(false);

  const triggerWebhookAndRedirect = async (status: 'COMPLETED' | 'FAILED') => {
    setProcessing(true);
    try {
      const generatedTrxId = `${method.slice(0, 3).toUpperCase()}${Date.now()
        .toString(36)
        .toUpperCase()}${Math.random().toString(36).slice(2, 5).toUpperCase()}`;

      const res = await fetch('/api/payments/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: 'onion_sandbox',
          targetType,
          referenceId,
          invoiceId,
          trxId: generatedTrxId,
          paymentMethod: method,
          senderNumber: accountNumber,
          amountBdt,
          status,
          signature: status === 'COMPLETED' ? sigOk : sigFail,
        }),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        showToast(err.error || 'Payment verification error', 'error');
        setProcessing(false);
        return;
      }

      if (status === 'COMPLETED') {
        await refreshProfile();
        showToast(
          targetType === 'order'
            ? 'Payment verified! Automated delivery complete.'
            : 'Wallet funded instantaneously!',
          'success'
        );
      } else {
        showToast('Payment cancelled / failed.', 'error');
      }

      if (targetType === 'wallet_deposit') {
        router.push('/dashboard?tab=wallet');
      } else {
        router.push(`/track-order?order=${encodeURIComponent(referenceNumber)}`);
      }
    } catch {
      showToast('Network error contacting payment webhook.', 'error');
      setProcessing(false);
    }
  };

  if (!referenceId || !invoiceId) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="font-display text-lg font-bold">Invalid Payment Session</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="overflow-hidden rounded-3xl border border-white/15 bg-white dark:bg-surface-900 shadow-2xl">
        {/* Branded Gateway Header */}
        <div className={`bg-gradient-to-r ${theme.gradient} p-6 text-white`}>
          <div className="flex items-center justify-between">
            <span className="rounded-full bg-black/25 px-3 py-1 text-[10px] font-bold uppercase tracking-wider">
              {theme.badge}
            </span>
            <Lock className="h-4 w-4 opacity-80" />
          </div>
          <h1 className="mt-3 font-display text-xl font-extrabold">{theme.name}</h1>
          <p className="text-xs text-white/85">
            Merchant: <strong>ONION TOP UP DIGITAL</strong> • Ref: {referenceNumber}
          </p>

          <div className="mt-4 rounded-2xl bg-black/25 p-3.5 flex items-center justify-between">
            <span className="text-xs text-white/80">Total Payable Amount</span>
            <span className="font-display text-2xl font-extrabold">
              {formatPrice(amountBdt, 'BDT')}
            </span>
          </div>
        </div>

        {/* Interactive Gateway Verification Form */}
        <div className="p-6 space-y-4">
          <div className="rounded-xl border border-onion-500/30 bg-onion-500/10 p-3 text-[11px] text-slate-700 dark:text-onion-200">
            <strong>Interactive Live Gateway Mode:</strong> Click{' '}
            <strong>Confirm &amp; Pay Now</strong> below to fire a cryptographically signed HMAC webhook to{' '}
            <code>/api/payments/webhook</code> and trigger instant automated top-up fulfillment!
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-gray-300">
              {method === 'bank' ? 'Card / Bank Account Number' : `Your ${method.toUpperCase()} Account Number`}
            </label>
            <input
              type="text"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder={theme.placeholder}
              className="input-gaming"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-gray-300">
                One-Time OTP
              </label>
              <input
                type="text"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                className="input-gaming font-mono"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-gray-300">
                {method === 'bank' ? 'CVV / 3DS PIN' : 'Wallet PIN'}
              </label>
              <input
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="input-gaming font-mono"
              />
            </div>
          </div>

          <div className="pt-2 space-y-2.5">
            <button
              type="button"
              disabled={processing}
              onClick={() => triggerWebhookAndRedirect('COMPLETED')}
              className="btn-orange w-full py-3.5 text-sm font-extrabold"
            >
              {processing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Verifying &amp; Auto-Delivering...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Confirm &amp; Pay {formatPrice(amountBdt, 'BDT')}</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={processing}
              onClick={() => triggerWebhookAndRedirect('FAILED')}
              className="btn-secondary w-full py-2.5 text-xs text-rose-400 hover:border-rose-500/50"
            >
              <XCircle className="h-3.5 w-3.5" />
              <span>Cancel / Simulate Failed Payment</span>
            </button>
          </div>

          <div className="flex items-center justify-center gap-2 pt-1 text-[11px] text-gray-400">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            <span>HMAC-SHA256 Signed Automated Webhook Verification</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PaymentGatewayPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-24">
          <Loader2 className="h-8 w-8 animate-spin text-onion-500" />
        </div>
      }
    >
      <GatewayCheckoutInner />
    </Suspense>
  );
}
