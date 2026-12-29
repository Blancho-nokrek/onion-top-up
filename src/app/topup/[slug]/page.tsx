import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { GameTopUpClient } from '@/components/topup/GameTopUpClient';
import {
  getActiveCouponsServer,
  getGameBySlugServer,
  getPaymentSettingsServer,
} from '@/lib/services/catalog';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const { game } = await getGameBySlugServer(slug);

  if (!game) {
    return {
      title: 'Game Not Found',
    };
  }

  return {
    title: game.seoTitle || `${game.title} Top Up Bangladesh`,
    description: game.seoDescription,
    alternates: {
      canonical: `/topup/${game.slug}`,
    },
    openGraph: {
      title: `${game.title} — Instant Automated Top-Up | Onion Top Up`,
      description: game.seoDescription,
      type: 'website',
      url: `/topup/${game.slug}`,
    },
  };
}

export default async function GameTopUpPage({ params }: PageProps) {
  const { slug } = await params;
  const [{ game, packages }, paymentSettings, coupons] = await Promise.all([
    getGameBySlugServer(slug),
    getPaymentSettingsServer(),
    getActiveCouponsServer(),
  ]);

  if (!game) {
    notFound();
  }

  const applicableCoupons = coupons.filter(
    (c) =>
      c.active &&
      (c.applicableGames.length === 0 || c.applicableGames.includes(game.slug))
  );

  return (
    <GameTopUpClient
      game={game}
      packages={packages}
      paymentSettings={paymentSettings}
      coupons={applicableCoupons}
    />
  );
}
