'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { Headphones, Mail, MessageCircle, Send, X } from 'lucide-react';
import { SUPER_ADMIN_EMAIL } from '@/lib/utils';

export function FloatingSupportButton() {
  const [open, setOpen] = useState(false);
  const whatsappNum = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || '8801700000000';
  const telegramUrl = process.env.NEXT_PUBLIC_SUPPORT_TELEGRAM || 'https://t.me/oniontopup';

  return (
    <div className="fixed bottom-20 right-4 z-40 md:bottom-6 md:right-6">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.95 }}
            className="mb-3 w-72 overflow-hidden rounded-2xl border border-onion-500/40 bg-white dark:bg-surface-900 shadow-2xl"
          >
            <div className="bg-orange-gradient px-4 py-3 text-white">
              <p className="font-display text-sm font-bold">24/7 Gamer Support Desk</p>
              <p className="text-[11px] text-orange-100">
                Typical response time: under 3 minutes
              </p>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-white/5 p-2 text-xs">
              <a
                href={`https://wa.me/${whatsappNum}?text=Hello%20Onion%20Top%20Up%20Support!`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 rounded-xl p-2.5 hover:bg-emerald-500/10 transition"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                  <MessageCircle className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">WhatsApp Live Chat</p>
                  <p className="text-[11px] text-gray-400">Instant payment &amp; UID help</p>
                </div>
              </a>

              <a
                href={telegramUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 rounded-xl p-2.5 hover:bg-sky-500/10 transition"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400">
                  <Send className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">Telegram Helpdesk</p>
                  <p className="text-[11px] text-gray-400">@oniontopup official channel</p>
                </div>
              </a>

              <a
                href={`mailto:${SUPER_ADMIN_EMAIL}`}
                className="flex items-center gap-3 rounded-xl p-2.5 hover:bg-onion-500/10 transition"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-onion-500/15 text-onion-400">
                  <Mail className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 dark:text-white">Official Email</p>
                  <p className="truncate text-[11px] text-gray-400">{SUPER_ADMIN_EMAIL}</p>
                </div>
              </a>

              <Link
                href="/support"
                onClick={() => setOpen(false)}
                className="mt-1 block rounded-xl bg-onion-500/15 py-2 text-center font-bold text-onion-500 dark:text-onion-300 hover:bg-onion-500/25 transition"
              >
                Open Support Ticket →
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Open customer support options"
        className="flex h-12 w-12 items-center justify-center rounded-full bg-orange-gradient text-white shadow-orange-glow-lg transition-transform hover:scale-105 active:scale-95"
      >
        {open ? <X className="h-5 w-5" /> : <Headphones className="h-5 w-5" />}
      </button>
    </div>
  );
}
