# Onion Top Up — 24/7 Automated Gaming Top-Up Platform

**Official Super Admin & Support Email:** `blanchonokreksk@gmail.com`

**Onion Top Up** is a complete, production-ready automated digital gaming top-up website built with **Next.js (App Router), React, TypeScript, Tailwind CSS, Framer Motion, and Firebase (Authentication, Cloud Firestore, Firebase Storage, Firebase Admin SDK & Cloud Functions V2)**.

Gamers in Bangladesh and globally can instantly purchase in-game currencies (Free Fire Diamonds, PUBG Mobile UC, Mobile Legends Diamonds, VALORANT VP, CODM CP, Genshin Impact Crystals, Clash of Clans Gems, EA Sports FC Mobile Points) and digital gift vouchers (Steam Wallet, Google Play) with **bKash, Nagad, Rocket, Bank Transfer/Card, and 1-Click Onion Wallet**.

---

## 1. Project Folder Structure

```text
onion-top-up/
├── .env.example                     # Complete environment template (Firebase, Gateways, SMTP)
├── firebase.json                    # Firebase CLI configuration (Firestore, Storage, Functions)
├── firestore.indexes.json           # Composite Firestore indexes for high-speed queries
├── firestore.rules                  # Hardened Firestore RBAC & anti-tampering Security Rules
├── storage.rules                    # Firebase Storage Security Rules (game assets & bank receipts)
├── next.config.ts                   # Next.js configuration & remote image hosts
├── tailwind.config.ts               # Modern Orange (#FF6B00) & Dark Charcoal (#0B0D12) gaming theme
├── package.json                     # Dependencies & scripts (`dev`, `build`, `seed`, `typecheck`)
├── scripts/
│   └── seed-firestore.ts            # Executable CLI seed script (`npm run seed`)
├── functions/                       # Firebase Cloud Functions V2 companion codebase
│   ├── package.json
│   ├── tsconfig.json
│   └── src/index.ts                 # Auth blocking super_admin claims + backup fulfillment trigger
└── src/
    ├── types/index.ts               # Complete TypeScript interfaces for all Firestore collections
    ├── context/AppProviders.tsx     # Auth, Real-Time Wallet listener, BDT/USD currency & Dark/Light theme
    ├── lib/
    │   ├── utils.ts                 # Price conversion, Order ID generator, UID masker, TrxID normalizer
    │   ├── rate-limit.ts            # Sliding-window IP rate limiter for login, UID lookup & checkout
    │   ├── validators.ts            # Strict server-side Zod schemas for orders, deposits & webhooks
    │   ├── seed-data.ts             # Default games, 47 packages, coupons, bKash/Nagad/Rocket/Bank configs
    │   ├── firebase/
    │   │   ├── client.ts            # Modular Firebase Web SDK v11+ (Auth, Firestore, Storage)
    │   │   └── admin.ts             # Server-side Firebase Admin SDK & JWT Bearer verifier
    │   └── services/
    │       ├── catalog.ts           # Server catalog queries & promo discount rule evaluator
    │       ├── payment-gateway.ts   # UddoktaPay, SSLCommerz & HMAC-signed interactive gateway engine
    │       ├── fulfillment.ts       # Automated supplier fulfillment, idempotency, logging & auto-refund
    │       ├── notifications.ts     # Nodemailer SMTP / Resend email alerts for blanchonokreksk@gmail.com
    │       └── local-demo-store.ts  # Out-of-the-box local fallback before .env.local is populated
    ├── components/
    │   ├── layout/                  # AnnouncementBar, Sticky Navbar, Logo, Footer, FloatingSupportButton
    │   ├── home/HeroSection.tsx     # Hero CTA, trust badges & live automated delivery HUD
    │   ├── games/                   # GameCard & filterable GameCatalogSection
    │   ├── topup/GameTopUpClient.tsx# Complete 4-Step Game Top-Up Checkout + Mobile Sticky Checkout Bar
    │   └── promotions/              # Live Flash Sales countdown & copyable promo cards
    └── app/
        ├── layout.tsx               # Root layout (Space Grotesk + Inter fonts, SEO metadata)
        ├── page.tsx                 # Landing page
        ├── games/page.tsx           # All Games & Vouchers catalog
        ├── topup/[slug]/page.tsx    # Dynamic SEO Game Top-Up pages (e.g., /topup/free-fire)
        ├── payment/gateway/page.tsx # Interactive Automated Gateway Checkout handler
        ├── track-order/page.tsx     # Real-Time Order Tracker (`onSnapshot` + downloadable HTML invoice)
        ├── login/page.tsx           # Email/Password & Google Sign-In
        ├── register/page.tsx        # Gamer Registration
        ├── dashboard/page.tsx       # User Dashboard (Onion Wallet, Add Money, Orders, Tickets, Profile)
        ├── admin/page.tsx           # Super Admin Control Center (restricted to blanchonokreksk@gmail.com)
        ├── promotions/page.tsx      # Promotions & Flash Sales
        ├── how-to-buy/page.tsx      # Step-by-step bKash, Nagad, Rocket, Bank & Wallet guide
        ├── faq/page.tsx             # Searchable FAQ accordion
        ├── support/page.tsx         # 24/7 Support & Contact page
        ├── terms/page.tsx           # Terms of Service
        ├── privacy/page.tsx         # Privacy Policy
        ├── refund-policy/page.tsx   # Automated Refund Policy
        ├── not-found.tsx            # Custom 404 page
        ├── sitemap.ts               # Dynamic sitemap.xml
        ├── robots.ts                # Dynamic robots.txt
        └── api/                     # Backend Next.js API Routes (Auth RBAC, UID Lookup, Orders, Webhooks, Wallet, Tickets, Admin)
```

---

## 2. Firestore Collection Schemas

| Collection | Doc ID | Purpose & Key Fields |
| --- | --- | --- |
| `users/{uid}` | Firebase Auth `uid` | `email`, `displayName`, `phone`, `role` (`user` \| `admin` \| `super_admin`), `walletBalanceBdt`, `preferredCurrency` (`BDT` \| `USD`), `totalOrders`, `totalSpentBdt`, `isBanned` |
| `games/{gameId}` | Slug (e.g. `free-fire`) | `slug`, `title`, `publisher`, `category` (`mobile` \| `pc` \| `gift_cards`), `currencyName`, `startingPriceBdt`, `startingPriceUsd`, `requiresZoneId`, `serverOptions`, `instantDelivery`, `active`, `seoTitle`, `seoDescription` |
| `packages/{pkgId}` | Package SKU ID | `gameId`, `gameSlug`, `name`, `amount`, `bonusText`, `priceBdt`, `priceUsd`, `originalPriceBdt`, `supplierSku`, `stock`, `bestValue`, `popular`, `active`, `sortOrder` |
| `orders/{orderId}` | `OTU-YYYYMMDD-XXXXXX` | Authoritative private order record: `userId`, `customerEmail`, `playerUid`, `zoneId`, `verifiedPlayerName`, `totalBdt`, `totalUsd`, `paymentMethod` (`wallet` \| `bkash` \| `nagad` \| `rocket` \| `bank`), `paymentMode`, `paymentStatus`, `orderStatus`, `trxId`, `receiptUrl`, `fulfillment` (`voucherCode`, `idempotencyKey`, `attempts`), `statusHistory`, `refundedToWallet` |
| `order_tracking/{orderId}` | Matches `orderId` | Sanitized PII-free real-time projection subscribed via `onSnapshot` on `/track-order` (`maskedPlayerUid`, `orderStatus`, `paymentStatus`, `statusHistory`) |
| `used_trx_ids/{trxId}` | Normalized uppercase `TrxID` | Atomic anti-replay lock preventing duplicate bKash/Nagad/Rocket/Bank Transaction IDs across orders and wallet deposits |
| `wallet_transactions/{txId}` | Auto ID | Atomic wallet ledger: `userId`, `type` (`deposit` \| `purchase` \| `refund` \| `admin_adjustment`), `amountBdt`, `balanceBeforeBdt`, `balanceAfterBdt`, `status`, `paymentMethod`, `trxId`, `receiptUrl` |
| `coupons/{code}` | Uppercase promo code | `code`, `title`, `discountType` (`percentage` \| `flat`), `discountValue`, `minOrderBdt`, `maxDiscountBdt`, `usageLimit`, `usedCount`, `applicableGames`, `isFlashSale`, `expiresAt`, `active` |
| `settings/payment_methods` | `payment_methods` | Dynamic public payment configuration: `usdToBdtRate`, `walletEnabled`, and `bkash` / `nagad` / `rocket` / `bank` toggles (`automated` \| `manual` \| `both`), merchant numbers & bank accounts |
| `settings/supplier_api` | `supplier_api` | Admin-only automated fulfillment config: `baseUrl`, `autoFulfillEnabled`, `autoRetryLimit`, `autoRefundOnFailure`, `timeoutMs`, `simulationMode` |
| `fulfillment_logs/{logId}` | Auto ID | Supplier HTTP audit trail (`orderNumber`, `idempotencyKey`, `supplierSku`, `httpStatus`, `durationMs`, `requestPayload`, `responsePayload`) |
| `support_tickets/{ticketId}` | Auto ID | Order-linked customer support threads (`userId`, `subject`, `orderId`, `category`, `status`, `messages[]`) |

---

## 3. Step-by-Step Firebase Setup (`blanchonokreksk@gmail.com`)

### Step 1: Create the Firebase Project
1. Sign in to the [Firebase Console](https://console.firebase.google.com/) using **`blanchonokreksk@gmail.com`**.
2. Click **Create a project** → Name it **`onion-top-up`** → Continue and create the project.
3. Inside **Project Overview**, click the **Web (`</>`)** icon to register a web app named `Onion Top Up Web`. Copy the `firebaseConfig` values for `.env.local`.

### Step 2: Enable Authentication, Firestore & Storage
1. **Authentication**:
   - Open **Build → Authentication → Get started → Sign-in method**.
   - Enable **Email/Password**.
   - Enable **Google** (set Project Support Email to `blanchonokreksk@gmail.com`).
   - Under **Authentication → Settings → Authorized domains**, ensure `localhost` and your production Vercel/custom domain are listed (without `http://` or port numbers).
2. **Cloud Firestore**:
   - Open **Build → Firestore Database → Create database** → Choose your nearest region (e.g., `asia-south1` Mumbai or `asia-southeast1` Singapore) → Start in **Production mode**.
3. **Firebase Storage**:
   - Open **Build → Storage → Get started** → Provision default bucket in the same region for game banners and bank receipt uploads.
4. **Service Account Key (Admin SDK)**:
   - Go to **Project Settings (gear icon) → Service accounts → Generate new private key**.
   - Open the downloaded JSON and copy `project_id`, `client_email`, and `private_key` into `.env.local`.

### Step 3: Configure `.env.local`
Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
cp .env.example .env.local
```

Key variables in `.env.local`:
- `NEXT_PUBLIC_FIREBASE_*` — Web App config values from Step 1.
- `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` — Admin SDK credentials from Step 2.
- `UDDOKTAPAY_API_KEY` / `SSLCOMMERZ_STORE_ID` — Optional live gateway credentials (when empty, Onion Top Up automatically uses its built-in HMAC-signed interactive gateway simulator so automated bKash/Nagad/Rocket/Bank checkout works immediately!).
- `SMTP_USER=blanchonokreksk@gmail.com` and `SMTP_PASS=<16-char-Google-App-Password>` — For automated order confirmation, delivery, and admin verification emails.

### Step 4: Deploy Security Rules & Seed Initial Data
```bash
# 1. Authenticate Firebase CLI under blanchonokreksk@gmail.com
npx -y firebase-tools@latest login
npx -y firebase-tools@latest use <your-firebase-project-id>

# 2. Deploy Firestore Rules, Composite Indexes & Storage Rules
npx -y firebase-tools@latest deploy --only firestore:rules,firestore:indexes,storage

# 3. Seed sample games, 47 packages, coupons & bKash/Nagad/Rocket/Bank configs
npm run seed
```
*(Tip: You can also seed or re-sync Firestore in one click from `/admin` → **Seed Firestore Now** once signed in as `blanchonokreksk@gmail.com`!)*

---

## 4. Running Locally & Deploying to Production

### Local Development
```bash
npm install
npm run dev
```
Open `http://localhost:3000`.
- Sign up or sign in with **`blanchonokreksk@gmail.com`** (via Google Sign-In or Email/Password) — our `/api/auth/sync` endpoint and Firebase Auth triggers automatically assign `role: "super_admin"` and unlock `/admin`!

### Deploying to Vercel (Recommended for Next.js App Router)
1. Push this repository to GitHub or run `npx vercel`.
2. In **Vercel Project Settings → Environment Variables**, add all variables from `.env.local` (set `NEXT_PUBLIC_APP_URL` to your production HTTPS domain, e.g., `https://oniontopup.com`).
3. Add your Vercel domain to **Firebase Console → Authentication → Settings → Authorized domains**.
4. Deploy with `npx vercel --prod`.
