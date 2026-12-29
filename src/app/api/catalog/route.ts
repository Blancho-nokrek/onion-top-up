import { NextResponse } from 'next/server';
import {
  getActiveCouponsServer,
  getActiveGamesServer,
  getGameBySlugServer,
  getPaymentSettingsServer,
} from '@/lib/services/catalog';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get('slug');

  if (slug) {
    const [{ game, packages }, paymentSettings, coupons] = await Promise.all([
      getGameBySlugServer(slug),
      getPaymentSettingsServer(),
      getActiveCouponsServer(),
    ]);

    if (!game) {
      return NextResponse.json({ error: 'Game not found' }, { status: 404 });
    }

    return NextResponse.json({
      game,
      packages,
      paymentSettings,
      coupons,
    });
  }

  const [games, paymentSettings, coupons] = await Promise.all([
    getActiveGamesServer(),
    getPaymentSettingsServer(),
    getActiveCouponsServer(),
  ]);

  return NextResponse.json({
    games,
    paymentSettings,
    coupons,
  });
}
