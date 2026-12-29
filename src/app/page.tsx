import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  RefreshCcw,
  Shield,
  Wallet,
  Zap,
} from 'lucide-react';
import { HeroSection } from '@/components/home/HeroSection';
import { GameCatalogSection } from '@/components/games/GameCatalogSection';
import {
  getActiveCouponsServer,
  getActiveGamesServer,
} from '@/lib/services/catalog';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [games, coupons] = await Promise.all([
    getActiveGamesServer(),
    getActiveCouponsServer(),
  ]);

  const flashCoupon = coupons.find((c) => c.isFlashSale) || coupons[0];

  return (
    <div>
      {/* 1. Hero Section */}
      <HeroSection flashCoupon={flashCoupon} />

      {/* 2. Popular Games & Filterable Category Grid */}
      <GameCatalogSection games={games} />

      {/* 3. How Automated 4-Step Delivery Works */}
      <section className="border-y border-slate-200 dark:border-white/5 bg-slate-100/60 dark:bg-surface-900/50 py-14">
        <div className="mx-auto max-w-7xl px-4">
          <div className="text-center max-w-2xl mx-auto">
            <span className="badge-amber">Zero Manual Hassle</span>
            <h2 className="mt-2 font-display text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">
              Top Up Any Game in 4 Simple Steps
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-gray-400">
              Engineered for Bangladeshi &amp; international gamers with instant UID verification and automated fulfillment.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: '01',
                title: 'Verify Player UID',
                desc: 'Enter your in-game UID / Zone ID and click Verify to confirm your exact gamer tag before paying.',
              },
              {
                step: '02',
                title: 'Pick Your Package',
                desc: 'Choose Diamonds, UC, VP, CP, Memberships, or Gift Cards with transparent BDT & USD pricing.',
              },
              {
                step: '03',
                title: 'Pay Locally or via Wallet',
                desc: 'Checkout via Onion Wallet (1-click), bKash, Nagad, Rocket, or Bank Card / Direct Transfer.',
              },
              {
                step: '04',
                title: 'Instant Auto Delivery',
                desc: 'Our server webhook triggers instant top-up fulfillment and live Firestore order tracking.',
              },
            ].map((item) => (
              <div key={item.step} className="glass-card relative p-6">
                <span className="font-display text-3xl font-extrabold text-onion-500/25">
                  {item.step}
                </span>
                <h3 className="mt-2 font-display text-base font-bold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-gray-400">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Core Value Propositions & Onion Wallet Banner */}
      <section className="mx-auto max-w-7xl px-4 py-14">
        <div className="glass-card relative overflow-hidden rounded-3xl border-onion-500/30 p-8 sm:p-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-onion-500/20 blur-3xl"
          />

          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-4">
              <span className="badge-amber">
                <Wallet className="h-3.5 w-3.5" />
                <span>Onion Wallet &amp; Auto-Refund Protection</span>
              </span>
              <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">
                Top Up in One Click with Onion Wallet
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-gray-300">
                Add funds once via <strong className="text-onion-400">bKash, Nagad, Rocket, or Bank</strong> and enjoy zero-wait 1-click checkout on every future top-up. Protected by atomic ledger transactions and automatic wallet refunds if a game server ever rejects delivery.
              </p>

              <div className="grid gap-3 pt-2 sm:grid-cols-3 text-xs">
                <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-gray-200">
                  <Zap className="h-4 w-4 text-onion-500" />
                  <span>0-Second Checkout</span>
                </div>
                <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-gray-200">
                  <RefreshCcw className="h-4 w-4 text-emerald-400" />
                  <span>Auto Wallet Refund</span>
                </div>
                <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-gray-200">
                  <Shield className="h-4 w-4 text-amber-400" />
                  <span>Atomic Balance Safety</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-wrap gap-3 lg:justify-end">
              <Link href="/dashboard?tab=wallet" className="btn-orange px-6 py-3.5 text-sm">
                <Wallet className="h-4 w-4" />
                <span>Open Onion Wallet</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/how-to-buy" className="btn-secondary px-5 py-3.5 text-sm">
                <BadgeCheck className="h-4 w-4 text-onion-500" />
                <span>Payment Guide</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
