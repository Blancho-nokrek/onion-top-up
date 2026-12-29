'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CreditCard,
  ShieldCheck,
  Star,
  Zap,
} from 'lucide-react';
import type { Coupon } from '@/types';

export function HeroSection({ flashCoupon: _flashCoupon }: { flashCoupon?: Coupon }) {
  return (
    <section className="relative overflow-hidden border-b border-slate-200 dark:border-white/[0.06] bg-white dark:bg-[#0B0D12] py-10 lg:py-14">
      {/* Subtle Ambient Orange Glow matching reference */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[12%] top-1/2 h-80 w-80 -translate-y-1/2 rounded-full bg-onion-500/20 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-[5%] top-0 h-64 w-64 rounded-full bg-onion-500/10 blur-[110px]"
      />

      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 lg:grid-cols-12">
        {/* Left Hero Copy — Exact Bold High-Contrast Gaming Layout */}
        <div className="lg:col-span-6 space-y-5">
          <h1 className="font-display text-4xl font-extrabold uppercase tracking-tight text-slate-900 dark:text-white sm:text-5xl lg:text-[52px] leading-[1.06]">
            INSTANT AUTOMATED
            <span className="mt-1 block bg-gradient-to-r from-[#FF6B00] via-[#FF8C00] to-[#FFA94D] bg-clip-text text-transparent">
              GAMING TOP-UP
            </span>
          </h1>

          <p className="max-w-lg text-sm leading-relaxed text-slate-600 dark:text-gray-400 sm:text-base">
            Get Diamonds, UC, VP, CP &amp; Game Credits delivered instantly to your game ID. 24/7 fully automated system with bKash, Nagad, Rocket &amp; Bank.
          </p>

          {/* Primary Orange CTA + Dark Bordered Track CTA */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href="#games-catalog"
              className="btn-orange rounded-xl px-6 py-3 text-sm font-bold"
            >
              <span>Top Up Now</span>
              <ArrowRight className="h-4 w-4" />
            </a>

            <Link
              href="/track-order"
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#141822] px-6 py-3 text-sm font-semibold text-slate-900 dark:text-gray-200 transition hover:border-onion-500/60 hover:text-onion-500 dark:hover:text-white"
            >
              Track My Order
            </Link>
          </div>

          {/* 4 Sleek Micro Trust Pills (Single Row) */}
          <div className="flex flex-wrap items-center gap-2 pt-3">
            {[
              { icon: Zap, text: '10s Automated Delivery', iconClass: 'text-onion-400 fill-onion-400' },
              { icon: ShieldCheck, text: 'Official & Safe', iconClass: 'text-onion-400' },
              { icon: CreditCard, text: 'bKash, Nagad, Rocket & Bank', iconClass: 'text-onion-400' },
              { icon: Star, text: '4.9/5 Rating (200k+ Users)', iconClass: 'text-amber-400 fill-amber-400' },
            ].map((item) => (
              <div
                key={item.text}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#121620] px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-gray-300"
              >
                <item.icon className={`h-3.5 w-3.5 shrink-0 ${item.iconClass}`} />
                <span>{item.text}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right Hero Esports Artwork — Glowing Orange Cyber HUD */}
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.35 }}
          className="lg:col-span-6 flex justify-center lg:justify-end"
        >
          <div className="relative w-full max-w-[540px]">
            <div
              aria-hidden="true"
              className="absolute -inset-2 rounded-3xl bg-gradient-to-tr from-onion-500/30 via-amber-500/15 to-onion-500/20 blur-xl"
            />
            <div className="relative overflow-hidden rounded-2xl border border-onion-500/40 bg-[#0B0D12] shadow-[0_0_40px_-8px_rgba(255,107,0,0.45)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/hero-gaming.jpg"
                alt="Onion Top Up Automated Gaming Squad with Diamonds, UC Coins and Top-Up Cards"
                className="h-auto w-full object-cover"
              />
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
