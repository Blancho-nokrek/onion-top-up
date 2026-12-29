'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Crosshair,
  Flame,
  Gamepad2,
  Gift,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react';
import type { Game } from '@/types';
import { useApp } from '@/context/AppProviders';

function CornerIcon({ slug }: { slug: string }) {
  const cls = 'h-4 w-4 text-onion-500/85 shrink-0';
  switch (slug) {
    case 'free-fire':
      return <Flame className={cls} />;
    case 'mobile-legends':
      return <Swords className={cls} />;
    case 'pubg-mobile':
    case 'cod-mobile':
      return <Crosshair className={cls} />;
    case 'valorant':
      return <Zap className={cls} />;
    case 'genshin-impact':
      return <Sparkles className={cls} />;
    case 'clash-of-clans':
      return <Shield className={cls} />;
    case 'fc-mobile':
      return <Trophy className={cls} />;
    case 'steam-wallet':
    case 'google-play':
      return <Gift className={cls} />;
    default:
      return <Gamepad2 className={cls} />;
  }
}

export function GameCard({ game, index = 0 }: { game: Game; index?: number }) {
  const { formatAmount } = useApp();
  const isFastest = game.slug === 'free-fire' || game.slug === 'pubg-mobile';

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay: Math.min(index * 0.03, 0.2) }}
      className="group rounded-2xl border border-slate-200 dark:border-onion-500/30 bg-white dark:bg-[#11151E] p-4 transition-all duration-200 hover:-translate-y-1 hover:border-onion-500 hover:shadow-orange-glow"
    >
      <Link href={`/topup/${game.slug}`} className="flex flex-col justify-between h-full">
        {/* Top Row: Square Game Cover Art + Title/Badge + Corner Emblem */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {/* Square Game Cover Thumbnail */}
            <div
              className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-white/15 shadow-md"
              style={{
                background: `linear-gradient(135deg, ${game.accentFrom} 0%, ${game.accentTo} 100%)`,
              }}
            >
              {game.iconUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={game.iconUrl}
                  alt={game.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-110"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-2xl">
                  {game.iconEmoji}
                </div>
              )}
            </div>

            {/* Game Title + Instant Badge */}
            <div className="min-w-0">
              <h3 className="truncate font-display text-sm font-bold text-slate-900 dark:text-white group-hover:text-onion-500 dark:group-hover:text-onion-300 transition-colors">
                {game.title}
              </h3>
              <span className="mt-1.5 inline-flex items-center gap-1 rounded-md border border-onion-500/35 bg-onion-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-onion-600 dark:text-onion-300">
                <Zap className="h-2.5 w-2.5 fill-current text-onion-400" />
                <span>{isFastest ? 'INSTANT 10s' : 'AUTO DELIVERY'}</span>
              </span>
            </div>
          </div>

          <CornerIcon slug={game.slug} />
        </div>

        {/* Bottom Row: Starting Price + Compact Orange Top Up Now Button */}
        <div className="mt-4 flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-white/[0.06]">
          <div className="flex items-baseline gap-1.5">
            <span className="text-[11px] text-slate-500 dark:text-gray-400">From</span>
            <span className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
              {formatAmount(game.startingPriceBdt)}
            </span>
          </div>

          <span className="inline-flex items-center justify-center rounded-lg bg-orange-gradient px-3.5 py-1.5 text-xs font-bold text-white shadow-orange-glow transition-all group-hover:brightness-110">
            Top Up Now
          </span>
        </div>
      </Link>
    </motion.div>
  );
}
