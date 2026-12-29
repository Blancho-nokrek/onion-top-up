'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Clock, Copy, Flame, Sparkles, Tag, Zap } from 'lucide-react';
import type { Coupon } from '@/types';
import { useApp } from '@/context/AppProviders';
import { formatPrice } from '@/lib/utils';

function CountdownBadge({ expiresAt }: { expiresAt: string }) {
  const [remaining, setRemaining] = useState('');

  useEffect(() => {
    const update = () => {
      const diff = new Date(expiresAt).getTime() - Date.now();
      if (!Number.isFinite(diff) || diff <= 0) {
        setRemaining('Ended');
        return;
      }
      const d = Math.floor(diff / (1000 * 60 * 60 * 24));
      const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const m = Math.floor((diff / (1000 * 60)) % 60);
      const s = Math.floor((diff / 1000) % 60);
      setRemaining(`${d}d ${h}h ${m}m ${s}s`);
    };
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, [expiresAt]);

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-black/40 px-2.5 py-1 font-mono text-[11px] font-bold text-amber-300">
      <Clock className="h-3 w-3 text-onion-400" />
      <span>{remaining || 'Active'}</span>
    </span>
  );
}

export function PromotionsClient({ coupons }: { coupons: Coupon[] }) {
  const { showToast } = useApp();

  return (
    <div className="mx-auto max-w-7xl px-4 py-12">
      <div className="text-center max-w-2xl mx-auto">
        <span className="badge-amber">
          <Flame className="h-3.5 w-3.5" />
          <span>Live Gamer Deals &amp; Flash Sales</span>
        </span>
        <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900 dark:text-white sm:text-4xl">
          Promotions &amp; Instant Discount Vouchers
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-gray-400">
          Copy any active promo code below and apply it in Step 4 of checkout for instant BDT &amp; USD savings.
        </p>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {coupons.map((c) => {
          const usedPct =
            c.usageLimit > 0
              ? Math.min(100, Math.round((c.usedCount / c.usageLimit) * 100))
              : 15;
          return (
            <div
              key={c.code}
              className="glass-card glass-card-hover flex flex-col justify-between overflow-hidden border-onion-500/35 p-6"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-onion-500/20 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-onion-400">
                    <Sparkles className="h-3 w-3" />
                    {c.badgeText || (c.isFlashSale ? 'FLASH SALE' : 'PROMO')}
                  </span>
                  <CountdownBadge expiresAt={c.expiresAt} />
                </div>

                <h2 className="mt-4 font-display text-xl font-extrabold text-slate-900 dark:text-white">
                  {c.title}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-gray-400">
                  {c.description}
                </p>

                <div className="mt-4 flex flex-wrap gap-2 text-[11px] text-gray-400">
                  <span className="rounded-lg border border-white/10 bg-[#0B0D12] px-2.5 py-1">
                    Min Order: <strong>{formatPrice(c.minOrderBdt, 'BDT')}</strong>
                  </span>
                  {c.maxDiscountBdt && (
                    <span className="rounded-lg border border-white/10 bg-[#0B0D12] px-2.5 py-1">
                      Max Save: <strong>{formatPrice(c.maxDiscountBdt, 'BDT')}</strong>
                    </span>
                  )}
                </div>

                {/* Usage Progress Bar */}
                <div className="mt-4">
                  <div className="flex justify-between text-[11px] text-gray-400">
                    <span>Claimed</span>
                    <span>
                      {c.usedCount} / {c.usageLimit}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full bg-orange-gradient"
                      style={{ width: `${usedPct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between gap-2 border-t border-slate-200 dark:border-white/10 pt-4">
                <div className="flex items-center gap-1.5 rounded-xl border border-dashed border-onion-500/50 bg-onion-500/10 px-3 py-2 font-mono text-sm font-extrabold text-onion-400">
                  <Tag className="h-3.5 w-3.5" />
                  <span>{c.code}</span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(c.code).catch(() => null);
                    showToast(`Code ${c.code} copied! Apply it on any game page.`, 'success');
                  }}
                  className="btn-orange py-2 px-4 text-xs"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Code</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-12 text-center">
        <Link href="/games" className="btn-orange px-7 py-3.5 text-sm">
          <Zap className="h-4 w-4 fill-white" />
          <span>Browse All Games &amp; Redeem Now</span>
        </Link>
      </div>
    </div>
  );
}
