'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Gamepad2,
  LayoutDashboard,
  Menu,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { OnionLogo } from '@/components/layout/Logo';
import { useApp } from '@/context/AppProviders';
import { DEFAULT_GAMES } from '@/lib/seed-data';
import { cn } from '@/lib/utils';

const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/games', label: 'All Games' },
  { href: '/promotions', label: 'Promotions' },
  { href: '/track-order', label: 'Track Order' },
  { href: '/how-to-buy', label: 'How to Buy' },
  { href: '/support', label: 'Support' },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    theme,
    toggleTheme,
    currency,
    setCurrency,
    formatAmount,
    profile,
    isAdmin,
  } = useApp();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return DEFAULT_GAMES.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        g.currencyName.toLowerCase().includes(q) ||
        g.publisher.toLowerCase().includes(q)
    ).slice(0, 5);
  }, [searchQuery]);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-white/[0.08] bg-white/95 dark:bg-[#0D1017]/95 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
        {/* Brand Logo */}
        <OnionLogo />

        {/* Desktop Nav Links */}
        <nav aria-label="Main navigation" className="hidden xl:flex items-center gap-1">
          {NAV_LINKS.map((item) => {
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all',
                  active
                    ? 'border border-onion-500/35 bg-onion-500/20 text-onion-600 dark:text-onion-300'
                    : 'text-slate-600 dark:text-gray-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-onion-500 dark:hover:text-white'
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Live Game Search Bar */}
        <div ref={searchRef} className="relative hidden md:block w-52 lg:w-60">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchResults[0]) {
                  router.push(`/topup/${searchResults[0].slug}`);
                  setSearchFocused(false);
                  setSearchQuery('');
                }
              }}
              placeholder="Search games, cards, vouchers..."
              aria-label="Search games"
              className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#161B26] py-2 pl-9 pr-3 text-xs text-slate-900 dark:text-white placeholder:text-gray-400 focus:border-onion-500 focus:outline-none"
            />
          </div>

          {searchFocused && searchQuery.trim().length > 0 && (
            <div className="absolute left-0 right-0 top-11 z-50 overflow-hidden rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131720] shadow-2xl">
              {searchResults.length > 0 ? (
                searchResults.map((game) => (
                  <Link
                    key={game.id}
                    href={`/topup/${game.slug}`}
                    onClick={() => {
                      setSearchFocused(false);
                      setSearchQuery('');
                    }}
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs hover:bg-onion-500/10 transition"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-base">{game.iconEmoji}</span>
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {game.title}
                        </p>
                        <p className="text-[11px] text-gray-400">{game.currencyName}</p>
                      </div>
                    </div>
                    <span className="font-semibold text-onion-500">
                      {formatAmount(game.startingPriceBdt)}
                    </span>
                  </Link>
                ))
              ) : (
                <div className="px-4 py-3 text-xs text-gray-400">
                  No matching games found.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Controls: Currency, Theme, Wallet Badge, Admin, Auth */}
        <div className="flex items-center gap-2">
          {/* Compact BDT / USD Currency Switcher */}
          <button
            type="button"
            onClick={() => setCurrency(currency === 'BDT' ? 'USD' : 'BDT')}
            aria-label="Switch currency between BDT and USD"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#161B26] px-2.5 py-2 text-[11px] font-bold text-slate-700 dark:text-gray-200 hover:border-onion-500/50 transition"
          >
            <span className={currency === 'BDT' ? 'text-onion-500' : 'text-gray-400'}>
              BDT
            </span>
            <span className="text-gray-500">/</span>
            <span className={currency === 'USD' ? 'text-onion-500' : 'text-gray-400'}>
              USD
            </span>
          </button>

          {/* Light / Dark Mode Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#161B26] text-slate-700 dark:text-gray-300 hover:border-onion-500/50 hover:text-onion-500 transition"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

          {/* Logged-In Wallet Balance Badge */}
          {profile && (
            <Link
              href="/dashboard?tab=wallet"
              title="Onion Wallet Balance"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-onion-500/35 bg-onion-500/15 px-2.5 py-1.5 text-xs font-bold text-onion-600 dark:text-onion-300 hover:bg-onion-500/25 transition"
            >
              <Wallet className="h-3.5 w-3.5 text-onion-500" />
              <span>{formatAmount(profile.walletBalanceBdt || 0)}</span>
            </Link>
          )}

          {/* Super Admin Quick Access */}
          {isAdmin && (
            <Link
              href="/admin"
              className="hidden lg:inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1.5 text-xs font-bold text-amber-600 dark:text-amber-300 hover:bg-amber-500/25 transition"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Admin</span>
            </Link>
          )}

          {/* User Dashboard or Glowing Orange Login/Register CTA */}
          {profile ? (
            <Link
              href="/dashboard"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#161B26] px-3 py-1.5 text-xs font-semibold text-slate-900 dark:text-white hover:border-onion-500/50 transition"
            >
              <User className="h-3.5 w-3.5 text-onion-500" />
              <span className="max-w-[90px] truncate">{profile.displayName}</span>
            </Link>
          ) : (
            <Link
              href="/login"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-orange-gradient px-3.5 py-2 text-xs font-bold text-white shadow-orange-glow hover:brightness-110 transition"
            >
              <Gamepad2 className="h-3.5 w-3.5" />
              <span>Login / Register</span>
            </Link>
          )}

          {/* Mobile Hamburger Button */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle mobile menu"
            aria-expanded={mobileOpen}
            className="inline-flex xl:hidden h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#161B26] text-slate-900 dark:text-white"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="xl:hidden border-t border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0D12] px-4 py-4 space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search games, cards, vouchers..."
              className="input-gaming pl-9 py-2.5 text-xs"
            />
            {searchResults.length > 0 && (
              <div className="mt-2 rounded-xl border border-white/10 bg-surface-900 divide-y divide-white/5">
                {searchResults.map((g) => (
                  <Link
                    key={g.id}
                    href={`/topup/${g.slug}`}
                    className="flex items-center justify-between px-3 py-2 text-xs text-white"
                  >
                    <span>
                      {g.iconEmoji} {g.title}
                    </span>
                    <span className="text-onion-400">{formatAmount(g.startingPriceBdt)}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-surface-900 px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-white hover:border-onion-500/50"
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-white/10">
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 px-3 py-2 text-xs font-semibold"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-onion-400" /> : <Moon className="h-4 w-4" />}
              <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
            </button>

            {profile ? (
              <div className="flex items-center gap-2">
                <Link
                  href="/dashboard?tab=wallet"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-onion-500/15 px-3 py-2 text-xs font-bold text-onion-400"
                >
                  <Wallet className="h-3.5 w-3.5" />
                  <span>{formatAmount(profile.walletBalanceBdt)}</span>
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-surface-800 px-3 py-2 text-xs font-semibold text-white"
                >
                  <LayoutDashboard className="h-3.5 w-3.5 text-onion-400" />
                  <span>Dashboard</span>
                </Link>
                {isAdmin && (
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-1 rounded-xl bg-amber-500/20 px-3 py-2 text-xs font-bold text-amber-300"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Admin</span>
                  </Link>
                )}
              </div>
            ) : (
              <Link href="/login" className="btn-orange py-2 px-4 text-xs">
                <Gamepad2 className="h-3.5 w-3.5" />
                <span>Login / Register</span>
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
