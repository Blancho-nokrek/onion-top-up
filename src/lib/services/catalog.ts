import type {
  Coupon,
  Game,
  PaymentSettings,
  TopUpPackage,
} from '@/types';
import { getAdminDb } from '@/lib/firebase/admin';
import {
  DEFAULT_COUPONS,
  DEFAULT_GAMES,
  DEFAULT_PACKAGES,
  DEFAULT_PAYMENT_SETTINGS,
} from '@/lib/seed-data';
import { getDemoStore } from '@/lib/services/local-demo-store';

export async function getActiveGamesServer(): Promise<Game[]> {
  const db = getAdminDb();
  if (!db) {
    return Array.from(getDemoStore().games.values())
      .filter((g) => g.active)
      .sort((a, b) => a.popularRank - b.popularRank);
  }

  try {
    const snap = await db.collection('games').get();
    if (snap.empty) {
      return DEFAULT_GAMES.filter((g) => g.active).sort(
        (a, b) => a.popularRank - b.popularRank
      );
    }
    return snap.docs
      .map((d) => d.data() as Game)
      .filter((g) => g.active)
      .sort((a, b) => a.popularRank - b.popularRank);
  } catch {
    return DEFAULT_GAMES.filter((g) => g.active);
  }
}

export async function getGameBySlugServer(slug: string): Promise<{
  game: Game | null;
  packages: TopUpPackage[];
}> {
  const cleanSlug = slug.trim().toLowerCase();
  const db = getAdminDb();

  if (!db) {
    const demo = getDemoStore();
    const game =
      Array.from(demo.games.values()).find(
        (g) => g.slug === cleanSlug && g.active
      ) || null;
    if (!game) return { game: null, packages: [] };
    const packages = Array.from(demo.packages.values())
      .filter((p) => (p.gameId === game.id || p.gameSlug === game.slug) && p.active)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    return { game, packages };
  }

  try {
    const gameSnap = await db
      .collection('games')
      .where('slug', '==', cleanSlug)
      .limit(1)
      .get();

    let game: Game | null = null;
    if (!gameSnap.empty) {
      game = gameSnap.docs[0]!.data() as Game;
    } else {
      game = DEFAULT_GAMES.find((g) => g.slug === cleanSlug) || null;
    }

    if (!game || !game.active) return { game: null, packages: [] };

    const pkgSnap = await db
      .collection('packages')
      .where('gameId', '==', game.id)
      .get();

    const packages = !pkgSnap.empty
      ? pkgSnap.docs
          .map((d) => d.data() as TopUpPackage)
          .filter((p) => p.active)
          .sort((a, b) => a.sortOrder - b.sortOrder)
      : DEFAULT_PACKAGES.filter((p) => p.gameId === game!.id && p.active).sort(
          (a, b) => a.sortOrder - b.sortOrder
        );

    return { game, packages };
  } catch {
    const game = DEFAULT_GAMES.find((g) => g.slug === cleanSlug && g.active) || null;
    const packages = game
      ? DEFAULT_PACKAGES.filter((p) => p.gameId === game.id && p.active).sort(
          (a, b) => a.sortOrder - b.sortOrder
        )
      : [];
    return { game, packages };
  }
}

export async function getPaymentSettingsServer(): Promise<PaymentSettings> {
  const db = getAdminDb();
  if (!db) {
    return getDemoStore().paymentSettings;
  }
  try {
    const snap = await db.collection('settings').doc('payment_methods').get();
    if (!snap.exists) return DEFAULT_PAYMENT_SETTINGS;
    return {
      ...DEFAULT_PAYMENT_SETTINGS,
      ...(snap.data() as Partial<PaymentSettings>),
    };
  } catch {
    return DEFAULT_PAYMENT_SETTINGS;
  }
}

export async function getActiveCouponsServer(): Promise<Coupon[]> {
  const db = getAdminDb();
  if (!db) {
    return Array.from(getDemoStore().coupons.values()).filter((c) => c.active);
  }
  try {
    const snap = await db.collection('coupons').get();
    if (snap.empty) return DEFAULT_COUPONS.filter((c) => c.active);
    return snap.docs.map((d) => d.data() as Coupon).filter((c) => c.active);
  } catch {
    return DEFAULT_COUPONS.filter((c) => c.active);
  }
}

export interface CouponEvaluationResult {
  valid: boolean;
  coupon?: Coupon;
  discountBdt: number;
  message: string;
}

export function evaluateCouponRules(
  coupon: Coupon | null | undefined,
  subtotalBdt: number,
  gameSlug?: string
): CouponEvaluationResult {
  if (!coupon || !coupon.active) {
    return {
      valid: false,
      discountBdt: 0,
      message: 'Invalid or inactive promo code.',
    };
  }

  const now = Date.now();
  const expires = new Date(coupon.expiresAt).getTime();
  if (Number.isFinite(expires) && now > expires) {
    return {
      valid: false,
      discountBdt: 0,
      message: 'This promo code has expired.',
    };
  }

  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
    return {
      valid: false,
      discountBdt: 0,
      message: 'This promo code has reached its usage limit.',
    };
  }

  if (subtotalBdt < coupon.minOrderBdt) {
    return {
      valid: false,
      discountBdt: 0,
      message: `Minimum order of ৳${coupon.minOrderBdt} is required for ${coupon.code}.`,
    };
  }

  if (
    gameSlug &&
    coupon.applicableGames &&
    coupon.applicableGames.length > 0 &&
    !coupon.applicableGames.includes(gameSlug)
  ) {
    return {
      valid: false,
      discountBdt: 0,
      message: `Code ${coupon.code} is only valid for ${coupon.applicableGames.join(', ')}.`,
    };
  }

  let discount = 0;
  if (coupon.discountType === 'percentage') {
    discount = Math.round((subtotalBdt * coupon.discountValue) / 100);
    if (coupon.maxDiscountBdt && discount > coupon.maxDiscountBdt) {
      discount = coupon.maxDiscountBdt;
    }
  } else {
    discount = coupon.discountValue;
  }

  discount = Math.min(discount, Math.max(0, subtotalBdt - 1));

  return {
    valid: true,
    coupon,
    discountBdt: discount,
    message: `Promo ${coupon.code} applied! You saved ৳${discount}.`,
  };
}
