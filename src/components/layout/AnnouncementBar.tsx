'use client';

import React from 'react';
import { Zap } from 'lucide-react';

export function AnnouncementBar() {
  return (
    <div className="relative z-50 border-b border-onion-500/25 bg-gradient-to-r from-[#1A100A] via-[#2D1A0E] to-[#1A100A] px-4 py-2 text-xs text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 text-center font-medium">
        <Zap className="h-3.5 w-3.5 shrink-0 fill-onion-400 text-onion-400" />
        <span className="text-[11px] sm:text-xs text-orange-100/95 tracking-wide">
          Instant 10-Second Automated Delivery • 24/7 Live Processing • bKash, Nagad, Rocket &amp; Bank Supported
        </span>
      </div>
    </div>
  );
}
