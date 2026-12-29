import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Clock,
  Headphones,
  Mail,
  MessageCircle,
  SearchCheck,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { SUPER_ADMIN_EMAIL } from '@/lib/utils';

export const metadata: Metadata = {
  title: '24/7 Gamer Support & Contact',
  description: `Contact Onion Top Up official 24/7 customer support at ${SUPER_ADMIN_EMAIL}, WhatsApp, Telegram, or via live Support Tickets.`,
};

export default function SupportPage() {
  const whatsappNum = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || '8801700000000';
  const telegramUrl = process.env.NEXT_PUBLIC_SUPPORT_TELEGRAM || 'https://t.me/oniontopup';

  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <div className="text-center max-w-2xl mx-auto">
        <span className="badge-amber">
          <Headphones className="h-3.5 w-3.5" />
          <span>24/7 Live Support Desk</span>
        </span>
        <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900 dark:text-white sm:text-4xl">
          How Can We Help You Today?
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-gray-400">
          Our automated fulfillment engine operates 24/7/365, backed by dedicated human gaming specialists.
        </p>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {/* Official Email */}
        <div className="glass-card glass-card-hover p-6 space-y-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-onion-500/15 text-onion-500">
            <Mail className="h-6 w-6" />
          </div>
          <h2 className="font-display text-lg font-bold">Official Admin &amp; Support Email</h2>
          <p className="text-xs text-slate-600 dark:text-gray-400">
            For order receipts, bank transfer inquiries, business partnerships, or account assistance:
          </p>
          <a
            href={`mailto:${SUPER_ADMIN_EMAIL}`}
            className="block break-all font-mono text-xs font-bold text-onion-500 hover:underline"
          >
            {SUPER_ADMIN_EMAIL}
          </a>
        </div>

        {/* WhatsApp Helpdesk */}
        <div className="glass-card glass-card-hover p-6 space-y-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
            <MessageCircle className="h-6 w-6" />
          </div>
          <h2 className="font-display text-lg font-bold">WhatsApp Instant Chat</h2>
          <p className="text-xs text-slate-600 dark:text-gray-400">
            Share your Order Number (<code>OTU-...</code>) or TrxID for rapid real-time assistance.
          </p>
          <a
            href={`https://wa.me/${whatsappNum}?text=Hello%20Onion%20Top%20Up%20Support!`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400 hover:underline"
          >
            <span>Chat on WhatsApp →</span>
          </a>
        </div>

        {/* Telegram Desk */}
        <div className="glass-card glass-card-hover p-6 space-y-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-400">
            <Send className="h-6 w-6" />
          </div>
          <h2 className="font-display text-lg font-bold">Telegram Support</h2>
          <p className="text-xs text-slate-600 dark:text-gray-400">
            Connect with our 24/7 Telegram support agents and flash-sale announcement channel.
          </p>
          <a
            href={telegramUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-400 hover:underline"
          >
            <span>Open Telegram Channel →</span>
          </a>
        </div>
      </div>

      {/* Self-Service & Ticket Banner */}
      <div className="glass-card mt-8 grid items-center gap-6 border-onion-500/30 p-6 sm:p-8 md:grid-cols-12">
        <div className="md:col-span-8 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-onion-400">
            <Clock className="h-4 w-4" />
            <span>Average Ticket Resolution: Under 5 Minutes</span>
          </div>
          <h3 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
            Open an Order-Linked Support Ticket
          </h3>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-gray-400">
            Signed-in gamers can open tracked tickets directly inside the User Dashboard and receive real-time replies from our operations desk.
          </p>
        </div>

        <div className="md:col-span-4 flex flex-wrap gap-3 md:justify-end">
          <Link href="/dashboard?tab=tickets" className="btn-orange py-3 px-5 text-xs">
            <ShieldCheck className="h-4 w-4" />
            <span>Open Ticket Desk</span>
          </Link>
          <Link href="/track-order" className="btn-secondary py-3 px-4 text-xs">
            <SearchCheck className="h-4 w-4 text-onion-500" />
            <span>Track Order</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
