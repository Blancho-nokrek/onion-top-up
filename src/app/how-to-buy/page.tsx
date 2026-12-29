'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  CheckCircle2,
  CreditCard,
  Smartphone,
  Wallet,
  Zap,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const GUIDES = {
  bkash: {
    title: 'How to Top Up with bKash (Automated & TrxID)',
    color: 'text-[#E2136E]',
    steps: [
      'Select your desired game (e.g., Free Fire or PUBG Mobile), enter your Player UID, and click "Verify Player".',
      'Choose your top-up package and select "bKash" in Step 3.',
      'For Instant Automated Checkout: Keep "Automated bKash Checkout" selected, click "Pay & Top Up Instantly", enter your bKash number, OTP, and PIN — your currency delivers automatically within 10 seconds!',
      'For Send Money / Payment TrxID: Switch to "Send Money / Make Payment (TrxID)", send the exact BDT total to our bKash Merchant/Personal number displayed on screen, paste your 10-character bKash TrxID & sender number, and submit.',
    ],
  },
  nagad: {
    title: 'How to Top Up with Nagad (Automated & TrxID)',
    color: 'text-[#F7941D]',
    steps: [
      'Verify your game Player UID / Zone ID and pick your denomination in Steps 1 & 2.',
      'Select "Nagad" in Step 3.',
      'Automated Mode: Proceed directly to the Nagad Express Gateway, authorize with OTP + PIN, and receive instant automated delivery.',
      'Manual TrxID Mode: Open your Nagad App or dial *167#, complete Merchant Pay / Send Money for the exact total amount, then enter your sender Nagad number and TrxID on the checkout form.',
    ],
  },
  rocket: {
    title: 'How to Top Up with Rocket (DBBL)',
    color: 'text-[#A855F7]',
    steps: [
      'Enter & verify your Player UID and select your top-up bundle.',
      'Choose "Rocket" as your payment channel in Step 3.',
      'Pay instantly via Automated Rocket / Nexus Gateway, OR dial *322# / open NexusPay App to Send Money to our 12-digit Rocket number.',
      'Paste your Rocket Transaction ID (TrxID) and sender number, then track real-time delivery on the Track Order page.',
    ],
  },
  bank: {
    title: 'How to Top Up via Bank Card or Direct Bank Transfer',
    color: 'text-sky-400',
    steps: [
      'Verify your Player UID and select any top-up package or Gift Card.',
      'Choose "Bank / Card" in Step 3.',
      'Option A — Automated Card / Net Banking: Pay instantly with any Visa, Mastercard, AMEX, Citytouch, BRAC Astha, or Internet Banking via SSLCommerz 3D Secure.',
      'Option B — Direct Bank Account Transfer (NPSB / BEFTN): Transfer the exact BDT amount to our official City Bank, DBBL, or BRAC Bank account, enter your Transfer Reference number, and optionally upload your bank receipt screenshot (JPG/PNG/PDF).',
    ],
  },
  wallet: {
    title: 'How to Use 1-Click Onion Wallet',
    color: 'text-onion-400',
    steps: [
      'Sign in to your Onion Top Up account and open User Dashboard → Onion Wallet.',
      'Add funds once using bKash, Nagad, Rocket, or Bank.',
      'On any game top-up page, select "Onion Wallet" in Step 3 and click "Pay & Top Up Instantly" — zero OTP delay, zero typing, instant atomic deduction & 5-second automated delivery!',
      'Bonus Protection: If an external game server ever experiences downtime, failed orders are automatically refunded straight back to your Onion Wallet.',
    ],
  },
};

type GuideKey = keyof typeof GUIDES;

export default function HowToBuyPage() {
  const [selected, setSelected] = useState<GuideKey>('bkash');
  const active = GUIDES[selected];

  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <div className="text-center max-w-2xl mx-auto">
        <span className="badge-amber">Step-by-Step Payment Guide</span>
        <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900 dark:text-white sm:text-4xl">
          How to Buy on Onion Top Up
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-gray-400">
          Complete walkthroughs for bKash, Nagad, Rocket, Bank Transfer/Card, and 1-Click Onion Wallet.
        </p>
      </div>

      {/* Method Tabs */}
      <div className="mt-8 flex flex-wrap justify-center gap-2">
        {[
          { id: 'bkash' as const, label: 'bKash', icon: Smartphone },
          { id: 'nagad' as const, label: 'Nagad', icon: Smartphone },
          { id: 'rocket' as const, label: 'Rocket', icon: CreditCard },
          { id: 'bank' as const, label: 'Bank / Card', icon: Building2 },
          { id: 'wallet' as const, label: 'Onion Wallet', icon: Wallet },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSelected(tab.id)}
            className={cn(
              'inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition',
              selected === tab.id
                ? 'bg-orange-gradient text-white shadow-orange-glow'
                : 'glass-card text-slate-600 dark:text-gray-300 hover:border-onion-500/40'
            )}
          >
            <tab.icon className="h-4 w-4" />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Active Guide Panel */}
      <div className="glass-card mt-8 p-6 sm:p-8 border-onion-500/30">
        <h2 className={`font-display text-xl font-extrabold ${active.color}`}>
          {active.title}
        </h2>

        <div className="mt-6 space-y-4">
          {active.steps.map((s, idx) => (
            <div
              key={idx}
              className="flex items-start gap-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0D12] p-4"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-orange-gradient font-display text-sm font-extrabold text-white">
                {idx + 1}
              </span>
              <p className="pt-1 text-sm leading-relaxed text-slate-700 dark:text-gray-200">
                {s}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 dark:border-white/10 pt-6">
          <div className="flex items-center gap-2 text-xs text-emerald-400 font-semibold">
            <CheckCircle2 className="h-4 w-4" />
            <span>Duplicate TrxID Protection &amp; Instant Live Tracking Enabled</span>
          </div>
          <Link href="/games" className="btn-orange py-2.5 px-6 text-xs">
            <Zap className="h-3.5 w-3.5 fill-white" />
            <span>Start Your Top-Up Now</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
