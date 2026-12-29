import type { Metadata } from 'next';
import { SUPER_ADMIN_EMAIL } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'Privacy Policy and data protection standards for Onion Top Up.',
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <div className="glass-card p-7 sm:p-10 space-y-6 text-sm leading-relaxed text-slate-600 dark:text-gray-300">
        <div>
          <span className="badge-amber">Data Protection</span>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900 dark:text-white">
            Privacy Policy
          </h1>
          <p className="mt-1 text-xs text-gray-400">
            Last Updated: December 29, 2026 • Data Controller: Onion Top Up ({SUPER_ADMIN_EMAIL})
          </p>
        </div>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            1. Information We Collect
          </h2>
          <p>
            We collect only the minimum data necessary to fulfill and verify your gaming top-ups: your account email address, optional phone number, target public game Player UID/Zone ID, payment Transaction IDs (TrxID), and uploaded bank transfer receipts when using direct bank transfer. We never collect or store your game passwords or raw card CVVs.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            2. Strict PII Isolation &amp; Security Rules
          </h2>
          <p>
            Onion Top Up enforces strict Firebase Authentication, Cloud Firestore Security Rules, and Firebase Storage Rules. Sensitive order details (such as customer email, phone number, bank receipt images, and gift card PINs) are isolated strictly to the authenticated owner and verified platform administrators, while public order tracking projections mask player identifiers and omit all personal contact fields.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            3. Third-Party Gateways &amp; Game Publishers
          </h2>
          <p>
            Automated payments are processed through encrypted gateways (bKash, Nagad, Rocket, SSLCommerz, UddoktaPay), and top-ups are fulfilled using only your target game UID/SKU with official supplier APIs.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            4. Your Privacy Rights
          </h2>
          <p>
            You may review your order history and update your profile preferences at any time in your User Dashboard, or request account data assistance by emailing{' '}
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
