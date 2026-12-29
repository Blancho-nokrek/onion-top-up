// ============================================================================
// ONION TOP UP - COMPLETE FIRESTORE & APPLICATION TYPE DEFINITIONS
// ============================================================================

export type CurrencyCode = 'BDT' | 'USD';
export type UserRole = 'user' | 'admin' | 'super_admin';
export type GameCategory = 'mobile' | 'pc' | 'gift_cards';
export type PaymentMethodId = 'wallet' | 'bkash' | 'nagad' | 'rocket' | 'bank';
export type PaymentConfigMode = 'automated' | 'manual' | 'both';
export type PaymentExecutionMode =
  | 'wallet'
  | 'automated_gateway'
  | 'manual_trx'
  | 'bank_transfer';

export type PaymentStatus =
  | 'pending'
  | 'verifying'
  | 'paid'
  | 'failed'
  | 'refunded';

export type OrderStatus =
  | 'pending_payment'
  | 'verifying'
  | 'processing'
  | 'delivered'
  | 'failed'
  | 'refunded';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  phone: string;
  role: UserRole;
  walletBalanceBdt: number;
  preferredCurrency: CurrencyCode;
  totalOrders: number;
  totalSpentBdt: number;
  isBanned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Game {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  publisher: string;
  category: GameCategory;
  currencyName: string;
  iconEmoji: string;
  iconUrl: string;
  bannerUrl: string;
  accentFrom: string;
  accentTo: string;
  startingPriceBdt: number;
  startingPriceUsd: number;
  requiresZoneId: boolean;
  uidLabel: string;
  uidPlaceholder: string;
  zoneLabel?: string;
  zonePlaceholder?: string;
  serverOptions?: string[];
  uidHelpText: string;
  instantDelivery: boolean;
  featured: boolean;
  popularRank: number;
  rating: number;
  reviewsCount: number;
  active: boolean;
  seoTitle: string;
  seoDescription: string;
  howToTopUp: string[];
  createdAt: string;
  updatedAt: string;
}

export interface TopUpPackage {
  id: string;
  gameId: string;
  gameSlug: string;
  name: string;
  amount: number;
  bonusText?: string;
  priceBdt: number;
  priceUsd: number;
  originalPriceBdt?: number;
  supplierSku: string;
  stock: number | null; // null = unlimited stock
  bestValue: boolean;
  popular: boolean;
  active: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface OrderStatusEvent {
  status: OrderStatus;
  note: string;
  timestamp: string;
  actor: 'system' | 'customer' | 'admin' | 'gateway' | 'supplier';
}

export interface FulfillmentInfo {
  attempts: number;
  lastAttemptAt?: string;
  supplierOrderId?: string;
  voucherCode?: string;
  idempotencyKey: string;
  error?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string | null;
  customerEmail: string;
  customerPhone: string;
  gameId: string;
  gameSlug: string;
  gameTitle: string;
  packageId: string;
  packageName: string;
  supplierSku: string;
  playerUid: string;
  zoneId: string;
  verifiedPlayerName: string;
  currency: CurrencyCode;
  exchangeRate: number;
  subtotalBdt: number;
  discountBdt: number;
  gatewayFeeBdt: number;
  totalBdt: number;
  totalUsd: number;
  couponCode: string | null;
  paymentMethod: PaymentMethodId;
  paymentMode: PaymentExecutionMode;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  trxId: string | null;
  senderNumber: string | null;
  bankName: string | null;
  bankReference: string | null;
  receiptUrl: string | null;
  gatewayInvoiceId: string | null;
  gatewayPaymentUrl: string | null;
  fulfillment: FulfillmentInfo;
  statusHistory: OrderStatusEvent[];
  refundedToWallet: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OrderTrackingProjection {
  id: string;
  orderNumber: string;
  gameSlug: string;
  gameTitle: string;
  packageName: string;
  maskedPlayerUid: string;
  verifiedPlayerName: string;
  paymentMethod: PaymentMethodId;
  paymentMode: PaymentExecutionMode;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  totalBdt: number;
  totalUsd: number;
  currency: CurrencyCode;
  hasVoucherCode: boolean;
  refundedToWallet: boolean;
  statusHistory: OrderStatusEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface UsedTrxRecord {
  trxId: string;
  type: 'order' | 'wallet_deposit';
  referenceId: string;
  userId: string | null;
  paymentMethod: PaymentMethodId;
  amountBdt: number;
  createdAt: string;
}

export type WalletTxType = 'deposit' | 'purchase' | 'refund' | 'admin_adjustment';
export type WalletTxStatus = 'pending' | 'verifying' | 'completed' | 'rejected';

export interface WalletTransaction {
  id: string;
  userId: string;
  userEmail: string;
  type: WalletTxType;
  amountBdt: number;
  balanceBeforeBdt: number;
  balanceAfterBdt: number;
  status: WalletTxStatus;
  paymentMethod: PaymentMethodId | 'system';
  paymentMode?: PaymentExecutionMode;
  trxId: string | null;
  senderNumber: string | null;
  bankName: string | null;
  bankReference: string | null;
  receiptUrl: string | null;
  gatewayInvoiceId?: string | null;
  relatedOrderId: string | null;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface Coupon {
  code: string;
  title: string;
  description: string;
  discountType: 'percentage' | 'flat';
  discountValue: number;
  minOrderBdt: number;
  maxDiscountBdt: number | null;
  usageLimit: number;
  usedCount: number;
  applicableGames: string[]; // empty = all games
  isFlashSale: boolean;
  badgeText?: string;
  expiresAt: string;
  active: boolean;
  createdAt: string;
}

export interface BankAccountDetail {
  id: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  branchName: string;
  routingNumber: string;
  swiftCode?: string;
}

export interface MobileWalletMethodConfig {
  enabled: boolean;
  label: string;
  mode: PaymentConfigMode;
  accountType: 'Merchant' | 'Personal' | 'Agent';
  merchantNumber: string;
  personalNumber: string;
  gatewayProvider: 'uddoktapay' | 'sslcommerz' | 'official_api';
  feePercent: number;
  instructions: string[];
}

export interface BankMethodConfig {
  enabled: boolean;
  label: string;
  mode: PaymentConfigMode;
  gatewayProvider: 'sslcommerz' | 'uddoktapay';
  feePercent: number;
  requireReceiptUpload: boolean;
  bankAccounts: BankAccountDetail[];
  instructions: string[];
}

export interface PaymentSettings {
  usdToBdtRate: number;
  walletEnabled: boolean;
  bkash: MobileWalletMethodConfig;
  nagad: MobileWalletMethodConfig;
  rocket: MobileWalletMethodConfig;
  bank: BankMethodConfig;
  updatedAt: string;
  updatedBy: string;
}

export interface SupplierApiSettings {
  providerName: string;
  baseUrl: string;
  webhookUrl: string;
  apiKeyHint: string;
  autoFulfillEnabled: boolean;
  autoRetryLimit: number;
  autoRefundOnFailure: boolean;
  timeoutMs: number;
  simulationMode: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface FulfillmentLog {
  id: string;
  orderId: string;
  orderNumber: string;
  idempotencyKey: string;
  supplierSku: string;
  playerUid: string;
  zoneId: string;
  attemptNumber: number;
  httpStatus: number;
  success: boolean;
  durationMs: number;
  requestPayload: Record<string, unknown>;
  responsePayload: Record<string, unknown>;
  createdAt: string;
}

export interface SupportTicketMessage {
  id: string;
  senderRole: 'user' | 'admin';
  senderEmail: string;
  senderName: string;
  message: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  subject: string;
  orderId: string;
  category: 'order_delay' | 'payment_issue' | 'wrong_uid' | 'wallet' | 'general';
  status: 'open' | 'in_progress' | 'resolved';
  priority: 'normal' | 'high' | 'urgent';
  messages: SupportTicketMessage[];
  createdAt: string;
  updatedAt: string;
}
