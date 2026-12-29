import type { MetadataRoute } from 'next';
import { getActiveGamesServer } from '@/lib/services/catalog';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(
    /\/$/,
    ''
  );
  const games = await getActiveGamesServer();
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    '',
    '/games',
    '/promotions',
    '/track-order',
    '/how-to-buy',
    '/faq',
    '/support',
    '/terms',
    '/privacy',
    '/refund-policy',
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: now,
    changeFrequency: route === '' || route === '/promotions' ? 'hourly' : 'weekly',
    priority: route === '' ? 1.0 : 0.8,
  }));

  const gameRoutes: MetadataRoute.Sitemap = games.map((g) => ({
    url: `${baseUrl}/topup/${g.slug}`,
    lastModified: new Date(g.updatedAt || now),
    changeFrequency: 'daily',
    priority: 0.9,
  }));

  return [...staticRoutes, ...gameRoutes];
}
