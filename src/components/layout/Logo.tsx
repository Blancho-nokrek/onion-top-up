import React from 'react';
import Link from 'next/link';

export function OnionLogo({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      className="group inline-flex items-center gap-2.5 focus:outline-none"
      aria-label="Onion Top Up Home"
    >
      {/* Official Uploaded Neon Orange Onion Logo */}
      <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-onion-500/50 bg-[#0B0D12] shadow-orange-glow transition-transform duration-200 group-hover:scale-105">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/onion-logo.jpg"
          alt="Onion Top Up Logo"
          className="h-full w-full object-cover scale-125"
        />
      </div>

      {!compact && (
        <div className="flex flex-col">
          <span className="font-display text-base font-extrabold tracking-tight text-slate-900 dark:text-white leading-none">
            ONION TOP UP
          </span>
          <span className="mt-1 inline-flex w-fit items-center rounded-full border border-onion-500/40 bg-onion-500/20 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-widest text-onion-500 dark:text-onion-300 leading-none">
            AUTOMATED 24/7
          </span>
        </div>
      )}
    </Link>
  );
}
