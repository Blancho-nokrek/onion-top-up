'use client';

import React, { useState } from 'react';
import { ChevronDown, HelpCircle, Search } from 'lucide-react';
import { cn, SUPER_ADMIN_EMAIL } from '@/lib/utils';

const FAQS = [
  {
    q: 'How fast is automated top-up delivery on Onion Top Up?',
    a: 'Orders paid via Onion Wallet or Automated Payment Gateways (bKash, Nagad, Rocket, SSLCommerz Bank Card) are fulfilled automatically within 5 to 30 seconds 24/7. Direct bank transfers and manual TrxID submissions are verified rapidly by our automated queue and 24/7 operations desk.',
  },
  {
    q: 'Do you need my game account password to top up?',
    a: 'Never! Onion Top Up only requires your public in-game Player UID (and Zone/Server ID for games like Mobile Legends or Genshin Impact). We never ask for your login credentials, ensuring 100% account safety.',
  },
  {
    q: 'What happens if fulfillment fails after I have paid?',
    a: 'If a publisher server is temporarily under maintenance or rejects a transfer after retries, our Automated Fulfillment Engine immediately auto-refunds 100% of your BDT payment straight to your Onion Wallet via an atomic Firestore transaction so you can reorder or request a cash reversal.',
  },
  {
    q: 'Why did my manual TrxID say "Duplicate Transaction ID detected"?',
    a: 'Every bKash, Nagad, Rocket, and Bank Transaction ID (TrxID) is indexed uniquely in our anti-fraud ledger. A TrxID can only be redeemed once across orders and wallet deposits. If you believe an error occurred, open a Support Ticket or email ' +
      SUPER_ADMIN_EMAIL +
      '.',
  },
  {
    q: 'Where do I find my Steam Wallet or Google Play Gift Card code?',
    a: 'Digital voucher codes appear immediately on your Live Track Order screen upon delivery, are saved permanently in your User Dashboard → Order History & Downloadable Invoice, and are emailed automatically to your checkout email address.',
  },
  {
    q: 'Can I switch prices between Bangladeshi Taka (BDT) and US Dollars (USD)?',
    a: 'Yes! Use the ৳ BDT / $ USD currency switcher in the top navigation bar at any time to view real-time converted prices across all games and packages.',
  },
];

export default function FaqPage() {
  const [search, setSearch] = useState('');
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const filtered = FAQS.filter(
    (f) =>
      f.q.toLowerCase().includes(search.toLowerCase()) ||
      f.a.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <div className="text-center">
        <span className="badge-amber">
          <HelpCircle className="h-3.5 w-3.5" />
          <span>24/7 Knowledge Base</span>
        </span>
        <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900 dark:text-white">
          Frequently Asked Questions
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-gray-400">
          Everything you need to know about automated UID top-ups, payments, and refunds.
        </p>
      </div>

      <div className="relative mt-8">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search questions (delivery time, bKash, refund, gift card)..."
          className="input-gaming pl-10"
        />
      </div>

      <div className="mt-6 space-y-3">
        {filtered.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={item.q} className="glass-card overflow-hidden">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
              >
                <span className="font-display text-sm font-bold text-slate-900 dark:text-white sm:text-base">
                  {item.q}
                </span>
                <ChevronDown
                  className={cn(
                    'h-4 w-4 shrink-0 text-onion-500 transition-transform',
                    isOpen && 'rotate-180'
                  )}
                />
              </button>
              {isOpen && (
                <div className="border-t border-slate-200 dark:border-white/10 px-5 py-4 text-xs leading-relaxed text-slate-600 dark:text-gray-300 sm:text-sm">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
