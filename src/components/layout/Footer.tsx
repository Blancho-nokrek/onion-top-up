import React from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  Globe,
  Mail,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { OnionLogo } from '@/components/layout/Logo';
import { SUPER_ADMIN_EMAIL } from '@/lib/utils';

const PAYMENT_BADGES = [
  { name: 'bKash', color: 'from-[#E2136E] to-[#B80D57]', tag: 'Auto / TrxID' },
  { name: 'Nagad', color: 'from-[#F7941D] to-[#ED1C24]', tag: 'Auto / TrxID' },
  { name: 'Rocket', color: 'from-[#8C3494] to-[#6B2372]', tag: 'Auto / TrxID' },
  { name: 'Bank / Card', color: 'from-[#2563EB] to-[#1D4ED8]', tag: 'Visa / NPSB' },
  { name: 'Onion Wallet', color: 'from-[#FF6B00] to-[#FF8C00]', tag: '1-Click Instant' },
];

export function Footer() {
  return (
    <footer className="border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#080A0E] pt-14 pb-24 md:pb-12">
      <div className="mx-auto max-w-7xl px-4">
        {/* Top Trust Strip */}
        <div className="mb-12 grid grid-cols-2 gap-4 md:grid-cols-4">
          {[
            {
              icon: Zap,
              title: '5–30 Sec Auto Delivery',
              desc: 'Direct UID & instant PIN fulfillment 24/7',
            },
            {
              icon: ShieldCheck,
              title: '100% Official & Safe',
              desc: 'Zero ban risk — official publisher channels',
            },
            {
              icon: Clock,
              title: '24/7 Live Processing',
              desc: 'Automated webhooks & instant wallet refund guard',
            },
            {
              icon: Globe,
              title: 'BDT & USD Pricing',
              desc: 'Transparent local Bangladesh & global rates',
            },
          ].map((item) => (
            <div
              key={item.title}
              className="glass-card flex items-start gap-3 p-4"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-onion-500/15 text-onion-500">
                <item.icon className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
                  {item.title}
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-gray-400">
                  {item.desc}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Main Footer Columns */}
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Column 1: Brand */}
          <div className="space-y-4">
            <OnionLogo />
            <p className="text-xs leading-relaxed text-slate-600 dark:text-gray-400">
              Onion Top Up is Bangladesh&apos;s premier 24/7 automated digital gaming top-up platform. Recharge Diamonds, UC, VP, CP, Genesis Crystals, and Gift Cards in seconds via bKash, Nagad, Rocket, and Bank.
            </p>
            <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-gray-300">
              <Mail className="h-4 w-4 text-onion-500" />
              <a
                href={`mailto:${SUPER_ADMIN_EMAIL}`}
                className="font-medium hover:text-onion-500 transition"
              >
                {SUPER_ADMIN_EMAIL}
              </a>
            </div>
          </div>

          {/* Column 2: Popular Top-Ups */}
          <div>
            <h4 className="font-display text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              Popular Top-Ups
            </h4>
            <ul className="mt-4 space-y-2.5 text-xs text-slate-600 dark:text-gray-400">
              <li>
                <Link href="/topup/free-fire" className="hover:text-onion-500 transition">
                  Free Fire Diamonds (BD / Global)
                </Link>
              </li>
              <li>
                <Link href="/topup/pubg-mobile" className="hover:text-onion-500 transition">
                  PUBG Mobile UC Global
                </Link>
              </li>
              <li>
                <Link href="/topup/mobile-legends" className="hover:text-onion-500 transition">
                  Mobile Legends: Bang Bang Diamonds
                </Link>
              </li>
              <li>
                <Link href="/topup/valorant" className="hover:text-onion-500 transition">
                  VALORANT Points (VP)
                </Link>
              </li>
              <li>
                <Link href="/topup/genshin-impact" className="hover:text-onion-500 transition">
                  Genshin Impact Welkin &amp; Crystals
                </Link>
              </li>
              <li>
                <Link href="/topup/steam-wallet" className="hover:text-onion-500 transition">
                  Steam Wallet USD Gift Cards
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Platform & Help */}
          <div>
            <h4 className="font-display text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              Quick Links &amp; Legal
            </h4>
            <ul className="mt-4 space-y-2.5 text-xs text-slate-600 dark:text-gray-400">
              <li>
                <Link href="/track-order" className="hover:text-onion-500 transition">
                  Live Order Tracker
                </Link>
              </li>
              <li>
                <Link href="/how-to-buy" className="hover:text-onion-500 transition">
                  How to Buy (bKash / Nagad / Rocket / Bank)
                </Link>
              </li>
              <li>
                <Link href="/promotions" className="hover:text-onion-500 transition">
                  Flash Sales &amp; Promo Codes
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-onion-500 transition">
                  Frequently Asked Questions
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-onion-500 transition">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-onion-500 transition">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/refund-policy" className="hover:text-onion-500 transition">
                  Automated Refund Policy
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Supported Payment Channels */}
          <div>
            <h4 className="font-display text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              Supported Payments
            </h4>
            <p className="mt-3 text-xs text-slate-600 dark:text-gray-400">
              Instant automated gateway verification &amp; direct merchant TrxID / bank transfer support:
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {PAYMENT_BADGES.map((b) => (
                <div
                  key={b.name}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-surface-900 px-3 py-1.5"
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full bg-gradient-to-r ${b.color}`}
                  />
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    {b.name}
                  </span>
                  <span className="text-[10px] text-gray-400">{b.tag}</span>
                </div>
              ))}
            </div>

            <div className="mt-5 flex items-center gap-3 text-xs text-gray-400">
              <a
                href="https://facebook.com"
                target="_blank"
                rel="noreferrer"
                className="rounded-lg border border-slate-200 dark:border-white/10 px-2.5 py-1.5 hover:border-onion-500 hover:text-onion-400 transition"
              >
                Facebook
              </a>
              <a
                href="https://discord.com"
                target="_blank"
                rel="noreferrer"
                className="rounded-lg border border-slate-200 dark:border-white/10 px-2.5 py-1.5 hover:border-onion-500 hover:text-onion-400 transition"
              >
                Discord
              </a>
              <a
                href={process.env.NEXT_PUBLIC_SUPPORT_TELEGRAM || 'https://t.me/oniontopup'}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg border border-slate-200 dark:border-white/10 px-2.5 py-1.5 hover:border-onion-500 hover:text-onion-400 transition"
              >
                Telegram
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Copyright */}
        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-slate-200 dark:border-white/10 pt-6 text-xs text-slate-500 dark:text-gray-500 sm:flex-row">
          <p>
            &copy; {new Date().getFullYear()} <strong className="text-slate-800 dark:text-gray-300">Onion Top Up</strong>. All rights reserved. Official Support:{' '}
            <a href={`mailto:${SUPER_ADMIN_EMAIL}`} className="text-onion-500 hover:underline">
              {SUPER_ADMIN_EMAIL}
            </a>
          </p>
          <div className="inline-flex items-center gap-1.5 text-emerald-500 font-medium">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Automated Fulfillment Engine Online</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
