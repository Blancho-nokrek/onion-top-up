import { NextResponse } from 'next/server';
import type { UserProfile, UserRole } from '@/types';
import { getAdminAuth, getAdminDb, verifyBearerToken } from '@/lib/firebase/admin';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { getDemoStore } from '@/lib/services/local-demo-store';
import { isSuperAdminEmail } from '@/lib/utils';

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`auth_sync:${ip}`, 25, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Retry in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  const caller = await verifyBearerToken(request);
  const body = (await request.json().catch(() => ({}))) as {
    displayName?: string;
    photoURL?: string;
    phone?: string;
    demoEmail?: string;
    demoUid?: string;
  };

  const db = getAdminDb();
  const adminAuth = getAdminAuth();
  const now = new Date().toISOString();

  // Live Firebase Auth + Firestore Sync
  if (caller && db) {
    const isSuper = isSuperAdminEmail(caller.email);

    // Ensure custom claims are synced for blanchonokreksk@gmail.com
    if (isSuper && adminAuth && caller.token.role !== 'super_admin') {
      await adminAuth
        .setCustomUserClaims(caller.uid, {
          admin: true,
          role: 'super_admin',
        })
        .catch(() => null);
    }

    const userRef = db.collection('users').doc(caller.uid);
    const snap = await userRef.get();

    if (!snap.exists) {
      const role: UserRole = isSuper ? 'super_admin' : 'user';
      const newProfile: UserProfile = {
        uid: caller.uid,
        email: caller.email,
        displayName:
          body.displayName?.trim() ||
          caller.token.name ||
          caller.email.split('@')[0] ||
          'Onion Gamer',
        photoURL: body.photoURL || caller.token.picture || '',
        phone: body.phone?.trim() || '',
        role,
        walletBalanceBdt: 0,
        preferredCurrency: 'BDT',
        totalOrders: 0,
        totalSpentBdt: 0,
        isBanned: false,
        createdAt: now,
        updatedAt: now,
      };
      await userRef.set(newProfile);
      return NextResponse.json({ profile: newProfile });
    }

    const existing = snap.data() as UserProfile;
    const enforcedRole: UserRole = isSuper ? 'super_admin' : existing.role || 'user';
    const updatedProfile: UserProfile = {
      ...existing,
      email: caller.email || existing.email,
      displayName: body.displayName?.trim() || existing.displayName,
      photoURL: body.photoURL || existing.photoURL,
      role: enforcedRole,
      updatedAt: now,
    };

    if (enforcedRole !== existing.role || body.displayName) {
      await userRef.set(updatedProfile, { merge: true });
    }

    return NextResponse.json({ profile: updatedProfile });
  }

  // Local Demo Mode Fallback (when Firebase env keys are not yet populated)
  if (!db && body.demoEmail && body.demoUid) {
    const email = body.demoEmail.trim().toLowerCase();
    const demo = getDemoStore();
    const existing = demo.users.get(body.demoUid);
    const role: UserRole = isSuperAdminEmail(email)
      ? 'super_admin'
      : existing?.role || 'user';

    const profile: UserProfile = existing
      ? { ...existing, role, updatedAt: now }
      : {
          uid: body.demoUid,
          email,
          displayName: body.displayName?.trim() || email.split('@')[0] || 'Onion Gamer',
          photoURL: '',
          phone: body.phone?.trim() || '',
          role,
          walletBalanceBdt: isSuperAdminEmail(email) ? 5000 : 500,
          preferredCurrency: 'BDT',
          totalOrders: 0,
          totalSpentBdt: 0,
          isBanned: false,
          createdAt: now,
          updatedAt: now,
        };
    demo.users.set(profile.uid, profile);
    return NextResponse.json({ profile, demoMode: true });
  }

  return NextResponse.json({ error: 'Unauthorized session' }, { status: 401 });
}
