import React from 'react';
import Link from 'next/link';
import { Gamepad2, Home, SearchCheck } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center justify-center px-4 py-24 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-orange-gradient font-display text-3xl font-extrabold text-white shadow-orange-glow-lg">
        404
      </div>
      <h1 className="mt-6 font-display text-3xl font-extrabold text-slate-900 dark:text-white">
        Respawn Point Not Found
      </h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-gray-400">
        The page or game link you followed doesn&apos;t exist or may have moved to a new arena.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn-orange py-3 px-5 text-xs">
          <Home className="h-4 w-4" />
          <span>Back to Home</span>
        </Link>
        <Link href="/games" className="btn-secondary py-3 px-5 text-xs">
          <Gamepad2 className="h-4 w-4 text-onion-500" />
          <span>Browse All Games</span>
        </Link>
        <Link href="/track-order" className="btn-secondary py-3 px-5 text-xs">
          <SearchCheck className="h-4 w-4 text-onion-500" />
          <span>Track Order</span>
        </Link>
      </div>
    </div>
  );
}
