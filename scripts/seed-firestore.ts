/**
 * ============================================================================
 * ONION TOP UP — CLOUD FIRESTORE SEED SCRIPT (`npm run seed`)
 * Seeds:
 *   1. 10 Popular Games (`games/{gameId}`)
 *   2. 47 Top-Up Packages with BDT/USD pricing & Supplier SKUs (`packages/{pkgId}`)
 *   3. 3 Promo Codes & Flash Sales (`coupons/{code}`)
 *   4. Default bKash, Nagad, Rocket & Bank Payment Configurations (`settings/payment_methods`)
 *   5. Default Automated Supplier API Configuration (`settings/supplier_api`)
 *   6. Elevates `blanchonokreksk@gmail.com` to `super_admin` if already registered in Auth
 * ============================================================================
 */

import fs from 'fs';
import path from 'path';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import {
  DEFAULT_COUPONS,
  DEFAULT_GAMES,
  DEFAULT_PACKAGES,
  DEFAULT_PAYMENT_SETTINGS,
  DEFAULT_SUPPLIER_SETTINGS,
} from '../src/lib/seed-data';
import { SUPER_ADMIN_EMAIL } from '../src/lib/utils';

function loadEnvFile(filename: string) {
  const fullPath = path.resolve(process.cwd(), filename);
  if (!fs.existsSync(fullPath)) return;
  const content = fs.readFileSync(fullPath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let val = trimmed.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function runSeed() {
  loadEnvFile('.env.local');
  loadEnvFile('.env');

  const projectId =
    process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

  if (!projectId || !clientEmail || !privateKey || privateKey.includes('YOUR_PRIVATE_KEY_HERE')) {
    console.error(
      '\n[Onion Top Up Seed] Missing Firebase Admin credentials in .env.local!\n' +
        'Please copy .env.example to .env.local and fill in FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY.\n'
    );
    process.exit(1);
  }

  const app =
    getApps().length > 0
      ? getApps()[0]!
      : initializeApp({
          credential: cert({ projectId, clientEmail, privateKey }),
        });

  const db = getFirestore(app);
  const auth = getAuth(app);

  console.log(`\n🚀 Seeding Cloud Firestore for project: ${projectId}...`);

  const batch = db.batch();

  for (const game of DEFAULT_GAMES) {
    batch.set(db.collection('games').doc(game.id), game, { merge: true });
  }
  console.log(`  ✓ Queued ${DEFAULT_GAMES.length} games`);

  for (const pkg of DEFAULT_PACKAGES) {
    batch.set(db.collection('packages').doc(pkg.id), pkg, { merge: true });
  }
  console.log(`  ✓ Queued ${DEFAULT_PACKAGES.length} top-up packages`);

  for (const coupon of DEFAULT_COUPONS) {
    batch.set(db.collection('coupons').doc(coupon.code), coupon, { merge: true });
  }
  console.log(`  ✓ Queued ${DEFAULT_COUPONS.length} promo codes`);

  batch.set(
    db.collection('settings').doc('payment_methods'),
    DEFAULT_PAYMENT_SETTINGS,
    { merge: true }
  );
  batch.set(
    db.collection('settings').doc('supplier_api'),
    DEFAULT_SUPPLIER_SETTINGS,
    { merge: true }
  );
  console.log('  ✓ Queued bKash, Nagad, Rocket, Bank & Supplier API settings');

  await batch.commit();

  // Pre-configure RBAC custom claims if blanchonokreksk@gmail.com already exists in Firebase Auth
  try {
    const superAdminUser = await auth.getUserByEmail(SUPER_ADMIN_EMAIL);
    await auth.setCustomUserClaims(superAdminUser.uid, {
      admin: true,
      role: 'super_admin',
    });
    await db.collection('users').doc(superAdminUser.uid).set(
      {
        uid: superAdminUser.uid,
        email: SUPER_ADMIN_EMAIL,
        displayName: superAdminUser.displayName || 'Onion Super Admin',
        role: 'super_admin',
        isBanned: false,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    console.log(`  ✓ Assigned super_admin custom claims to ${SUPER_ADMIN_EMAIL}`);
  } catch {
    console.log(
      `  ℹ ${SUPER_ADMIN_EMAIL} not yet signed up in Auth — will automatically receive super_admin role upon first login!`
    );
  }

  console.log('\n✅ Onion Top Up Firestore seed completed successfully!\n');
}

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
