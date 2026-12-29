import type {
  Coupon,
  FulfillmentLog,
  Game,
  Order,
  OrderTrackingProjection,
  PaymentSettings,
  SupplierApiSettings,
  SupportTicket,
  TopUpPackage,
  UsedTrxRecord,
  UserProfile,
  WalletTransaction,
} from '@/types';
import {
  DEFAULT_COUPONS,
  DEFAULT_GAMES,
  DEFAULT_PACKAGES,
  DEFAULT_PAYMENT_SETTINGS,
  DEFAULT_SUPPLIER_SETTINGS,
} from '@/lib/seed-data';

// ============================================================================
// IN-MEMORY FALLBACK STORE (Used ONLY when Firebase Admin .env is not set yet)
// Mirrors Firestore collections so local evaluation works out-of-the-box,
// while production & Firebase-connected runs use Cloud Firestore exclusively.
// ============================================================================

interface DemoDatabase {
  users: Map<string, UserProfile>;
  games: Map<string, Game>;
  packages: Map<string, TopUpPackage>;
  coupons: Map<string, Coupon>;
  orders: Map<string, Order>;
  orderTracking: Map<string, OrderTrackingProjection>;
  usedTrxIds: Map<string, UsedTrxRecord>;
  walletTransactions: Map<string, WalletTransaction>;
  fulfillmentLogs: Map<string, FulfillmentLog>;
  supportTickets: Map<string, SupportTicket>;
  paymentSettings: PaymentSettings;
  supplierSettings: SupplierApiSettings;
}

const globalForDemo = globalThis as unknown as { __onionDemoDb?: DemoDatabase };

export function getDemoStore(): DemoDatabase {
  if (!globalForDemo.__onionDemoDb) {
    const games = new Map<string, Game>();
    for (const g of DEFAULT_GAMES) games.set(g.id, { ...g });

    const packages = new Map<string, TopUpPackage>();
    for (const p of DEFAULT_PACKAGES) packages.set(p.id, { ...p });

    const coupons = new Map<string, Coupon>();
    for (const c of DEFAULT_COUPONS) coupons.set(c.code, { ...c });

    globalForDemo.__onionDemoDb = {
      users: new Map(),
      games,
      packages,
      coupons,
      orders: new Map(),
      orderTracking: new Map(),
      usedTrxIds: new Map(),
      walletTransactions: new Map(),
      fulfillmentLogs: new Map(),
      supportTickets: new Map(),
      paymentSettings: structuredClone(DEFAULT_PAYMENT_SETTINGS),
      supplierSettings: structuredClone(DEFAULT_SUPPLIER_SETTINGS),
    };
  }
  return globalForDemo.__onionDemoDb;
}
