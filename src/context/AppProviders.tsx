'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { CurrencyCode, UserProfile } from '@/types';
import {
  getClientAuth,
  getClientDb,
  googleProvider,
  isFirebaseClientConfigured,
} from '@/lib/firebase/client';
import {
  DEFAULT_USD_TO_BDT_RATE,
  formatPrice,
  isSuperAdminEmail,
} from '@/lib/utils';

type ThemeMode = 'dark' | 'light';
type ToastType = 'success' | 'error' | 'info';

interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

interface AppContextValue {
  // Theme
  theme: ThemeMode;
  toggleTheme: () => void;

  // Currency
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => void;
  usdToBdtRate: number;
  setUsdToBdtRate: (r: number) => void;
  formatAmount: (amountBdt: number) => string;

  // Auth & Profile
  firebaseReady: boolean;
  authLoading: boolean;
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  getIdToken: () => Promise<string | null>;
  refreshProfile: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  demoQuickLogin: (email: string, name?: string) => Promise<void>;
  logout: () => Promise<void>;

  // Toast
  showToast: (message: string, type?: ToastType) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const STORAGE_CURRENCY_KEY = 'onion_topup_currency_v1';
const STORAGE_THEME_KEY = 'onion_topup_theme_v1';
const STORAGE_DEMO_USER_KEY = 'onion_topup_demo_user_v1';

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [currency, setCurrencyState] = useState<CurrencyCode>('BDT');
  const [usdToBdtRate, setUsdToBdtRate] = useState<number>(DEFAULT_USD_TO_BDT_RATE);

  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const firebaseReady = isFirebaseClientConfigured();

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  // Hydrate theme & currency from localStorage
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem(STORAGE_THEME_KEY) as ThemeMode | null;
      const initialTheme: ThemeMode = savedTheme === 'light' ? 'light' : 'dark';
      setTheme(initialTheme);
      document.documentElement.classList.toggle('dark', initialTheme === 'dark');

      const savedCurrency = localStorage.getItem(STORAGE_CURRENCY_KEY) as CurrencyCode | null;
      if (savedCurrency === 'BDT' || savedCurrency === 'USD') {
        setCurrencyState(savedCurrency);
      }
    } catch {
      document.documentElement.classList.add('dark');
    }
  }, []);

  // Fetch live exchange rate from catalog settings
  useEffect(() => {
    fetch('/api/catalog')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.paymentSettings?.usdToBdtRate) {
          setUsdToBdtRate(Number(data.paymentSettings.usdToBdtRate));
        }
      })
      .catch(() => null);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      document.documentElement.classList.toggle('dark', next === 'dark');
      try {
        localStorage.setItem(STORAGE_THEME_KEY, next);
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, []);

  const setCurrency = useCallback((next: CurrencyCode) => {
    setCurrencyState(next);
    try {
      localStorage.setItem(STORAGE_CURRENCY_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const formatAmount = useCallback(
    (amountBdt: number) => formatPrice(amountBdt, currency, usdToBdtRate),
    [currency, usdToBdtRate]
  );

  const syncServerProfile = useCallback(
    async (user: FirebaseUser, overrideName?: string) => {
      const token = await user.getIdToken(true);
      const res = await fetch('/api/auth/sync', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          displayName: overrideName || user.displayName || undefined,
          photoURL: user.photoURL || undefined,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { profile: UserProfile };
        setProfile(data.profile);
      }
    },
    []
  );

  // Firebase Auth & Real-Time Firestore Wallet Listener
  useEffect(() => {
    if (firebaseReady) {
      const auth = getClientAuth();
      const db = getClientDb();
      if (!auth) {
        setAuthLoading(false);
        return;
      }

      let unsubProfile: (() => void) | null = null;

      const unsubAuth = onAuthStateChanged(auth, async (user) => {
        if (unsubProfile) {
          unsubProfile();
          unsubProfile = null;
        }

        setFirebaseUser(user);
        if (!user) {
          setProfile(null);
          setAuthLoading(false);
          return;
        }

        try {
          await syncServerProfile(user);
        } catch {
          // Fallback basic profile if Admin SDK isn't configured yet
          setProfile({
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName || user.email?.split('@')[0] || 'Gamer',
            photoURL: user.photoURL || '',
            phone: '',
            role: isSuperAdminEmail(user.email) ? 'super_admin' : 'user',
            walletBalanceBdt: 0,
            preferredCurrency: 'BDT',
            totalOrders: 0,
            totalSpentBdt: 0,
            isBanned: false,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
        }

        // Attach real-time Firestore listener to user document for live Onion Wallet balance updates
        if (db) {
          unsubProfile = onSnapshot(
            doc(db, 'users', user.uid),
            (snap) => {
              if (snap.exists()) {
                setProfile(snap.data() as UserProfile);
              }
            },
            () => null
          );
        }

        setAuthLoading(false);
      });

      return () => {
        unsubAuth();
        if (unsubProfile) unsubProfile();
      };
    }

    // Local Demo Session Restoration (when Firebase .env.local keys are not yet added)
    try {
      const raw = localStorage.getItem(STORAGE_DEMO_USER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { uid: string; email: string; displayName: string };
        fetch('/api/auth/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            demoUid: parsed.uid,
            demoEmail: parsed.email,
            displayName: parsed.displayName,
          }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (data?.profile) setProfile(data.profile);
          })
          .finally(() => setAuthLoading(false));
        return;
      }
    } catch {
      // ignore
    }
    setAuthLoading(false);
  }, [firebaseReady, syncServerProfile]);

  const getIdToken = useCallback(async (): Promise<string | null> => {
    if (!firebaseUser) return null;
    try {
      return await firebaseUser.getIdToken();
    } catch {
      return null;
    }
  }, [firebaseUser]);

  const refreshProfile = useCallback(async () => {
    if (firebaseReady && firebaseUser) {
      await syncServerProfile(firebaseUser);
      return;
    }
    if (!firebaseReady && profile) {
      const res = await fetch('/api/auth/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          demoUid: profile.uid,
          demoEmail: profile.email,
          displayName: profile.displayName,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { profile: UserProfile };
        setProfile(data.profile);
      }
    }
  }, [firebaseReady, firebaseUser, profile, syncServerProfile]);

  const demoQuickLogin = useCallback(async (email: string, name?: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const uid = `demo_${cleanEmail.replace(/[^a-z0-9]/g, '_')}`;
    const displayName = name?.trim() || cleanEmail.split('@')[0] || 'Onion Gamer';

    const res = await fetch('/api/auth/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        demoUid: uid,
        demoEmail: cleanEmail,
        displayName,
      }),
    });
    const data = (await res.json()) as { profile?: UserProfile; error?: string };
    if (!res.ok || !data.profile) {
      throw new Error(data.error || 'Failed to start session');
    }
    setProfile(data.profile);
    try {
      localStorage.setItem(
        STORAGE_DEMO_USER_KEY,
        JSON.stringify({ uid, email: cleanEmail, displayName })
      );
    } catch {
      // ignore
    }
  }, []);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      if (!firebaseReady) {
        await demoQuickLogin(email);
        return;
      }
      const auth = getClientAuth();
      if (!auth) throw new Error('Firebase Auth unavailable');
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      await syncServerProfile(cred.user);
    },
    [demoQuickLogin, firebaseReady, syncServerProfile]
  );

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      if (!firebaseReady) {
        await demoQuickLogin(email, name);
        return;
      }
      const auth = getClientAuth();
      if (!auth) throw new Error('Firebase Auth unavailable');
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (name.trim()) {
        await updateProfile(cred.user, { displayName: name.trim() });
      }
      await syncServerProfile(cred.user, name.trim());
    },
    [demoQuickLogin, firebaseReady, syncServerProfile]
  );

  const loginWithGoogle = useCallback(async () => {
    if (!firebaseReady) {
      await demoQuickLogin('gamer@oniontopup.com', 'Onion Pro Gamer');
      return;
    }
    const auth = getClientAuth();
    if (!auth) throw new Error('Firebase Auth unavailable');
    const cred = await signInWithPopup(auth, googleProvider);
    await syncServerProfile(cred.user);
  }, [demoQuickLogin, firebaseReady, syncServerProfile]);

  const logout = useCallback(async () => {
    if (firebaseReady) {
      const auth = getClientAuth();
      if (auth) await firebaseSignOut(auth);
    }
    try {
      localStorage.removeItem(STORAGE_DEMO_USER_KEY);
    } catch {
      // ignore
    }
    setProfile(null);
    setFirebaseUser(null);
  }, [firebaseReady]);

  const isAdmin = useMemo(() => {
    if (!profile) return false;
    return (
      isSuperAdminEmail(profile.email) ||
      profile.role === 'super_admin' ||
      profile.role === 'admin'
    );
  }, [profile]);

  const value = useMemo<AppContextValue>(
    () => ({
      theme,
      toggleTheme,
      currency,
      setCurrency,
      usdToBdtRate,
      setUsdToBdtRate,
      formatAmount,
      firebaseReady,
      authLoading,
      firebaseUser,
      profile,
      isAdmin,
      getIdToken,
      refreshProfile,
      loginWithEmail,
      registerWithEmail,
      loginWithGoogle,
      demoQuickLogin,
      logout,
      showToast,
    }),
    [
      theme,
      toggleTheme,
      currency,
      setCurrency,
      usdToBdtRate,
      formatAmount,
      firebaseReady,
      authLoading,
      firebaseUser,
      profile,
      isAdmin,
      getIdToken,
      refreshProfile,
      loginWithEmail,
      registerWithEmail,
      loginWithGoogle,
      demoQuickLogin,
      logout,
      showToast,
    ]
  );

  return (
    <AppContext.Provider value={value}>
      {children}

      {/* Global Toast Stack */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 top-20 z-[100] flex max-w-sm flex-col gap-2.5"
      >
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, x: 40, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40, scale: 0.95 }}
              className="pointer-events-auto flex items-start gap-3 rounded-xl border border-onion-500/40 bg-white dark:bg-surface-900 px-4 py-3 text-sm text-slate-900 dark:text-white shadow-2xl"
            >
              {t.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              ) : t.type === 'error' ? (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              ) : (
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-onion-400" />
              )}
              <span className="flex-1 leading-snug">{t.message}</span>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => setToasts((prev) => prev.filter((i) => i.id !== t.id))}
                className="text-gray-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProviders');
  }
  return ctx;
}
