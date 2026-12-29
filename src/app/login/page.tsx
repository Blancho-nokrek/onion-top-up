'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, Loader2, Lock, LogIn, Mail, ShieldCheck, Zap } from 'lucide-react';
import { useApp } from '@/context/AppProviders';
import { isSuperAdminEmail, SUPER_ADMIN_EMAIL } from '@/lib/utils';

export default function LoginPage() {
  const router = useRouter();
  const {
    firebaseReady,
    loginWithEmail,
    loginWithGoogle,
    demoQuickLogin,
    showToast,
  } = useApp();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await loginWithEmail(email, password);
      const isSuper = isSuperAdminEmail(email);
      showToast(
        isSuper
          ? 'Welcome back, Super Admin! Redirecting to Admin Dashboard.'
          : 'Signed in successfully!',
        'success'
      );
      router.push(isSuper ? '/admin' : '/dashboard');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message.replace('Firebase:', '').trim()
          : 'Invalid email or password.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      await loginWithGoogle();
      showToast('Signed in with Google!', 'success');
      router.push('/dashboard');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message.replace('Firebase:', '').trim()
          : 'Google Sign-In failed.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="glass-card p-7 sm:p-8 border-onion-500/30">
        <div className="text-center">
          <span className="badge-amber">
            <Zap className="h-3.5 w-3.5" />
            <span>Onion Gamer Account</span>
          </span>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            Sign In to Onion Top Up
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-gray-400">
            Access 1-click Onion Wallet, instant invoices, and live order history.
          </p>
        </div>

        {/* Google Sign-In */}
        <button
          type="button"
          disabled={loading}
          onClick={handleGoogle}
          className="btn-secondary mt-6 w-full py-3 text-xs font-bold"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.8-5.5 3.8-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3 14.7 2 12 2 6.5 2 2 6.5 2 12s4.5 10 10 10c5.8 0 9.6-4.1 9.6-9.8 0-.7-.1-1.2-.2-1.8H12z"
            />
          </svg>
          <span>Continue with Google</span>
        </button>

        <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-wider text-gray-500">
          <span className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
          <span>Or Email &amp; Password</span>
          <span className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
        </div>

        <form onSubmit={handleEmailLogin} className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="mb-1 block text-xs font-bold text-slate-700 dark:text-gray-300"
            >
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="gamer@gmail.com"
                className="input-gaming pl-10"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1 block text-xs font-bold text-slate-700 dark:text-gray-300"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                id="login-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input-gaming pl-10"
              />
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-400">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-orange w-full py-3.5 text-sm font-extrabold"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <LogIn className="h-4 w-4" />
                <span>Sign In</span>
              </>
            )}
          </button>
        </form>

        {!firebaseReady && (
          <div className="mt-6 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-2.5 text-xs">
            <p className="font-bold text-amber-400">
              Local Sandbox Preview (Firebase .env not yet connected)
            </p>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={async () => {
                  await demoQuickLogin(SUPER_ADMIN_EMAIL, 'Blanchon Super Admin');
                  showToast('Signed in as Super Admin!', 'success');
                  router.push('/admin');
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-500/20 py-2 px-3 font-bold text-amber-300 hover:bg-amber-500/30 transition"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>1-Click Super Admin ({SUPER_ADMIN_EMAIL})</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  await demoQuickLogin('gamer@oniontopup.com', 'BD Pro Gamer');
                  showToast('Signed in as Demo Gamer (৳500 Wallet)!', 'success');
                  router.push('/dashboard');
                }}
                className="rounded-xl border border-white/10 py-2 px-3 font-semibold text-gray-200 hover:border-onion-500 transition"
              >
                1-Click Demo Gamer (৳500 Starter Wallet)
              </button>
            </div>
          </div>
        )}

        <p className="mt-6 text-center text-xs text-slate-500 dark:text-gray-400">
          New to Onion Top Up?{' '}
          <Link href="/register" className="font-bold text-onion-500 hover:underline">
            Create Free Account →
          </Link>
        </p>
      </div>
    </div>
  );
}
