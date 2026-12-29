import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { CurrencyCode } from '@/types';

export const SUPER_ADMIN_EMAIL = 'blanchonokreksk@gmail.com';
export const DEFAULT_USD_TO_BDT_RATE = 120;

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function isSuperAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === SUPER_ADMIN_EMAIL);
}

export function formatPrice(
  amountBdt: number,
  currency: CurrencyCode = 'BDT',
  usdToBdtRate: number = DEFAULT_USD_TO_BDT_RATE
): string {
  if (currency === 'USD') {
    const usd = amountBdt / (usdToBdtRate > 0 ? usdToBdtRate : DEFAULT_USD_TO_BDT_RATE);
    return `$${usd.toFixed(2)}`;
  }
  return `৳${Math.round(amountBdt).toLocaleString('en-BD')}`;
}

export function convertBdtToUsd(
  amountBdt: number,
  usdToBdtRate: number = DEFAULT_USD_TO_BDT_RATE
): number {
  const rate = usdToBdtRate > 0 ? usdToBdtRate : DEFAULT_USD_TO_BDT_RATE;
  return Number((amountBdt / rate).toFixed(2));
}

export function generateOrderNumber(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let rand = '';
  for (let i = 0; i < 6; i += 1) {
    rand += chars[Math.floor(Math.random() * chars.length)];
  }
  return `OTU-${y}${m}${d}-${rand}`;
}

export function normalizeTrxId(trxId: string): string {
  return trxId.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
}

export function maskPlayerUid(uid: string): string {
  const clean = uid.trim();
  if (clean.length <= 4) return `${clean[0] ?? '*'}***`;
  return `${clean.slice(0, 3)}***${clean.slice(-2)}`;
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return 'Just now';
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
