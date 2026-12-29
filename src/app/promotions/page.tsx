import type { Metadata } from 'next';
import { PromotionsClient } from '@/components/promotions/PromotionsClient';
import { getActiveCouponsServer } from '@/lib/services/catalog';

export const metadata: Metadata = {
  title: 'Promotions, Flash Sales & Promo Codes',
  description:
    'Claim active Onion Top Up discount codes and flash sale deals for Free Fire Diamonds, PUBG UC, Mobile Legends, VALORANT VP & Gift Cards.',
};

export const dynamic = 'force-dynamic';

export default async function PromotionsPage() {
  const coupons = await getActiveCouponsServer();
  return <PromotionsClient coupons={coupons} />;
}
