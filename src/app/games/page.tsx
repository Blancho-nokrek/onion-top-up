import type { Metadata } from 'next';
import { GameCatalogSection } from '@/components/games/GameCatalogSection';
import { getActiveGamesServer } from '@/lib/services/catalog';

export const metadata: Metadata = {
  title: 'All Games & Digital Gift Cards',
  description:
    'Browse all instant automated game top-ups and digital gift cards on Onion Top Up — Free Fire, PUBG Mobile, MLBB, VALORANT, CODM, Genshin Impact, Clash of Clans, FC Mobile, Steam & Google Play.',
};

export const dynamic = 'force-dynamic';

export default async function AllGamesPage() {
  const games = await getActiveGamesServer();

  return (
    <div className="py-4">
      <GameCatalogSection
        games={games}
        heading="ALL GAMES & DIGITAL VOUCHERS"
        subheading="24/7 automated UID top-ups and official redeemable gift card codes with BDT & USD pricing."
        showSearchBar
      />
    </div>
  );
}
