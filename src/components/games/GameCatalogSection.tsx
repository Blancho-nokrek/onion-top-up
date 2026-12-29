'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import type { Game } from '@/types';
import { GameCard } from '@/components/games/GameCard';
import { cn } from '@/lib/utils';

type TabFilter = 'all' | 'mobile' | 'pc' | 'gift_cards';

const CATEGORY_TABS: { id: TabFilter; label: string }[] = [
  { id: 'all', label: 'All Games' },
  { id: 'mobile', label: 'Mobile Games' },
  { id: 'pc', label: 'PC Games' },
  { id: 'gift_cards', label: 'Gift Cards' },
];

export function GameCatalogSection({
  games,
  heading = 'POPULAR GAMES TO TOP UP',
  subheading = 'Select your game and enter Player ID for instant 10-second delivery',
  showSearchBar = false,
}: {
  games: Game[];
  heading?: string;
  subheading?: string;
  showSearchBar?: boolean;
}) {
  const [activeTab, setActiveTab] = useState<TabFilter>('all');
  const [search, setSearch] = useState('');

  const filteredGames = useMemo(() => {
    const q = search.trim().toLowerCase();
    return games.filter((g) => {
      const matchesTab = activeTab === 'all' || g.category === activeTab;
      const matchesSearch =
        !q ||
        g.title.toLowerCase().includes(q) ||
        g.publisher.toLowerCase().includes(q) ||
        g.currencyName.toLowerCase().includes(q) ||
        g.subtitle.toLowerCase().includes(q);
      return matchesTab && matchesSearch;
    });
  }, [games, activeTab, search]);

  return (
    <section id="games-catalog" className="mx-auto max-w-7xl px-4 py-10 lg:py-12">
      {/* Header Row matching Reference Mockup */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-xl font-extrabold uppercase tracking-tight text-slate-900 dark:text-white sm:text-2xl">
              {heading}
            </h2>
            <span className="rounded-full border border-onion-500/40 bg-onion-500/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-onion-500 dark:text-onion-300">
              TRENDING
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-gray-400 sm:text-sm">
            {subheading}
          </p>
        </div>

        {/* Pill Category Tabs + View All Button */}
        <div
          role="tablist"
          aria-label="Game categories"
          className="flex flex-wrap items-center gap-2"
        >
          {CATEGORY_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all',
                  isActive
                    ? 'border border-onion-500 bg-onion-500/20 text-onion-600 dark:text-onion-300 shadow-[0_0_16px_-4px_rgba(255,107,0,0.5)]'
                    : 'border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131720] text-slate-600 dark:text-gray-400 hover:border-onion-500/40 hover:text-slate-900 dark:hover:text-white'
                )}
              >
                {tab.label}
              </button>
            );
          })}

          <Link
            href="/games"
            className="rounded-full border border-slate-200 dark:border-white/15 bg-slate-100 dark:bg-[#1A202C] px-3.5 py-1.5 text-xs font-bold text-slate-800 dark:text-white hover:border-onion-500/50 hover:text-onion-400 transition"
          >
            View All ({games.length})
          </Link>
        </div>
      </div>

      {/* Optional Dedicated Search Bar on /games Catalog Page */}
      {showSearchBar && (
        <div className="relative mt-5 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by game, Diamonds, UC, VP, Gift Card..."
            aria-label="Filter games catalog"
            className="input-gaming pl-10 py-2.5 text-xs"
          />
        </div>
      )}

      {/* 4-Column Compact Gaming Card Grid */}
      {filteredGames.length > 0 ? (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {filteredGames.map((game, idx) => (
            <GameCard key={game.id} game={game} index={idx} />
          ))}
        </div>
      ) : (
        <div className="glass-card mt-8 p-12 text-center">
          <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
            No games matched your filter
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setActiveTab('all');
            }}
            className="btn-orange mt-4 py-2 px-4 text-xs"
          >
            Show All Games
          </button>
        </div>
      )}
    </section>
  );
}
