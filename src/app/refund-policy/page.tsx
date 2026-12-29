import type { Metadata } from 'next';
import { SUPER_ADMIN_EMAIL } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Refund & Automated Wallet Credit Policy',
  description: 'Onion Top Up automated refund protection and Onion Wallet credit policy.',
};

export default function RefundPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <div className="glass-card p-7 sm:p-10 space-y-6 text-sm leading-relaxed text-slate-600 dark:text-gray-300">
        <div>
          <span className="badge-amber">Buyer Protection</span>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900 dark:text-white">
            Refund &amp; Automated Wallet Credit Policy
          </h1>
          <p className="mt-1 text-xs text-gray-400">
            Official Billing Desk: {SUPER_ADMIN_EMAIL}
          </p>
        </div>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            1. 100% Instant Auto-Refund on Failed Fulfillment
          </h2>
          <p>
            If your payment is verified (via Onion Wallet, bKash, Nagad, Rocket, or Bank) and our Automated Top-Up Supplier Engine encounters an out-of-stock item, publisher server maintenance, or target rejection, 100% of your paid BDT amount is automatically refunded to your <strong>Onion Wallet</strong> via an atomic transaction within seconds.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            2. Original Payment Method Reversals
          </h2>
          <p>
            If an order could not be fulfilled and you prefer a reversal back to your original bKash, Nagad, Rocket, or Bank account instead of using your credited Onion Wallet balance, open a Support Ticket or email{' '}
            <a href={`mailto:${SUPER_ADMIN_EMAIL}`} className="font-bold text-onion-500 hover:underline">
              {SUPER_ADMIN_EMAIL}
            </a>{' '}
            within 7 days. Reversals are processed within 24–72 business hours.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            3. Completed Deliveries &amp; Digital Gift Card PINs
          </h2>
          <p>
            Because digital game currencies (Diamonds, UC, VP, CP, Genesis Crystals, Gems) and revealed digital gift card codes (Steam Wallet, Google Play) are consumed instantly upon delivery, completed orders delivered to the Player UID entered at checkout are non-refundable.
          </p>
        </section>
      </div>
    </div>
  );
}
