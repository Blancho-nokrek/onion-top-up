import type { Metadata } from 'next';
import './globals.css';
import { AppProviders } from '@/context/AppProviders';
import { AnnouncementBar } from '@/components/layout/AnnouncementBar';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { FloatingSupportButton } from '@/components/layout/FloatingSupportButton';
import { SUPER_ADMIN_EMAIL } from '@/lib/utils';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'),
  title: {
    default: 'Onion Top Up — Instant Automated Gaming Top-Up (bKash, Nagad, Rocket & Bank)',
    template: '%s | Onion Top Up',
  },
  description:
    '24/7 Automated Digital Gaming Top-Up Platform in Bangladesh & Globally. Buy Free Fire Diamonds, PUBG Mobile UC, Mobile Legends Diamonds, VALORANT VP, Genshin Crystals & Gift Cards instantly via bKash, Nagad, Rocket, Bank & Onion Wallet.',
  keywords: [
    'Onion Top Up',
    'Free Fire Diamond Top Up BD',
    'PUBG UC Bangladesh bKash',
    'VALORANT VP BD Nagad',
    'Mobile Legends Top Up Rocket',
    'Automated Gaming Top Up Bangladesh',
  ],
  authors: [{ name: 'Onion Top Up', url: `mailto:${SUPER_ADMIN_EMAIL}` }],
  openGraph: {
    type: 'website',
    siteName: 'Onion Top Up',
    title: 'Onion Top Up — 24/7 Instant Automated Gaming Top-Up',
    description:
      'Instant UID & Voucher Gaming Top-Ups with bKash, Nagad, Rocket, Bank & Onion Wallet.',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Space+Grotesk:wght@600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans antialiased min-h-screen flex flex-col">
        <AppProviders>
          <AnnouncementBar />
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
          <FloatingSupportButton />
        </AppProviders>
      </body>
    </html>
  );
}
