import type { Metadata } from 'next';
import { SUPER_ADMIN_EMAIL } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'Official Terms of Service for Onion Top Up digital gaming platform.',
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <div className="glass-card p-7 sm:p-10 space-y-6 text-sm leading-relaxed text-slate-600 dark:text-gray-300">
        <div>
          <span className="badge-amber">Legal Agreement</span>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900 dark:text-white">
            Terms of Service
          </h1>
          <p className="mt-1 text-xs text-gray-400">
            Effective Date: December 29, 2026 • Official Contact: {SUPER_ADMIN_EMAIL}
          </p>
        </div>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            1. Platform Scope &amp; Automated Services
          </h2>
          <p>
            Onion Top Up provides 24/7 automated digital gaming top-ups (including in-game currencies, passes, and redeemable digital gift vouchers) delivered via Player UID or electronic PIN code. By placing an order or creating an account, you agree to these Terms of Service.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            2. Accuracy of Player UID &amp; Zone ID
          </h2>
          <p>
            Customers are responsible for entering and verifying the exact target Player UID, Character ID, Riot ID, or Zone/Server ID using our built-in automated Verify Player tool prior to payment. Once digital currency has been credited to a valid player account entered by the user, publishers do not permit reversal.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            3. Payments &amp; Anti-Fraud Transaction ID Policy
          </h2>
          <p>
            Payments via Onion Wallet, bKash, Nagad, Rocket, and Bank Transfer/Card are protected by automated webhook signature verification and unique Transaction ID (TrxID) indexing. Submitting forged receipts, unauthorized chargebacks, or duplicate TrxIDs results in automatic order rejection and account suspension.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            4. Onion Wallet Balances
          </h2>
          <p>
            Funds deposited into your Onion Wallet are maintained in BDT and may be used for instant one-click purchases across any active catalog item on Onion Top Up. All wallet operations execute through atomic database transactions.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            5. Contact &amp; Dispute Resolution
          </h2>
          <p>
            For any billing question or support escalation, contact our official administration desk at{' '}
            <a href={`mailto:${SUPER_ADMIN_EMAIL}`} className="font-bold text-onion-500 hover:underline">
              {SUPER_ADMIN_EMAIL}
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
