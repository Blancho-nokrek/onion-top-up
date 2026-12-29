'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, Loader2, Lock, Mail, User, UserPlus, Zap } from 'lucide-react';
import { useApp } from '@/context/AppProviders';
import { isSuperAdminEmail } from '@/lib/utils';

export default function RegisterPage() {
  const router = useRouter();
  const { registerWithEmail, loginWithGoogle, showToast } = useApp();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await registerWithEmail(name, email, password);
      const isSuper = isSuperAdminEmail(email);
      showToast(
        isSuper
          ? 'Super Admin account initialized! Opening Admin Panel.'
          : 'Account created! Welcome to Onion Top Up.',
        'success'
      );
      router.push(isSuper ? '/admin' : '/dashboard');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message.replace('Firebase:', '').trim()
          : 'Could not create account.'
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
            <span>Join 85,000+ Gamers</span>
          </span>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            Create Your Onion Account
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-gray-400">
            Unlock Onion Wallet 1-click checkout, automated refund protection &amp; deals.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={async () => {
            setLoading(true);
            try {
              await loginWithGoogle();
              router.push('/dashboard');
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Google Sign-In failed');
            } finally {
              setLoading(false);
            }
          }}
          className="btn-secondary mt-6 w-full py-3 text-xs font-bold"
        >
          <span>Sign Up Instantly with Google</span>
        </button>

        <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-wider text-gray-500">
          <span className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
          <span>Or Register with Email</span>
          <span className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
        </div>

        <form onSubmit={handleRegister} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-gray-300">
              Full Name / Gamer Tag
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Mim Gamer"
                className="input-gaming pl-10"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-gray-300">
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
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
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-gray-300">
              Password (min 6 characters)
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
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
                <UserPlus className="h-4 w-4" />
                <span>Create Account</span>
              </>
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-500 dark:text-gray-400">
          Already have an account?{' '}
          <Link href="/login" className="font-bold text-onion-500 hover:underline">
            Sign In →
          </Link>
        </p>
      </div>
    </div>
  );
}
