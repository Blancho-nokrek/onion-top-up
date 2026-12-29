import {
  cert,
  getApp as getAdminAppInstance,
  getApps as getAdminApps,
  initializeApp as initializeAdminApp,
  type App as AdminApp,
} from 'firebase-admin/app';
import { getAuth as getAdminAuthInstance, type DecodedIdToken } from 'firebase-admin/auth';
import { getFirestore as getAdminFirestoreInstance } from 'firebase-admin/firestore';
import { getStorage as getAdminStorageInstance } from 'firebase-admin/storage';
import { isSuperAdminEmail } from '@/lib/utils';

export function isFirebaseAdminConfigured(): boolean {
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;

  return Boolean(
    projectId &&
      clientEmail &&
      privateKey &&
      !privateKey.includes('YOUR_PRIVATE_KEY_HERE')
  );
}

let adminApp: AdminApp | null = null;

export function getAdminApp(): AdminApp | null {
  if (!isFirebaseAdminConfigured()) return null;
  if (adminApp) return adminApp;

  if (getAdminApps().length > 0) {
    adminApp = getAdminAppInstance();
    return adminApp;
  }

  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL!;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY!.replace(/\\n/g, '\n');
  const storageBucket =
    process.env.FIREBASE_STORAGE_BUCKET || process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;

  adminApp = initializeAdminApp({
    credential: cert({
      projectId,
      clientEmail,
      privateKey,
    }),
    storageBucket,
  });

  return adminApp;
}

export function getAdminDb() {
  const app = getAdminApp();
  if (!app) return null;
  return getAdminFirestoreInstance(app);
}

export function getAdminAuth() {
  const app = getAdminApp();
  if (!app) return null;
  return getAdminAuthInstance(app);
}

export function getAdminStorage() {
  const app = getAdminApp();
  if (!app) return null;
  return getAdminStorageInstance(app);
}

export interface VerifiedCaller {
  uid: string;
  email: string;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  token: DecodedIdToken;
}

export async function verifyBearerToken(request: Request): Promise<VerifiedCaller | null> {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) return null;

  const adminAuth = getAdminAuth();
  if (!adminAuth) return null;

  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const email = (decoded.email || '').toLowerCase();
    const superAdmin = isSuperAdminEmail(email) || decoded.role === 'super_admin';
    const admin =
      superAdmin ||
      decoded.admin === true ||
      decoded.role === 'admin';

    return {
      uid: decoded.uid,
      email,
      isAdmin: admin,
      isSuperAdmin: superAdmin,
      token: decoded,
    };
  } catch {
    return null;
  }
}
