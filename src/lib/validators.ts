import { z } from 'zod';

// Player UID Lookup Validation
export const uidLookupSchema = z.object({
  gameSlug: z.string().trim().min(2).max(60),
  playerUid: z
    .string()
    .trim()
    .min(3, 'Player UID must be at least 3 characters')
    .max(40, 'Player UID cannot exceed 40 characters')
    .regex(/^[A-Za-z0-9#_.\-\s]+$/, 'Player UID contains invalid characters'),
  zoneId: z
    .string()
    .trim()
    .max(30, 'Zone/Server ID cannot exceed 30 characters')
    .optional()
    .default(''),
});

// Transaction ID format validation (bKash/Nagad/Rocket/Bank TrxID)
export const trxIdRegex = /^[A-Za-z0-9_-]{6,28}$/;

// Bangladeshi / International phone validation
export const phoneRegex = /^[+0-9][0-9\s-]{8,17}$/;

// Checkout Order Creation Schema
export const createOrderSchema = z
  .object({
    gameId: z.string().trim().min(1).max(80),
    gameSlug: z.string().trim().min(2).max(80),
    packageId: z.string().trim().min(1).max(80),
    playerUid: z
      .string()
      .trim()
      .min(3, 'Enter a valid Player UID')
      .max(40, 'Player UID is too long')
      .regex(/^[A-Za-z0-9#_.\-\s]+$/, 'Invalid characters in Player UID'),
    zoneId: z.string().trim().max(30).optional().default(''),
    verifiedPlayerName: z.string().trim().max(80).optional().default(''),
    customerEmail: z.string().trim().email('Please provide a valid email for delivery receipt'),
    customerPhone: z
      .string()
      .trim()
      .regex(phoneRegex, 'Enter a valid phone number (e.g., 017XXXXXXXX)')
      .optional()
      .or(z.literal(''))
      .default(''),
    currency: z.enum(['BDT', 'USD']).default('BDT'),
    paymentMethod: z.enum(['wallet', 'bkash', 'nagad', 'rocket', 'bank']),
    paymentMode: z.enum([
      'wallet',
      'automated_gateway',
      'manual_trx',
      'bank_transfer',
    ]),
    couponCode: z.string().trim().max(30).optional().nullable(),
    trxId: z.string().trim().max(32).optional().nullable(),
    senderNumber: z.string().trim().max(22).optional().nullable(),
    bankName: z.string().trim().max(80).optional().nullable(),
    bankReference: z.string().trim().max(40).optional().nullable(),
    receiptUrl: z.string().trim().url().max(600).optional().nullable(),
  })
  .superRefine((val, ctx) => {
    if (val.paymentMode === 'manual_trx') {
      if (!val.trxId || !trxIdRegex.test(val.trxId.trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['trxId'],
          message: 'Valid Transaction ID (6-28 alphanumeric characters) is required',
        });
      }
      if (!val.senderNumber || !phoneRegex.test(val.senderNumber.trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['senderNumber'],
          message: 'Valid sender bKash/Nagad/Rocket number is required',
        });
      }
    }

    if (val.paymentMode === 'bank_transfer') {
      if (!val.bankReference || val.bankReference.trim().length < 4) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['bankReference'],
          message: 'Bank transfer reference / TrxID (min 4 characters) is required',
        });
      }
      if (!val.bankName || val.bankName.trim().length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['bankName'],
          message: 'Bank name is required',
        });
      }
    }
  });

// Wallet Add Money Schema
export const walletDepositSchema = z
  .object({
    amountBdt: z
      .number()
      .min(50, 'Minimum wallet deposit is ৳50')
      .max(100000, 'Maximum single deposit is ৳100,000'),
    paymentMethod: z.enum(['bkash', 'nagad', 'rocket', 'bank']),
    paymentMode: z.enum(['automated_gateway', 'manual_trx', 'bank_transfer']),
    trxId: z.string().trim().max(32).optional().nullable(),
    senderNumber: z.string().trim().max(22).optional().nullable(),
    bankName: z.string().trim().max(80).optional().nullable(),
    bankReference: z.string().trim().max(40).optional().nullable(),
    receiptUrl: z.string().trim().url().max(600).optional().nullable(),
  })
  .superRefine((val, ctx) => {
    if (val.paymentMode === 'manual_trx') {
      if (!val.trxId || !trxIdRegex.test(val.trxId.trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['trxId'],
          message: 'Enter a valid Transaction ID (TrxID)',
        });
      }
      if (!val.senderNumber || !phoneRegex.test(val.senderNumber.trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['senderNumber'],
          message: 'Enter your sender mobile wallet number',
        });
      }
    }
    if (val.paymentMode === 'bank_transfer') {
      if (!val.bankReference || val.bankReference.trim().length < 4) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['bankReference'],
          message: 'Enter your bank transfer reference number',
        });
      }
    }
  });

// Coupon Validation Schema
export const couponValidateSchema = z.object({
  code: z.string().trim().min(2).max(30),
  gameSlug: z.string().trim().optional(),
  subtotalBdt: z.number().positive(),
});

// Track Order Lookup Schema
export const trackOrderLookupSchema = z.object({
  query: z
    .string()
    .trim()
    .min(4, 'Enter an Order ID (OTU-...) or Transaction ID')
    .max(50),
});

// Payment Webhook Payload Schema
export const paymentWebhookSchema = z.object({
  provider: z.enum(['uddoktapay', 'sslcommerz', 'bkash', 'nagad', 'rocket', 'onion_sandbox']),
  targetType: z.enum(['order', 'wallet_deposit']).default('order'),
  referenceId: z.string().trim().min(3).max(80), // orderId or walletTxId
  invoiceId: z.string().trim().min(3).max(100),
  trxId: z.string().trim().min(4).max(40),
  paymentMethod: z.enum(['bkash', 'nagad', 'rocket', 'bank']),
  senderNumber: z.string().trim().max(30).optional().nullable(),
  amountBdt: z.number().positive(),
  status: z.enum(['COMPLETED', 'FAILED', 'CANCELLED']),
  signature: z.string().trim().min(8),
});

// Support Ticket Schema
export const createTicketSchema = z.object({
  subject: z.string().trim().min(4).max(150),
  orderId: z.string().trim().max(60).optional().default(''),
  category: z.enum(['order_delay', 'payment_issue', 'wrong_uid', 'wallet', 'general']),
  priority: z.enum(['normal', 'high', 'urgent']).default('normal'),
  message: z.string().trim().min(10).max(2000),
});
