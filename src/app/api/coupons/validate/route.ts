import { NextResponse } from 'next/server';
import type { Coupon } from '@/types';
import { getAdminDb } from '@/lib/firebase/admin';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { DEFAULT_COUPONS } from '@/lib/seed-data';
import { evaluateCouponRules } from '@/lib/services/catalog';
import { getDemoStore } from '@/lib/services/local-demo-store';
import { couponValidateSchema } from '@/lib/validators';

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`coupon_val:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many coupon attempts. Try again in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  const raw = await request.json().catch(() => null);
  const parsed = couponValidateSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid coupon payload.' },
      { status: 400 }
    );
  }

  const code = parsed.data.code.trim().toUpperCase();
  const db = getAdminDb();

  let coupon: Coupon | null = null;
  if (db) {
    const snap = await db.collection('coupons').doc(code).get();
    if (snap.exists) {
      coupon = snap.data() as Coupon;
    } else {
      coupon = DEFAULT_COUPONS.find((c) => c.code === code) || null;
    }
  } else {
    coupon = getDemoStore().coupons.get(code) || null;
  }

  const result = evaluateCouponRules(coupon, parsed.data.subtotalBdt, parsed.data.gameSlug);
  if (!result.valid) {
    return NextResponse.json({ valid: false, message: result.message }, { status: 400 });
  }

  return NextResponse.json({
    valid: true,
    code: result.coupon!.code,
    title: result.coupon!.title,
    discountBdt: result.discountBdt,
    message: result.message,
  });
}
