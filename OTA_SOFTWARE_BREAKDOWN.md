# OTA Software Breakdown
**Version 1.2** (see the changelog at the end)
### South East Nigeria hotel booking platform (Enugu first)

Build brief for developers and AI coding assistants. It replaces `OTA_BUILD_SPEC.md` where the two differ. This version adds the South East focus, the fee and tax rules (guest-paid processing fees, a non-refundable booking fee, no platform cancellation fee), event room blocks, the tourism content module and a ticketed build order.

---

## 0. How to use this document

1. Read sections 1 to 3 once. They define what is being built and the rules that must never be broken.
2. Build in the order of section 19 (phases and tickets). Each ticket has acceptance criteria.
3. The money logic (section 7) and the availability logic (section 8) are the heart of the system. Build and test them before any booking, checkout or guest-facing UI. Foundation and hotel-setup screens (phases 0 and 1) come earlier because they only configure data.
4. Anything marked **VERIFY** depends on a third party (Google, Paystack, tax law). Confirm it against their current official documentation before coding it. Do not rely on this document for exact third-party API shapes.
5. Where this document says "decision", see section 20 and decide before building that part.

### Rules for AI coding assistants

- Money is always an integer in **kobo**. Never use floats for money. Rates (commission, VAT, fee percentages) are integer **basis points** (1000 = 10%, 750 = 7.5%).
- Dates for stays are plain `DATE` values in `Africa/Lagos`. Never store a stay date as a timestamp.
- All prices come from one function: `packages/pricing`. Never calculate a price anywhere else.
- Every inventory change happens in a database transaction with row locks.
- Payments are confirmed only by a server-verified provider event: a signed webhook, or our own server-to-server verify call (the verify job). Never by the browser redirect. All handlers must be idempotent.
- Every query on hotel data is scoped by `hotelId` and the user's role.
- Write the test first for pricing, cancellations, holds and webhooks.

---

## 1. Product definition

### 1.1 What we are building

A hotel booking marketplace (OTA) for the South East of Nigeria.

- Guests search hotels by city and dates, compare on a map, pay online and receive confirmation.
- Hotels manage rooms, rates and availability in a simple dashboard (the "extranet").
- The company earns 10% commission on completed stays, a guest booking fee (kept even when a booking is cancelled) and hotel setup, subscription and featured-listing fees. There is **no platform cancellation fee**.
- Taxes are added on top of the guest's price and passed on. They are not company revenue.
- Hotel rates are sent to Google so the platform's price appears on the hotel's Google Maps/Search listing (free booking links) and links to the booking page.
- A tourism content engine (city guides, itineraries, events calendar) supports social media promotion and search traffic.

### 1.2 Launch scope

| Item | Decision |
|---|---|
| Geography | South East only: Enugu, Anambra, Imo, Abia, Ebonyi. **Enugu is live first.** Other cities are seeded but flagged `isLive = false` (they show "coming soon" and collect hotel and guest interest) |
| Currency | NGN only (charge in naira). Optional display-only conversion to USD/GBP for diaspora guests |
| Platforms | Responsive web (mobile first). PWA later. No native apps in v1 |
| Languages | English |
| Launch target | 20 to 30 Enugu hotels |

### 1.3 Roles

| Role | Description |
|---|---|
| Guest | Books rooms. Guest checkout (no account) is supported. Accounts are optional |
| Hotel staff | Manages one or more hotels' rooms, rates, calendar and bookings |
| Hotel owner | Staff plus payout details, invoices and staff invitations |
| Support | Can view and change bookings, contact guests and hotels |
| Admin | Everything: approvals, commissions, payouts, finance, content, Google tools |
| Content editor | Manages guides, places and events only |

### 1.4 Out of scope for v1

Flights, car hire, packages, native apps, multi-currency charging, a full channel manager (Booking.com/Expedia sync), loyalty points, and automated bank payouts (manual payout files first).

---

## 2. Business rules the software must enforce

All values below live in a `Setting` table (admin-editable) with these defaults. Code reads them through one config loader and never hard-codes them.

| Key | Default | Meaning |
|---|---|---|
| `commission.rate` | `0.10` | Commission on the room subtotal (excluding tax) of completed stays. Per-hotel override allowed |
| `fee.guestBooking.kobo` | `150000` | Guest booking fee per completed booking (₦1,500), shown inside the guest's total |
| `tax.vat.rate` | `0.075` | VAT added to the guest's price. **VERIFY** current rate with an accountant |
| `tax.state.rate` | `0` | Other state/local tax on the room price, if one applies |
| `tax.vatOnCommission` | `true` | Charge the hotel VAT on top of the commission (recoverable by VAT-registered hotels). Confirmed: the company is VAT-registered |
| `fee.processing.rateBps` | `150` | Payment processing fee percentage charged to the guest (1.5%, Paystack local cards, **VERIFY**) |
| `fee.processing.flat.kobo` | `10000` | Flat part of the processing fee (₦100) |
| `fee.processing.cap.kobo` | `200000` | Maximum processing fee per transaction (₦2,000) |
| `fx.ngnPerUsd.kobo` | unset | Display-only approximate rate: kobo per US$1 (133000 means ₦1,330). Admin-set, or refreshed by a job (provider **VERIFY**). The site hides the line if unset or older than 7 days |
| `fx.ngnPerGbp.kobo` | unset | Same, for the pound |
| `hold.minutes` | `15` | How long inventory is held while the guest pays |
| `booking.maxTotal.kobo` | `2000000000` | Largest single booking total (₦20,000,000). Bigger groups use event blocks (confirmed) |
| `support.refundLimit.kobo` | `20000000` | Largest refund a `SUPPORT` user may issue (₦200,000). Larger refunds need an `ADMIN` |
| `feature.payAtHotel` | `false` | `DEPOSIT` and `PAY_AT_HOTEL` pay modes are rejected. v1 is full prepayment only (confirmed) |
| `payout.delayDays` | `3` | Days after check-out when a hotel is paid |
| `payment.passFeesToGuest` | `true` | The guest pays payment processing fees as a separate line (confirmed) |
| `price.displayMode` | `TAX_INCLUSIVE` | Whether guest-facing prices include taxes and fees |
| `hotel.setupFee.kobo` | `5000000` | One-time setup fee per hotel (₦50,000), invoiced |
| `plan.pro.monthly.kobo` | `2000000` | Pro plan (₦20,000 a month) |
| `featured.monthly.kobo` | `4000000` | Featured listing (₦40,000 a month) |

Rates are shown as decimals above for readability. In the `Setting` table and in code they are stored as **basis points**, which are integers: 10% = `1000`, 7.5% = `750`, 5% = `500`.

### Rules in plain words

1. The **room subtotal** is the hotel's price **before tax** (hotels enter prices before tax). Commission is 10% of it, earned only when a stay is **completed**.
2. The guest pays: room subtotal + VAT on the room + guest booking fee + VAT on the booking fee + the payment processing fee.
3. The company is VAT-registered. It charges VAT on its guest booking fee (to the guest) and on its commission (to the hotel, on top, deducted from the hotel's payout). Taxes are collected and recorded as liabilities (`VAT_PAYABLE`) or passed to the hotel. They are never revenue.
4. **Payment processing fee:** added to the guest's total as its own line, calculated so that what we receive after the provider's fee equals the price before the fee (local-card formula, section 7.1). It is a pass-through, never revenue. International cards cost more; the shortfall is absorbed by the platform (decision 16, proposed default).
5. **There is no platform cancellation fee.** When a guest cancels, the platform keeps the booking fee with its VAT and the processing fee (both non-refundable) and the hotel keeps its own policy penalty with tax. Everything else is refunded. No commission is earned on cancelled bookings or on penalties.
6. What is kept on a guest cancellation can never exceed what the guest paid. This holds by construction because the hotel penalty is at most the room subtotal and tax.
7. **Cancellations by the hotel or the platform** (`cancelledBy` = `HOTEL`, `PLATFORM` or `SYSTEM`) refund the guest in full, including the booking fee and the processing fee. The platform charges the hotel no fee (decision 13). The provider keeps its fee, so that cost is a platform expense.
8. **No-show** is treated as a cancellation at time zero using the last rule of the rate plan's policy. The booking fee and processing fee are kept (decision 12).
9. **v1 is full prepayment only.** `DEPOSIT` and `PAY_AT_HOTEL` exist in the schema but the API rejects them while `feature.payAtHotel` is `false`.
10. **One price, locked at hold time.** The quote is stored on the booking when the hold is created. Nothing is re-priced later. Confirmation only checks that the amount paid equals the stored total.
11. There is no service charge or state tax in v1 (`tax.state.rate` = 0). The setting exists so one can be added.
12. **Currency:** guests are always charged in naira. The site may show approximate US dollar and pound prices for reference (see `fx.*` settings). They are never charged and never sent to Google.
13. Company income tax is not passed to guests. It is outside the software.
14. **Payouts:** 3 days after check-out (`payout.delayDays`), by a bank transfer file that an admin uploads manually. Hotel payout = room subtotal + room tax - commission - VAT on commission.

---

## 3. Architecture and stack

### 3.1 Stack

| Layer | Choice |
|---|---|
| Language | TypeScript everywhere |
| Web framework | Next.js (App Router) for guest site, extranet, admin and API route handlers |
| UI | Tailwind CSS + shadcn/ui |
| Database | PostgreSQL 16 |
| ORM | Prisma (raw SQL for availability, search and reports) |
| Queue/cache | Redis + BullMQ |
| Auth | Auth.js (email + password, magic link, Google sign-in for guests). Credentials login uses JWT sessions and OAuth/magic-link use the adapter tables in section 6 (**VERIFY** against the current Auth.js documentation). Role-based access control per section 5.1 |
| Payments | Paystack (primary), Flutterwave adapter (fallback) |
| Maps | Google Maps JavaScript API, Places (autocomplete), Geocoding. Fallback: Leaflet + OpenStreetMap |
| Email | Resend, Postmark or SendGrid (behind an adapter) |
| SMS | Termii or similar Nigerian provider (behind an adapter) |
| WhatsApp | WhatsApp Business Cloud API (behind an adapter) |
| Files | Cloudflare R2 (S3 compatible) behind Cloudflare CDN. `sharp` for image resizing |
| Content editor | TipTap (rich text) stored as JSON/HTML in Postgres |
| PDF | `@react-pdf/renderer` (vouchers, invoices) |
| Validation | Zod (shared by client and server) |
| Observability | Sentry, Pino logs, uptime monitor |
| Testing | Vitest, Playwright, k6 (load) |
| Hosting | VPS (flat monthly fee) running Docker Compose, Cloudflare in front (SSL Full/Strict, WAF, caching) |
| CI/CD | GitHub Actions |

### 3.2 Deployables

```
web      Next.js (guest site + extranet + admin + API)
worker   Node process running BullMQ jobs (same repo, separate entrypoint)
postgres PostgreSQL (daily encrypted backups, tested restores)
redis    Redis (queues, rate limits)
```

### 3.3 Service diagram

```
Guest/Hotel/Admin browsers
        │  HTTPS
   Cloudflare (CDN, WAF)
        │
   ┌────▼─────┐      ┌──────────┐      ┌───────────┐
   │   web    │◄────►│ Postgres │      │  Redis    │
   │ (Next.js)│      └──────────┘      └─────▲─────┘
   └────┬─────┘                              │
        │ enqueue                      ┌─────┴──────┐
        └─────────────────────────────►│   worker   │
                                       └─┬───┬───┬──┘
              Paystack ◄─────────────────┘   │   └──► Email/SMS/WhatsApp
              Google Hotel Center ◄──────────┘
```

---

## 4. Monorepo layout

Turborepo with pnpm.

```
/
├── apps/
│   ├── web/
│   │   ├── app/
│   │   │   ├── (public)/             # home, city pages, search, hotel, checkout, booking, guides, events
│   │   │   ├── extranet/             # hotel dashboard
│   │   │   ├── admin/                # admin panel
│   │   │   └── api/                  # route handlers (see section 11)
│   │   ├── components/
│   │   └── lib/                      # auth, rbac, config loader, rate limiting
│   └── worker/
│       ├── src/jobs/                 # one file per job (section 12)
│       └── src/index.ts
├── packages/
│   ├── db/                           # prisma schema, migrations, raw SQL, seed
│   ├── pricing/                      # quote(), cancellation(), tax helpers (pure functions)
│   ├── booking/                      # hold, confirm, cancel, expire (transactions)
│   ├── payments/                     # paystack adapter, flutterwave adapter, webhook verify
│   ├── ledger/                       # double-entry posting rules
│   ├── notifications/                # email/sms/whatsapp adapters + templates
│   ├── google-hotels/                # feed builders, client, mapping helpers
│   ├── content/                      # guides, places, events helpers, structured data
│   └── config/                       # eslint, tsconfig, env validation (zod)
├── docker-compose.yml
├── .github/workflows/
└── README.md
```

---

## 5. Modules

Each module lists purpose, key screens, rules and "done when".

### M1. Auth and access control
- **Purpose:** sign-in, roles, hotel-scoped permissions.
- **Screens:** sign in, sign up, forgot password, accept staff invite, profile.
- **Rules:** passwords hashed with argon2; staff accounts can have optional 2FA; every extranet query filters by the user's hotel ids; permissions follow the access matrix in section 5.1; sessions expire; rate limit login; hotel owners invite staff by email with an expiring single-use token (T-107).
- **Done when:** a staff user of hotel A cannot read or write hotel B's data (automated test).

### M2. Hotels and room setup (extranet)
- **Purpose:** hotels describe themselves and their rooms.
- **Screens:** hotel profile, photos, amenities, policies, room types, rate plans, cancellation policies.
- **Rules:** photos resized to 3 sizes and WebP at upload; coordinates required (map picker); a hotel is `DRAFT` until an admin approves it; T-102 validates profile fields only (name, address, phone, coordinates); "submit for approval" (T-106) additionally requires at least 5 photos, one room type with a rate plan, calendar data, a CAC number, a TIN and a bank account whose name matches the business (an admin checks it, or the provider's account-name lookup if available, **VERIFY**).
- **Done when:** a hotel can be fully set up on a phone in under 15 minutes.

### M3. Inventory and rates
- **Purpose:** per-day availability and prices.
- **Screens:** calendar grid by room type (month view), bulk edit sheet (date range, weekdays, price, units, stop-sell, closed to arrival/departure). CSV import is optional and moved to after the pilot.
- **Rules:** one `InventoryDay` and one `RateDay` per room type/rate plan per date; bulk edits run in a transaction and enqueue a Google rate push for changed dates; you cannot set `unitsTotal` below `unitsBooked + unitsHeld + unitsBlocked`.
- **Done when:** a hotel can update a week of rates in under 2 minutes on a phone.

### M4. Search and discovery
- **Purpose:** find available hotels by city, dates and guests.
- **Screens:** home (city picker, date picker, guests), results list + map, filters (price, stars, amenities, area, free cancellation, pay at hotel), sort.
- **Rules:** results show only live cities and `ACTIVE` hotels; the "from" price comes from the pricing package; map pins show price; results are cached for 60 seconds but the hotel page generates a fresh offer and checkout creates a fresh quote when the hold is placed (a held booking is never re-priced); approximate US dollar and pound prices are shown for reference from the `fx.*` settings (display only, labelled approximate); sponsored (featured) hotels are labelled "Featured".
- **Done when:** search for 2 adults, 2 nights returns correct availability in under 800 ms at 30 hotels.

### M5. Pricing engine
- **Purpose:** one source of truth for every price (section 7).
- **Rules:** pure functions, no database access, fully unit tested; returns every line item in kobo; the full quote and config used are saved on the booking as `pricingSnapshot`.
- **Done when:** golden test cases in section 7.4 pass and search, checkout, voucher and Google feed all call the same function.

### M6. Booking engine
- **Purpose:** hold inventory, create bookings, move through the state machine (section 8).
- **Rules:** hold and booking creation in one transaction with row locks; holds expire after `hold.minutes`; the price is locked at hold time and stored as an immutable snapshot (at confirmation only the amount paid is validated against the snapshot, nothing is re-priced); booking reference is 8 characters from an unambiguous alphabet.
- **Done when:** the 50-request concurrency test passes (section 17).

### M7. Payments and ledger
- **Purpose:** collect money, record it correctly, refund it.
- **Rules:** initialise payment server-side with the booking reference as the Paystack reference; verify webhook signature, amount, currency and reference; one `WebhookEvent` row per provider event id for idempotency; every money movement posts balanced ledger entries (section 9); a verify job that calls the provider's verify endpoint server-to-server is an authorised confirmation path (same checks as the webhook) and catches missed webhooks.
- **Done when:** a duplicate `charge.success` webhook changes nothing, and the ledger sums to zero for every booking.

### M8. Cancellations, refunds and modifications
- **Purpose:** apply the hotel's cancellation policy. The platform keeps only the booking fee and the processing fee on a guest cancellation.
- **Screens:** guest "manage booking" (by reference + email/phone), staff and admin cancel/modify screens.
- **Rules:** cancellation uses `cancellation()` from the pricing package; refund goes through the payment provider; inventory is released; cancellations by the hotel or platform refund in full with no platform fee and no hotel penalty (`cancelledBy` is stored); guest lookup, cancel and modify require verification (section 16); date changes are treated as a new quote (price difference charged or refunded) in v1.5.
- **Done when:** each policy type has a passing test and the ledger balances after cancellation.

### M9. Event room blocks (South East feature)
- **Purpose:** weddings, funerals, conferences and reunions book many rooms at a negotiated rate through one link.
- **Screens:** admin/hotel: create block (event name, hotel, dates, rooms per night, negotiated rate, cut-off date, release date); public link `/e/{code}` showing only the block rate; organiser view of who has booked.
- **Rules:** creating a block moves units from general inventory into `unitsBlocked`; each allocation tracks its own `unitsHeld` and `unitsBooked`; holds and confirmations through the link update the allocation counters, not general inventory; a cancelled or expired block booking returns its units to the allocation; at the release date the unused units (`units - booked - held`) go back to general inventory by reducing `unitsBlocked`; bookings have `source = EVENT_BLOCK` and an `eventBlockId`. A late payment for an expired block booking is recovered only if the allocation still has free units (`units - booked - held`), the block's `cutoffOn` has not passed and its units have not been released; otherwise the payment is refunded in full. A confirmed block booking cancelled after `releaseOn` returns its units to general inventory, not to the allocation.
- **Done when:** general search never sells blocked units and block bookings never exceed the block.

### M10. Notifications
- **Purpose:** keep guests and hotels informed (catalogue in section 15).
- **Rules:** all sending goes through queued jobs with retries and a per-message log; templates stored in code, with variables; hotels get email and WhatsApp/SMS for every booking and cancellation.
- **Done when:** a confirmed booking triggers guest and hotel messages within 1 minute.

### M11. Reviews
- **Purpose:** trust.
- **Rules:** only from completed stays; moderation queue; hotels can reply once; rating summary cached on the hotel.
- **Done when:** a guest receives a review link after check-out and the review shows after approval.

### M12. Tourism content (guides, places, events)
- **Purpose:** position the brand as a South East tourism guide and bring in search and social traffic.
- **Screens (public):** city guide pages (`/guides/enugu`), guide articles, place pages (attractions, restaurants), itineraries ("2 days in Enugu"), events calendar, "Stay near this event/place" links to search.
- **Screens (admin):** editor for guides, places, events, itineraries; image uploads; SEO fields; publish/schedule.
- **Rules:** every page has SEO title, description, canonical URL, Open Graph image and structured data (`Hotel`/`LodgingBusiness`, `Event`, `TouristAttraction`, `Article`); a `sitemap.xml` is generated; a share card (1080×1350 and 1080×1920) is generated for each guide and hotel for Instagram/TikTok/WhatsApp; every place and event can link to nearby hotels using coordinates.
- **Done when:** an editor can publish a guide in 10 minutes and it passes a structured-data check.

### M13. Admin and finance
- **Purpose:** run the business.
- **Screens:** hotel approval queue, hotel detail (commission override, notes), bookings (search, filter, edit), refunds, payouts (generate, approve, mark paid, export bank file), invoices to hotels, VAT report (collected vs payable), revenue dashboard, reviews moderation, content, settings, Google mapping tool.
- **Rules:** every admin action writes an `AuditLog` row; payout runs lock the included bookings; finance reports read from the ledger, not from booking fields.
- **Done when:** month-end revenue and VAT figures reconcile with the ledger.

### M14. Hotel monetisation
- **Purpose:** subscription plans, featured listings, setup fees.
- **Rules:** `Invoice` rows for hotel-side fees with VAT on top (recoverable by VAT-registered hotels); a hotel on the Pro plan gets the features flagged on the plan (for example a lower commission override, analytics); featured listings have start/end dates and a city placement; unpaid invoices can pause featured placement.
- **Done when:** an admin can sell a Pro plan, a setup fee and a featured slot and see them in revenue reports.

### M15. Google integration
- **Purpose:** show the platform's price on Google (free booking links) with a booking click-through. See section 13.

### M16. Analytics and attribution
- **Purpose:** know where bookings come from.
- **Rules:** store UTM parameters and the Google tracking parameters on the booking (`source`, `utm` JSON); events: search, hotel view, checkout started, payment success; privacy-friendly analytics (PostHog or Plausible); a conversion funnel by source in admin.

### M17. Security and compliance
- See section 16.

---

### 5.1 Roles and access matrix

**Two kinds of role, no overlap.**
- Platform role on the user (`User.role`): `GUEST`, `HOTEL_USER`, `SUPPORT`, `CONTENT_EDITOR`, `ADMIN`.
- Hotel role per hotel (`HotelStaff.role`): `OWNER` or `STAFF`. A `HOTEL_USER` can belong to several hotels with a different hotel role in each. Permissions are checked per hotel.
- `SUPPORT`, `CONTENT_EDITOR` and `ADMIN` never come from `HotelStaff`.

| Capability | Hotel OWNER | Hotel STAFF | SUPPORT | CONTENT_EDITOR | ADMIN |
|---|---|---|---|---|---|
| Own hotel profile, rooms, rates, calendar, photos | yes | yes | view | no | yes |
| Own hotel bookings: view, check-in, no-show | yes | yes | view and edit | no | yes |
| Cancel or modify a booking | own hotel (as hotel cancellation) | own hotel (as hotel cancellation) | yes | no | yes |
| Refund | no | no | up to `support.refundLimit.kobo` | no | yes |
| Bank details, payouts, invoices, staff invites | yes | no | view | no | yes |
| Hotel approval, suspension, commission override | no | no | no | no | yes |
| Settings (section 2), payout approval, finance reports, featured listings, event blocks, Google tools | no | no | no | no | yes |
| Reviews moderation | no | no | yes | no | yes |
| Guides, places, events | no | no | no | yes | yes |
| Audit log | no | no | view | no | yes |

Every row is covered by an automated test (allowed and denied cases).

---

## 6. Data model (Prisma)

Prisma default naming is used (PascalCase tables, camelCase columns). Raw SQL examples quote these names. Money is kobo. Booking, payment, refund, ledger and payout amounts are `BigInt` columns (a 32-bit `Int` tops out near ₦21 million). Per-night prices and small fee amounts stay `Int`. Domain code uses `number` kobo and converts at the repository boundary, asserting `Number.isSafeInteger`.

**Migration boundary:** T-002 creates the whole schema below in one initial migration (all models, including content, event blocks, subscriptions and Google tables). Later tickets build features on these tables and add new migrations only when the schema changes.

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum Role {
  GUEST
  HOTEL_USER
  SUPPORT
  CONTENT_EDITOR
  ADMIN
}

enum HotelRole {
  OWNER
  STAFF
}

enum CancelledBy {
  GUEST
  HOTEL
  PLATFORM
  SYSTEM
}

enum State {
  ENUGU
  ANAMBRA
  IMO
  ABIA
  EBONYI
}

enum HotelStatus {
  DRAFT
  PENDING
  ACTIVE
  SUSPENDED
}

enum BookingStatus {
  HELD
  PENDING_PAYMENT
  CONFIRMED
  CHECKED_IN
  COMPLETED
  CANCELLED
  NO_SHOW
  EXPIRED
}

enum BookingSource {
  DIRECT
  GOOGLE
  SOCIAL
  EVENT_BLOCK
  ADMIN
  OTHER
}

enum PayMode {
  PREPAID
  DEPOSIT
  PAY_AT_HOTEL
}

enum PaymentStatus {
  PENDING
  SUCCESS
  FAILED
  REFUNDED
  PARTIALLY_REFUNDED
}

enum LedgerAccount {
  PAYSTACK_CLEARING
  CUSTOMER_FUNDS_HELD
  HOTEL_PAYABLE
  REFUNDS_PAYABLE
  REVENUE_COMMISSION
  REVENUE_BOOKING_FEE
  PAYMENT_FEES_RECOVERED
  REVENUE_HOTEL_FEES
  VAT_PAYABLE
  PAYMENT_FEES_EXPENSE
  RECEIVABLE
  BANK
}

enum PayoutStatus {
  DRAFT
  APPROVED
  PAID
  FAILED
}

enum InvoiceStatus {
  DRAFT
  SENT
  PAID
  VOID
}

model User {
  id              String    @id @default(uuid())
  name            String?
  email           String?   @unique
  image           String?
  phone           String?
  passwordHash    String?
  role            Role      @default(GUEST)
  emailVerified   DateTime? @map("emailVerifiedAt")
  createdAt       DateTime  @default(now())
  staff           HotelStaff[]
  bookings        Booking[]
  accounts        Account[]
  sessions        Session[]
  passwordResets  PasswordResetToken[]
  twoFactor       TwoFactor?
}

// Auth.js adapter tables (OAuth and magic link). Credentials login uses JWT sessions.
// VERIFY the exact adapter models against the current Auth.js documentation.
model Account {
  id                String  @id @default(uuid())
  userId            String
  type              String
  provider          String
  providerAccountId String
  refresh_token     String?
  access_token      String?
  expires_at        Int?
  token_type        String?
  scope             String?
  id_token          String?
  session_state     String?
  user              User    @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@unique([provider, providerAccountId])
}

model Session {
  id           String   @id @default(uuid())
  sessionToken String   @unique
  userId       String
  expires      DateTime
  user         User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model VerificationToken {
  identifier String
  token      String   @unique
  expires    DateTime
  @@unique([identifier, token])
}

model PasswordResetToken {
  id        String    @id @default(uuid())
  userId    String
  tokenHash String    @unique
  expiresAt DateTime
  usedAt    DateTime?
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model TwoFactor {
  userId            String    @id
  secretEncrypted   String
  recoveryCodesHash Json?
  enabledAt         DateTime?
  user              User      @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model StaffInvite {
  id          String    @id @default(uuid())
  hotelId     String
  email       String
  role        HotelRole @default(STAFF)
  tokenHash   String    @unique
  expiresAt   DateTime
  acceptedAt  DateTime?
  invitedById String
  hotel       Hotel     @relation(fields: [hotelId], references: [id])
}

model City {
  id     String  @id @default(uuid())
  state  State
  name   String
  slug   String  @unique
  lat    Float
  lng    Float
  isLive Boolean @default(false)
  hotels Hotel[]
  guides Guide[]
  places Place[]
  events LocalEvent[]
  interests InterestSubmission[]
}

model Hotel {
  id                String      @id @default(uuid())
  cityId            String
  city              City        @relation(fields: [cityId], references: [id])
  name              String
  slug              String      @unique
  description       String
  starRating        Int?
  address           String
  lat               Float
  lng               Float
  phone             String
  email             String
  checkInTime       String      @default("14:00")
  checkOutTime      String      @default("12:00")
  status            HotelStatus @default(DRAFT)
  commissionBps     Int?        // overrides commission.rate for this hotel, in basis points
  vatRegistered     Boolean     @default(false)
  cacNumber         String?
  tin               String?
  bankName          String?
  bankAccountNumberEncrypted String?   // AES-256-GCM, key from BANK_ACCOUNT_ENCRYPTION_KEY; decrypted only for payout export
  bankAccountLast4  String?             // shown masked in the UI
  bankAccountVerifiedAt DateTime?       // set when the account name is confirmed to match the business
  bankAccountName   String?
  googlePlaceId     String?
  isTest            Boolean     @default(false)   // internal test hotel: hidden from search, reports and Google
  ratingAvg         Float?
  ratingCount       Int         @default(0)
  createdAt         DateTime    @default(now())
  staff             HotelStaff[]
  roomTypes         RoomType[]
  images            HotelImage[]
  amenities         HotelAmenity[]
  policies          CancellationPolicy[]
  bookings          Booking[]
  reviews           Review[]
  invoices          Invoice[]
  featured          FeaturedListing[]
  googleMap         GoogleHotelMap?
  eventBlocks       EventBlock[]
  staffInvites      StaffInvite[]
  subscriptions     HotelSubscription[]
}

model HotelStaff {
  id      String @id @default(uuid())
  hotelId String
  userId  String
  role    HotelRole @default(STAFF)
  hotel   Hotel  @relation(fields: [hotelId], references: [id])
  user    User   @relation(fields: [userId], references: [id])
  @@unique([hotelId, userId])
}

model Amenity {
  id     String @id @default(uuid())
  name   String @unique
  icon   String?
  hotels HotelAmenity[]
}

model HotelAmenity {
  hotelId   String
  amenityId String
  hotel     Hotel   @relation(fields: [hotelId], references: [id])
  amenity   Amenity @relation(fields: [amenityId], references: [id])
  @@id([hotelId, amenityId])
}

model HotelImage {
  id         String  @id @default(uuid())
  hotelId    String
  roomTypeId String?
  url        String
  alt        String?
  sortOrder  Int     @default(0)
  hotel      Hotel   @relation(fields: [hotelId], references: [id])
}

model RoomType {
  id          String   @id @default(uuid())
  hotelId     String
  name        String
  description String?
  maxAdults   Int
  maxChildren Int      @default(0)
  bedConfig   String?
  totalUnits  Int
  active      Boolean  @default(true)
  hotel       Hotel    @relation(fields: [hotelId], references: [id])
  ratePlans   RatePlan[]
  inventory   InventoryDay[]
  bookings    Booking[]
}

model CancellationPolicy {
  id      String @id @default(uuid())
  hotelId String
  name    String
  // [{ "hoursBeforeCheckIn": 48, "penaltyBps": 0 }, { "hoursBeforeCheckIn": 0, "penaltyBps": 10000 }]  (penaltyBps is 0 to 10000)
  rules   Json
  hotel   Hotel  @relation(fields: [hotelId], references: [id])
  plans   RatePlan[]
}

model RatePlan {
  id                   String   @id @default(uuid())
  roomTypeId           String
  name                 String
  mealPlan             String   @default("ROOM_ONLY")
  cancellationPolicyId String
  minStay              Int      @default(1)
  maxStay              Int?
  payMode              PayMode  @default(PREPAID)
  depositPct           Float?
  roomType             RoomType @relation(fields: [roomTypeId], references: [id])
  policy               CancellationPolicy @relation(fields: [cancellationPolicyId], references: [id])
  rates                RateDay[]
  bookings             Booking[]
}

model InventoryDay {
  id           String   @id @default(uuid())
  roomTypeId   String
  date         DateTime @db.Date
  unitsTotal   Int
  unitsBooked  Int      @default(0)
  unitsHeld    Int      @default(0)
  unitsBlocked Int      @default(0)
  closed       Boolean  @default(false)
  roomType     RoomType @relation(fields: [roomTypeId], references: [id])
  @@unique([roomTypeId, date])
  @@index([date])
}

model RateDay {
  id                 String   @id @default(uuid())
  ratePlanId         String
  date               DateTime @db.Date
  priceKobo          Int
  closed             Boolean  @default(false)
  closedToArrival    Boolean  @default(false)
  closedToDeparture  Boolean  @default(false)
  ratePlan           RatePlan @relation(fields: [ratePlanId], references: [id])
  @@unique([ratePlanId, date])
}

model Booking {
  id                  String        @id @default(uuid())
  reference           String        @unique
  hotelId             String
  roomTypeId          String
  ratePlanId          String
  userId              String?
  guestName           String
  guestEmail          String
  guestPhone          String
  checkIn             DateTime      @db.Date
  checkOut            DateTime      @db.Date
  adults              Int
  children            Int           @default(0)
  units               Int           @default(1)
  status              BookingStatus
  source              BookingSource @default(DIRECT)
  utm                 Json?
  eventBlockId        String?
  holdExpiresAt       DateTime?
  specialRequests     String?

  // money (kobo), copied from the quote at hold time
  roomSubtotalKobo    BigInt
  roomTaxKobo         BigInt
  bookingFeeKobo      BigInt
  bookingFeeTaxKobo   BigInt
  processingFeeKobo   BigInt
  totalKobo           BigInt
  commissionKobo      BigInt
  commissionTaxKobo   BigInt
  hotelPayoutKobo     BigInt

  // cancellation outcome
  cancelledAt         DateTime?
  cancelledBy         CancelledBy?
  hotelPenaltyKobo    BigInt?
  hotelPenaltyTaxKobo BigInt?
  refundKobo          BigInt?

  pricingSnapshot     Json          // full quote + config used. Never edited after creation
  policySnapshot      Json          // cancellation rules at time of booking
  createdAt           DateTime      @default(now())

  hotel               Hotel         @relation(fields: [hotelId], references: [id])
  user                User?         @relation(fields: [userId], references: [id])
  roomType            RoomType      @relation(fields: [roomTypeId], references: [id])
  ratePlan            RatePlan      @relation(fields: [ratePlanId], references: [id])
  eventBlock          EventBlock?   @relation(fields: [eventBlockId], references: [id])
  nights              BookingNight[]
  payments            Payment[]
  review              Review?
  @@index([hotelId, checkIn])
  @@index([status, holdExpiresAt])
}

model BookingNight {
  id        String   @id @default(uuid())
  bookingId String
  date      DateTime @db.Date
  priceKobo Int
  booking   Booking  @relation(fields: [bookingId], references: [id])
}

model Payment {
  id          String        @id @default(uuid())
  bookingId   String
  provider    String        // "paystack" | "flutterwave"
  reference   String        @unique
  amountKobo  BigInt
  feeKobo     BigInt?
  status      PaymentStatus @default(PENDING)
  paidAt      DateTime?
  raw         Json?       // sanitised fields only (section 16)
  booking     Booking       @relation(fields: [bookingId], references: [id])
  refunds     Refund[]
}

model Refund {
  id          String   @id @default(uuid())
  paymentId   String
  amountKobo  BigInt
  reason      String
  providerRef String?
  status      String   @default("PENDING")
  createdAt   DateTime @default(now())
  payment     Payment  @relation(fields: [paymentId], references: [id])
}

model LedgerEntry {
  id         String        @id @default(uuid())
  groupId    String        // all lines of one posting share a groupId and must balance
  bookingId  String?
  payoutId   String?
  invoiceId  String?
  account    LedgerAccount
  debitKobo  BigInt        @default(0)
  creditKobo BigInt        @default(0)
  memo       String?
  createdAt  DateTime      @default(now())
  @@index([groupId])
  @@index([bookingId])
}

model Payout {
  id          String       @id @default(uuid())
  hotelId     String
  periodStart DateTime     @db.Date
  periodEnd   DateTime     @db.Date
  grossKobo   BigInt
  netKobo     BigInt
  status      PayoutStatus @default(DRAFT)
  reference   String?
  paidAt      DateTime?
  items       PayoutItem[]
}

model PayoutItem {
  payoutId  String
  bookingId String   @unique
  amountKobo BigInt
  payout    Payout   @relation(fields: [payoutId], references: [id])
  @@id([payoutId, bookingId])
}

model Invoice {
  id          String        @id @default(uuid())
  hotelId     String
  number      String        @unique
  type        String        // SETUP | SUBSCRIPTION | FEATURED | COMMISSION
  subtotalKobo Int
  vatKobo     Int
  totalKobo   Int
  status      InvoiceStatus @default(DRAFT)
  dueDate     DateTime?     @db.Date
  paidAt      DateTime?
  hotel       Hotel         @relation(fields: [hotelId], references: [id])
}

model FeaturedListing {
  id        String   @id @default(uuid())
  hotelId   String
  cityId    String
  startsOn  DateTime @db.Date
  endsOn    DateTime @db.Date
  hotel     Hotel    @relation(fields: [hotelId], references: [id])
}

model Review {
  id        String   @id @default(uuid())
  bookingId String   @unique
  hotelId   String
  rating    Int
  title     String?
  body      String
  reply     String?
  status    String   @default("PENDING")
  createdAt DateTime @default(now())
  booking   Booking  @relation(fields: [bookingId], references: [id])
  hotel     Hotel    @relation(fields: [hotelId], references: [id])
}

model EventBlock {
  id          String   @id @default(uuid())
  hotelId     String
  code        String   @unique
  eventName   String
  organiserName String
  organiserEmail String
  startsOn    DateTime @db.Date
  endsOn      DateTime @db.Date
  cutoffOn    DateTime @db.Date   // last day to book at the block rate
  releaseOn   DateTime @db.Date   // unused units return to general inventory
  hotel       Hotel    @relation(fields: [hotelId], references: [id])
  allocations EventBlockAllocation[]
  bookings    Booking[]
}

model EventBlockAllocation {
  id           String   @id @default(uuid())
  eventBlockId String
  roomTypeId   String
  ratePlanId   String
  date         DateTime @db.Date
  units        Int
  unitsHeld    Int      @default(0)
  unitsBooked  Int      @default(0)
  priceKobo    Int
  eventBlock   EventBlock @relation(fields: [eventBlockId], references: [id])
  @@unique([eventBlockId, roomTypeId, date])
}

model Guide {
  id        String   @id @default(uuid())
  cityId    String
  slug      String   @unique
  title     String
  summary   String
  body      Json
  coverUrl  String?
  seoTitle  String?
  seoDesc   String?
  publishedAt DateTime?
  city      City     @relation(fields: [cityId], references: [id])
}

model Place {
  id        String   @id @default(uuid())
  cityId    String
  slug      String   @unique
  name      String
  kind      String   // ATTRACTION | RESTAURANT | NIGHTLIFE | CULTURE | NATURE
  description String
  lat       Float
  lng       Float
  imageUrl  String?
  city      City     @relation(fields: [cityId], references: [id])
}

model LocalEvent {
  id        String   @id @default(uuid())
  cityId    String
  slug      String   @unique
  title     String
  startsOn  DateTime @db.Date
  endsOn    DateTime @db.Date
  venue     String?
  lat       Float?
  lng       Float?
  description String
  city      City     @relation(fields: [cityId], references: [id])
}

model GoogleHotelMap {
  id             String   @id @default(uuid())
  hotelId        String   @unique
  googlePlaceId  String?
  partnerPropertyId String?   // your stable id for this hotel in the Google feed
  status         String   @default("UNMAPPED")   // UNMAPPED | PENDING | LIVE | ERROR
  lastFeedAt     DateTime?
  lastError      String?
  hotel          Hotel    @relation(fields: [hotelId], references: [id])
}

model WebhookEvent {
  id          String   @id @default(uuid())
  provider    String
  eventId     String
  payload     Json        // sanitised fields only (section 16)
  processedAt DateTime?
  createdAt   DateTime @default(now())
  @@unique([provider, eventId])
}

model AuditLog {
  id        String   @id @default(uuid())
  actorId   String?
  entity    String
  entityId  String
  action    String
  diff      Json?
  createdAt DateTime @default(now())
}

model Setting {
  key       String   @id
  value     Json
  updatedAt DateTime @updatedAt
}

model NotificationLog {
  id          String    @id @default(uuid())
  channel     String    // EMAIL | SMS | WHATSAPP
  template    String
  recipient   String    // mask or hash where possible
  bookingId   String?
  hotelId     String?
  status      String    @default("QUEUED")   // QUEUED | SENT | FAILED
  attempts    Int       @default(0)
  providerRef String?
  error       String?
  createdAt   DateTime  @default(now())
  sentAt      DateTime?
  @@index([bookingId])
  @@index([status, createdAt])
}

model HotelPlan {
  id            String   @id @default(uuid())
  code          String   @unique       // FREE | PRO
  name          String
  monthlyKobo   Int
  entitlements  Json                   // e.g. { "commissionBps": 800, "analytics": true }
  active        Boolean  @default(true)
  subscriptions HotelSubscription[]
}

model HotelSubscription {
  id       String    @id @default(uuid())
  hotelId  String
  planId   String
  startsOn DateTime  @db.Date
  endsOn   DateTime? @db.Date
  status   String    @default("ACTIVE")   // ACTIVE | CANCELLED | PAST_DUE
  hotel    Hotel     @relation(fields: [hotelId], references: [id])
  plan     HotelPlan @relation(fields: [planId], references: [id])
  @@index([hotelId, status])
}

model InterestSubmission {
  id        String   @id @default(uuid())
  kind      String   // GUEST_WAITLIST | HOTEL_INTEREST
  cityId    String?
  name      String
  email     String?
  phone     String?
  hotelName String?
  message   String?
  createdAt DateTime @default(now())
  city      City?    @relation(fields: [cityId], references: [id])
}
```

### Constraints to add in a raw SQL migration

```sql
ALTER TABLE "InventoryDay"
  ADD CONSTRAINT inventory_not_oversold
  CHECK ("unitsBooked" + "unitsHeld" + "unitsBlocked" <= "unitsTotal");

ALTER TABLE "InventoryDay"
  ADD CONSTRAINT inventory_non_negative
  CHECK ("unitsTotal" >= 0 AND "unitsBooked" >= 0 AND "unitsHeld" >= 0 AND "unitsBlocked" >= 0);

ALTER TABLE "EventBlockAllocation"
  ADD CONSTRAINT block_allocation_not_oversold
  CHECK ("unitsHeld" >= 0 AND "unitsBooked" >= 0 AND "unitsHeld" + "unitsBooked" <= "units");

ALTER TABLE "Booking"
  ADD CONSTRAINT booking_dates_valid CHECK ("checkOut" > "checkIn");

ALTER TABLE "LedgerEntry"
  ADD CONSTRAINT ledger_one_sided CHECK (("debitKobo" = 0) <> ("creditKobo" = 0));
```

Add a deferred trigger or a service-level check that every `groupId` has equal debits and credits.

---

## 7. Money: pricing, taxes, cancellations

All code in `packages/pricing`. Pure functions. No database access.

### 7.1 Reference implementation

```ts
// packages/pricing/src/index.ts
export type Kobo = number; // always a safe integer

export interface PricingConfig {
  commissionBps: number;           // 1000 = 10.00% (hotel override allowed)
  guestBookingFeeKobo: Kobo;       // 150_000 (₦1,500 per booking)
  vatBps: number;                  // 750 = 7.5%
  stateTaxBps: number;             // 0 in v1
  vatOnCommission: boolean;        // true: the company is VAT-registered
  processingRateBps: number;       // 150 = 1.5% (Paystack local cards, VERIFY)
  processingFlatKobo: Kobo;        // 10_000 = ₦100
  processingCapKobo: Kobo;         // 200_000 = ₦2,000
}

const MIN_TRANSACTION_KOBO = 250_000; // ₦2,500: below this the provider's flat fee is waived

function assertSafe(n: number): void {
  if (!Number.isSafeInteger(n) || n < 0) throw new Error(`INVALID_KOBO:${n}`);
}

// Integer-only maths, round half up. The intermediate product is checked, never assumed.
export const bps = (amountKobo: Kobo, rateBps: number): Kobo => {
  assertSafe(amountKobo);
  assertSafe(rateBps);
  const n = amountKobo * rateBps + 5_000;
  if (!Number.isSafeInteger(n)) throw new Error('KOBO_OVERFLOW');
  return (n - (n % 10_000)) / 10_000;
};

/**
 * The guest pays the provider's fee. Gross up so that what we receive after the
 * provider's fee equals beforeFeeKobo (rounded up), capped at the provider's maximum.
 * This is the local-card formula. International cards cost more (decision 16).
 */
export function processingFee(beforeFeeKobo: Kobo, cfg: PricingConfig): Kobo {
  assertSafe(beforeFeeKobo);
  if (beforeFeeKobo < MIN_TRANSACTION_KOBO) throw new Error('BELOW_MIN_TRANSACTION');
  const num = (beforeFeeKobo + cfg.processingFlatKobo) * 10_000;
  if (!Number.isSafeInteger(num)) throw new Error('KOBO_OVERFLOW');
  const den = 10_000 - cfg.processingRateBps;
  const q = (num - (num % den)) / den;
  const gross = num % den === 0 ? q : q + 1;          // round up
  return Math.min(gross - beforeFeeKobo, cfg.processingCapKobo);
}

export interface NightPrice { date: string; priceKobo: Kobo }

export interface Quote {
  roomSubtotalKobo: Kobo;
  roomTaxKobo: Kobo;
  bookingFeeKobo: Kobo;
  bookingFeeTaxKobo: Kobo;
  processingFeeKobo: Kobo;         // guest-paid, pass-through, never revenue
  totalKobo: Kobo;                 // what the guest pays
  commissionKobo: Kobo;
  commissionTaxKobo: Kobo;
  hotelPayoutKobo: Kobo;           // what the hotel receives after commission
  platformRevenueKobo: Kobo;       // commission + booking fee (excludes all tax and the processing fee)
}

export function quote(nights: NightPrice[], units: number, cfg: PricingConfig): Quote {
  const roomSubtotalKobo = nights.reduce((s, n) => s + n.priceKobo, 0) * units;
  const roomTaxKobo = bps(roomSubtotalKobo, cfg.vatBps + cfg.stateTaxBps);

  const bookingFeeKobo = cfg.guestBookingFeeKobo;
  const bookingFeeTaxKobo = bps(bookingFeeKobo, cfg.vatBps);

  const beforeProcessing =
    roomSubtotalKobo + roomTaxKobo + bookingFeeKobo + bookingFeeTaxKobo;
  const processingFeeKobo = processingFee(beforeProcessing, cfg);
  const totalKobo = beforeProcessing + processingFeeKobo;

  const commissionKobo = bps(roomSubtotalKobo, cfg.commissionBps);
  const commissionTaxKobo = cfg.vatOnCommission ? bps(commissionKobo, cfg.vatBps) : 0;

  // The hotel keeps the room price and the room tax (it accounts for that tax),
  // minus the commission and the VAT on the commission.
  const hotelPayoutKobo =
    roomSubtotalKobo + roomTaxKobo - commissionKobo - commissionTaxKobo;

  return {
    roomSubtotalKobo, roomTaxKobo, bookingFeeKobo, bookingFeeTaxKobo,
    processingFeeKobo, totalKobo, commissionKobo, commissionTaxKobo, hotelPayoutKobo,
    platformRevenueKobo: commissionKobo + bookingFeeKobo,
  };
}

export type CancelledBy = 'GUEST' | 'HOTEL' | 'PLATFORM' | 'SYSTEM';

export interface CancellationResult {
  hotelPenaltyKobo: Kobo;          // paid to the hotel
  hotelPenaltyTaxKobo: Kobo;
  keptBookingFeeKobo: Kobo;        // platform keeps the booking fee on a guest cancellation
  keptBookingFeeTaxKobo: Kobo;
  keptProcessingFeeKobo: Kobo;     // the provider keeps its fee, so this is not refunded
  retainedKobo: Kobo;              // never more than paidKobo
  refundKobo: Kobo;                // paidKobo - retainedKobo
}

/**
 * paidKobo:   what the guest actually paid (the quote total).
 * penaltyBps: the hotel penalty from the rate plan's policy for the cancellation time (0..10000).
 * There is no platform cancellation fee.
 * Not a guest cancellation (HOTEL, PLATFORM, SYSTEM): full refund, nothing retained.
 */
export function cancellation(
  q: Quote, paidKobo: Kobo, penaltyBps: number, cfg: PricingConfig,
  opts: { cancelledBy: CancelledBy },
): CancellationResult {
  if (opts.cancelledBy !== 'GUEST') {
    return {
      hotelPenaltyKobo: 0, hotelPenaltyTaxKobo: 0, keptBookingFeeKobo: 0,
      keptBookingFeeTaxKobo: 0, keptProcessingFeeKobo: 0, retainedKobo: 0, refundKobo: paidKobo,
    };
  }
  const safePenaltyBps = Math.min(Math.max(penaltyBps, 0), 10_000);
  const hotelPenaltyKobo = bps(q.roomSubtotalKobo, safePenaltyBps);
  const hotelPenaltyTaxKobo = bps(hotelPenaltyKobo, cfg.vatBps + cfg.stateTaxBps);
  const retainedKobo =
    hotelPenaltyKobo + hotelPenaltyTaxKobo +
    q.bookingFeeKobo + q.bookingFeeTaxKobo + q.processingFeeKobo;
  if (retainedKobo > paidKobo) throw new Error('RETAINED_EXCEEDS_PAID'); // cannot happen when paid = quote total
  return {
    hotelPenaltyKobo, hotelPenaltyTaxKobo,
    keptBookingFeeKobo: q.bookingFeeKobo, keptBookingFeeTaxKobo: q.bookingFeeTaxKobo,
    keptProcessingFeeKobo: q.processingFeeKobo,
    retainedKobo, refundKobo: paidKobo - retainedKobo,
  };
}
```

Notes:
- The processing fee uses the local-card formula (1.5% + ₦100, capped at ₦2,000). **VERIFY** the current Paystack fees and whether Paystack can pass charges to customers itself (decision 16). International cards cost more, and the shortfall is a platform expense in the ledger.
- Whether VAT applies to the processing fee line is for the accountant (decision 18). Default: no VAT is added to it.
- Commission is not charged on cancelled bookings or on hotel penalties (decision 10).
- Rounding is half up, per line, using integer maths only, and every intermediate product is checked. Keep it that way everywhere so totals always match.
- On a guest cancellation the booking fee, its VAT and the processing fee are kept. Everything else is refunded except the hotel's own penalty.

### 7.2 Worked example (completed stay)

2 nights at ₦50,000, 1 room, default settings:

| Line | Kobo | Naira |
|---|---|---|
| Room subtotal | 10,000,000 | ₦100,000.00 |
| VAT on room (7.5%) | 750,000 | ₦7,500.00 |
| Guest booking fee | 150,000 | ₦1,500.00 |
| VAT on booking fee | 11,250 | ₦112.50 |
| Subtotal before processing fee | 10,911,250 | ₦109,112.50 |
| Payment processing fee (guest-paid) | 176,314 | ₦1,763.14 |
| **Guest pays** | **11,087,564** | **₦110,875.64** |
| Commission (10%) | 1,000,000 | ₦10,000.00 |
| VAT on commission | 75,000 | ₦750.00 |
| **Hotel payout** | **9,675,000** | **₦96,750.00** |
| **Platform revenue (excluding tax and the processing fee)** | **1,150,000** | **₦11,500.00** |

### 7.3 Worked example (guest cancels, no hotel penalty)

| Line | Kobo | Naira |
|---|---|---|
| Guest paid | 11,087,564 | ₦110,875.64 |
| Booking fee kept | 150,000 | ₦1,500.00 |
| VAT on booking fee kept | 11,250 | ₦112.50 |
| Processing fee kept (not refunded) | 176,314 | ₦1,763.14 |
| **Refund to guest** | **10,750,000** | **₦107,500.00** |
| **Platform revenue (excluding tax)** | **150,000** | **₦1,500.00** |

### 7.4 Golden test cases (write these first)

All values are kobo and use the defaults in section 2 unless stated.

1. **Completed stay** (7.2): room 10,000,000; room tax 750,000; booking fee 150,000; fee tax 11,250; processing fee 176,314; total 11,087,564; commission 1,000,000; commission tax 75,000; hotel payout 9,675,000; platform revenue 1,150,000.
2. **Guest cancels, no hotel penalty** (7.3): retained 337,564; refund 10,750,000; platform revenue 150,000.
3. **Guest cancels, 50% hotel penalty** (`penaltyBps = 5000`): hotel penalty 5,000,000 + tax 375,000; retained 5,712,564; refund 5,375,000.
4. **Guest cancels, 100% hotel penalty** (`penaltyBps = 10000`): hotel penalty 10,000,000 + tax 750,000; retained 11,087,564; refund 0. The ledger balances.
5. **State tax 5%** (`stateTaxBps = 500`): room tax 1,250,000; subtotal before processing 11,411,250; processing fee 183,928; total 11,595,178; hotel payout 10,175,000; commission, commission tax and platform revenue unchanged.
6. **`vatOnCommission = false`:** commission tax 0; hotel payout 9,750,000 (up by 75,000); total unchanged at 11,087,564.
7. **Hotel commission override 8%** (`commissionBps = 800`): commission 800,000; commission tax 60,000; hotel payout 9,890,000; platform revenue 950,000; guest total unchanged at 11,087,564.
8. **Cancelled by hotel, platform or system:** refund equals paid (11,087,564); retained 0. The processing fee that the provider keeps is a platform expense in the ledger.
9. **Processing fee cap:** room subtotal 15,000,000 gives subtotal before processing 16,286,250, processing fee 200,000 (capped) and total 16,486,250.
10. **Rounding and limits:** `bps(1, 5000) = 1` (half rounds up); `bps(3, 1500) = 0`; `bps(150000, 750) = 11250`; `processingFee` below 250,000 kobo throws `BELOW_MIN_TRANSACTION`; an overflowing intermediate throws `KOBO_OVERFLOW`.
11. **Property tests (random inputs):** `retained + refund = paid`; `refund >= 0`; `retained <= paid`; the same inputs always give the same quote; `total = room + roomTax + fee + feeTax + processingFee`; the total minus the provider's local-card fee on that total is at least the price before the processing fee, within 1 kobo.

---

## 8. Booking engine

### 8.1 State machine

```
(search) → HELD → PENDING_PAYMENT → CONFIRMED → CHECKED_IN → COMPLETED
              │          │               │
              ▼          ▼               ├──► CANCELLED  (inventory released, fee + refund applied)
           EXPIRED    EXPIRED            └──► NO_SHOW    (per policy)
```

| From | To | Trigger |
|---|---|---|
| (none) | HELD | `POST /api/bookings/hold` succeeds |
| HELD | PENDING_PAYMENT | Payment initialised |
| HELD / PENDING_PAYMENT | EXPIRED | `holdExpiresAt` passes with no successful payment (job) |
| PENDING_PAYMENT | CONFIRMED | Verified payment (signed webhook, or our own server-to-server verify call) |
| EXPIRED | CONFIRMED | `recoverLatePayment()` only: a verified payment arrives after expiry and inventory is still free. Otherwise the booking stays `EXPIRED` and the payment is refunded in full |
| CONFIRMED | CHECKED_IN | Hotel staff action |
| CONFIRMED / CHECKED_IN | COMPLETED | Auto-complete job after check-out date (or staff action) |
| CONFIRMED | CANCELLED | Guest, hotel staff, support or admin cancels. `cancelledBy` (`GUEST`, `HOTEL`, `PLATFORM`, `SYSTEM`) is stored |
| CONFIRMED | NO_SHOW | Staff marks no-show after the check-in date. Treated as a cancellation at time zero (decision 12) |

Only these transitions are allowed. Enforce them in one function (`transition(booking, to, actor)`), which also writes the `AuditLog` row.

### 8.2 Hold transaction (reference)

```ts
// packages/booking/src/hold.ts  (Prisma interactive transaction)
await prisma.$transaction(async (tx) => {
  // 1. Lock the inventory rows in date order (prevents deadlocks)
  const rows = await tx.$queryRaw<InventoryRow[]>`
    SELECT "id", "date", "unitsTotal", "unitsBooked", "unitsHeld", "unitsBlocked", "closed"
    FROM "InventoryDay"
    WHERE "roomTypeId" = ${roomTypeId}
      AND "date" >= ${checkIn}::date AND "date" < ${checkOut}::date
    ORDER BY "date"
    FOR UPDATE`;

  // 2. Verify every night exists, is open and has enough free units
  if (rows.length !== nights) throw new BookingError('NIGHTS_MISSING');
  for (const r of rows) {
    const free = r.unitsTotal - r.unitsBooked - r.unitsHeld - r.unitsBlocked;
    if (r.closed || free < units) throw new BookingError('SOLD_OUT');
  }

  // 3. Verify rate rules: minStay/maxStay, closedToArrival/Departure, stop-sell
  // 4. Load per-night prices (RateDay), compute quote() with current settings
  // 5. Place the hold
  await tx.$executeRaw`
    UPDATE "InventoryDay"
    SET "unitsHeld" = "unitsHeld" + ${units}
    WHERE "roomTypeId" = ${roomTypeId}
      AND "date" >= ${checkIn}::date AND "date" < ${checkOut}::date`;

  // 6. Insert Booking (HELD, holdExpiresAt = now + hold.minutes), BookingNights,
  //    pricingSnapshot, policySnapshot
});
```

For event block bookings, lock and consume the block's `unitsBlocked` instead of free general units, and price from `EventBlockAllocation`.

### 8.3 Confirm transaction

On a verified payment (signed webhook or our own server-to-server verify call):

```
BEGIN
  lock the booking row (SELECT ... FOR UPDATE)
  if status is CONFIRMED -> return (idempotent)
  validate paid amount and currency equal the booking's stored totalKobo (never re-price)

  if status is HELD or PENDING_PAYMENT:
      move units: unitsHeld -= units, unitsBooked += units  (all nights)
      (event block bookings update the allocation counters instead)

  if status is EXPIRED:                        // late payment: recoverLatePayment()
      the hold already released its units, so DO NOT decrement unitsHeld again
      lock the InventoryDay rows (date order) and check free units for every night
      if free:     unitsBooked += units   (status EXPIRED -> CONFIRMED, audited)
      if not free: leave EXPIRED, create a full refund, notify the guest, post ledger entries
                   for payment received and refund; then COMMIT and stop

  booking.status = CONFIRMED
  payment.status = SUCCESS
  post ledger entries (section 9)
COMMIT
enqueue: guest + hotel notifications, voucher PDF, Google rate push for the dates
```

Event-block bookings follow the same steps against the block allocation counters. A late payment for an expired block booking is recovered only under the conditions in module M9; otherwise it is refunded in full.

### 8.4 Cancel transaction

```
BEGIN
  lock booking
  cancelledBy = who is cancelling (GUEST | HOTEL | PLATFORM | SYSTEM)
  hours before check-in -> penaltyBps from policySnapshot (guest cancellations only)
  result = cancellation(quote, paidKobo, penaltyBps, cfg, { cancelledBy })
  unitsBooked -= units for all nights (event block bookings: return units to the allocation)
  booking.status = CANCELLED, store cancelledBy and the cancel fields
  post ledger entries (retained amounts never exceed paidKobo)
COMMIT
enqueue: provider refund of result.refundKobo, notifications, Google rate push
```

### 8.5 Edge cases that need tests

- Payment succeeds after the hold expired and inventory is still free (booking recovered, `unitsHeld` not decremented twice).
- Payment succeeds after the hold expired and inventory is gone (stays `EXPIRED`, full refund, ledger balances).
- Duplicate or out-of-order webhooks, and a verify job running at the same moment as a webhook.
- Guest closes the browser mid-payment.
- Hotel closes dates while a hold exists.
- Stay of 12th to 14th occupies nights 12 and 13 only.
- Two guests, last room, same second.
- Refund fails at the provider (booking stays cancelled, refund goes to a retry queue and an admin alert).
- Guest cancellation with a 100% hotel penalty (golden test 4): refund is 0 and nothing is retained beyond what was paid.
- Hotel- or platform-initiated cancellation (full refund, no fees).
- No-show: policy penalty applies, inventory is not resold by the system.
- Event block booking cancelled or expired (units return to the allocation, not to general inventory).
- Booking total above `booking.maxTotal.kobo` is rejected at hold time.

---

## 9. Ledger posting rules

Double-entry. Every posting has one `groupId`, debits equal credits. Report from the ledger, not from booking fields.

Let: `T` total paid by the guest, `R` room subtotal, `RT` room tax, `F` booking fee, `FT` VAT on the booking fee, `Fp` payment processing fee charged to the guest, `C` commission, `CT` VAT on commission, `P` the payment provider's actual fee.

| Event | Debit | Credit |
|---|---|---|
| Payment succeeds | `PAYSTACK_CLEARING` T | `CUSTOMER_FUNDS_HELD` T |
| Provider fee recorded (on settlement) | `PAYMENT_FEES_EXPENSE` P | `PAYSTACK_CLEARING` P |
| Stay completed | `CUSTOMER_FUNDS_HELD` T | `HOTEL_PAYABLE` (R + RT - C - CT), `REVENUE_COMMISSION` C, `REVENUE_BOOKING_FEE` F, `VAT_PAYABLE` (FT + CT), `PAYMENT_FEES_RECOVERED` Fp |
| Guest cancels | `CUSTOMER_FUNDS_HELD` T | `REFUNDS_PAYABLE` refund, `HOTEL_PAYABLE` (hotel penalty + its tax), `REVENUE_BOOKING_FEE` F, `VAT_PAYABLE` FT, `PAYMENT_FEES_RECOVERED` Fp |
| Cancelled by hotel, platform or system | `CUSTOMER_FUNDS_HELD` T | `REFUNDS_PAYABLE` T |
| Refund paid out | `REFUNDS_PAYABLE` refund | `PAYSTACK_CLEARING` refund |
| Hotel payout paid | `HOTEL_PAYABLE` payout amount | `BANK` payout amount |
| Hotel invoice issued (fees) | `RECEIVABLE` invoice total | `REVENUE_HOTEL_FEES` subtotal, `VAT_PAYABLE` VAT |
| Hotel invoice paid | `BANK` or `PAYSTACK_CLEARING` amount | `RECEIVABLE` amount |
| Provider settles to bank | `BANK` net settlement | `PAYSTACK_CLEARING` net settlement |

Balance checks:
- Stay completed: credits = (R + RT - C - CT) + C + F + (FT + CT) + Fp = R + RT + F + FT + Fp = T.
- Guest cancels: refund + hotel penalty and its tax + F + FT + Fp = T, because the retained amounts are capped at the amount paid (section 7.1).

`PAYMENT_FEES_RECOVERED` offsets `PAYMENT_FEES_EXPENSE`. The difference between them is the platform's real cost of payment processing, for example the shortfall on international cards and the provider fees on bookings cancelled by the hotel.

Revenue is recognised when the stay completes (commission and booking fee) or when a guest cancels (booking fee). The processing fee recovered is recognised at the same moment as a credit against the processing expense. No commission is recognised on cancellations or hotel penalties.

---

## 10. Search

Reference SQL for "available hotels with a from-price" (optimise after measuring):

```sql
WITH nights AS (
  SELECT generate_series($1::date, $2::date - 1, interval '1 day')::date AS d
),
need AS (SELECT COUNT(*) AS n FROM nights),
eligible AS (
  SELECT rt."hotelId", rt."id" AS "roomTypeId", rp."id" AS "ratePlanId",
         SUM(rd."priceKobo") AS "totalKobo"
  FROM "RoomType" rt
  JOIN "RatePlan" rp ON rp."roomTypeId" = rt."id"
  CROSS JOIN nights
  JOIN "RateDay" rd ON rd."ratePlanId" = rp."id" AND rd."date" = nights.d AND NOT rd."closed"
  JOIN "InventoryDay" iv ON iv."roomTypeId" = rt."id" AND iv."date" = nights.d
       AND NOT iv."closed"
       AND iv."unitsTotal" - iv."unitsBooked" - iv."unitsHeld" - iv."unitsBlocked" >= $3
  WHERE rt."active" AND rt."maxAdults" >= $4
  GROUP BY rt."hotelId", rt."id", rp."id"
  HAVING COUNT(*) = (SELECT n FROM need)
)
SELECT h."id", h."name", h."slug", h."lat", h."lng",
       MIN(e."totalKobo") AS "fromRoomSubtotalKobo"
FROM eligible e
JOIN "Hotel" h ON h."id" = e."hotelId"
JOIN "City" c ON c."id" = h."cityId"
WHERE h."status" = 'ACTIVE' AND c."isLive" AND c."slug" = $5
GROUP BY h."id";
```

The SQL above is illustrative. The offers service (T-202) is authoritative and must also enforce: `minStay` and `maxStay` against the number of nights; `closedToArrival` on the check-in date's rate row; `closedToDeparture` on the check-out date's rate row (if the check-out date has no rate row, the flag counts as not set); occupancy (`adults <= maxAdults x units` and `adults + children <= (maxAdults + maxChildren) x units`); and multi-room stays (price is the nightly sum times `units`, and free units must be at least `units`). Search results and offers must agree, and a test proves it on random date ranges.

Then apply `quote()` in code to turn each `fromRoomSubtotalKobo` into the guest-facing total (`price.displayMode`). Show the total including taxes and fees, with the nightly average.

Sorting: featured hotels (active `FeaturedListing`) first and labelled; then by the chosen sort. Filters apply in SQL or in code over the result set (30 to 100 hotels is small).

---

## 11. API reference

REST, JSON, Zod-validated, under `/api`. Errors use `{ error: { code, message } }`.

### Public

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/search` | `city, checkin, checkout, adults, children, units, filters…` |
| GET | `/api/hotels/:slug` | Hotel details, photos, amenities, policies, reviews summary |
| GET | `/api/hotels/:id/offers` | Live room/rate offers with full quote for the dates |
| POST | `/api/bookings/hold` | Create hold and booking (returns quote + `holdExpiresAt`) |
| POST | `/api/bookings/:id/pay` | Initialise Paystack transaction (returns authorization URL) |
| GET | `/api/bookings/lookup` | Find a booking by `reference` + email/phone (rate limited) |
| POST | `/api/bookings/:id/cancel-preview` | Returns what the guest would be refunded and the fee |
| POST | `/api/bookings/verify` | Request a one-time code (SMS or email) that unlocks manage and cancel for a booking |
| POST | `/api/bookings/:id/cancel` | Cancel and refund (needs a verified session or a signed link) |
| POST | `/api/webhooks/paystack` | Webhook (signature verified) |
| GET | `/api/guides`, `/api/places`, `/api/events` | Content lists for a city |
| POST | `/api/interest` | Hotel/guest interest for cities not live yet |
| GET | `/api/event-blocks/:code` | Event block details and block rates |

### Extranet (role: hotel staff/owner, scoped to own hotels)

| Method | Path | Purpose |
|---|---|---|
| GET/PUT | `/api/extranet/hotel` | Profile |
| CRUD | `/api/extranet/room-types` | Room types |
| CRUD | `/api/extranet/rate-plans` | Rate plans |
| CRUD | `/api/extranet/policies` | Cancellation policies |
| PUT | `/api/extranet/calendar` | Bulk update rates, units, stop-sell, restrictions |
| GET | `/api/extranet/bookings` | List and filter |
| PATCH | `/api/extranet/bookings/:id` | Check-in, no-show, notes |
| GET | `/api/extranet/payouts` | Payout statements |
| GET | `/api/extranet/invoices` | Invoices |
| POST | `/api/extranet/images` | Image upload (signed URL) |
| GET/POST/DELETE | `/api/extranet/staff` | List, invite (expiring email token) and remove staff. Owner only |

### Admin (permissions follow the access matrix in section 5.1; routes below are `ADMIN` unless the matrix gives `SUPPORT` access)

| Method | Path | Purpose |
|---|---|---|
| GET/PATCH | `/api/admin/hotels`, `/:id` | Approve, suspend, commission override |
| GET/PATCH | `/api/admin/bookings`, `/:id` | Oversight, manual cancel, notes |
| POST | `/api/admin/bookings/:id/refund` | Manual refund |
| POST | `/api/admin/payouts/generate` | Build a payout run for a period |
| PATCH | `/api/admin/payouts/:id` | Approve, mark paid, export bank file |
| CRUD | `/api/admin/invoices` | Hotel invoices |
| CRUD | `/api/admin/featured` | Featured listings |
| CRUD | `/api/admin/event-blocks` | Event room blocks |
| CRUD | `/api/admin/content/*` | Guides, places, events |
| GET/PUT | `/api/admin/settings` | Business rules (section 2) |
| POST | `/api/admin/google/map-hotel` | Link a hotel to a Google Place ID |
| POST | `/api/admin/google/resync/:hotelId` | Force a feed resync |
| GET | `/api/admin/reports/revenue`, `/vat`, `/funnel` | Finance and funnel reports |

### Paystack webhook (reference)

```ts
import crypto from 'node:crypto';

export async function POST(req: Request) {
  const raw = await req.text();
  const signature = req.headers.get('x-paystack-signature') ?? '';
  const expected = crypto.createHmac('sha512', process.env.PAYSTACK_SECRET_KEY!)
    .update(raw).digest('hex');
  if (signature !== expected) return new Response('invalid', { status: 401 });

  const event = JSON.parse(raw);
  // Idempotency: insert WebhookEvent(provider, eventId); if it already exists, return 200.
  // Then verify amount/currency/reference against the booking and confirm in a transaction.
  // Return 200 quickly; do slow work in the queue.
  return new Response('ok', { status: 200 });
}
```

**VERIFY** the exact header name, event names and payload fields against Paystack's current documentation.

---

## 12. Background jobs (BullMQ)

| Job | Schedule | What it does |
|---|---|---|
| `expire-holds` | every minute | Expire `HELD`/`PENDING_PAYMENT` bookings past `holdExpiresAt` and release `unitsHeld` |
| `verify-pending-payments` | every 5 min | For bookings pending longer than 10 minutes, verify the transaction with Paystack (catches missed webhooks) |
| `complete-stays` | daily | Move `CONFIRMED`/`CHECKED_IN` to `COMPLETED` after check-out, post revenue ledger entries |
| `send-notification` | on demand | Email/SMS/WhatsApp with retries and logging |
| `pre-arrival-reminders` | daily | Remind guests 24 to 48 hours before check-in |
| `review-requests` | daily | Ask completed-stay guests for a review |
| `hotel-daily-prompt` | daily | WhatsApp/SMS to hotels: "any rate or availability changes today?" |
| `release-event-blocks` | daily | Return unused block units at `releaseOn` |
| `generate-payouts` | daily (draft) | Build draft payouts for stays completed `payout.delayDays` ago |
| `process-refunds` | on demand + retry | Send refunds to the provider, retry failures, alert admin |
| `google-push-rates` | on change (debounced) | Push changed rates/availability to Google |
| `google-full-sync` | nightly | Full content and rate sync |
| `google-accuracy-check` | hourly | Compare feed price with the landing page price for a sample |
| `invoice-reminders` | daily | Chase unpaid hotel invoices |
| `sitemap-and-cards` | on publish | Regenerate sitemap and share cards |
| `db-backup-check` | daily | Confirm last backup ran and is restorable |
| `purge-old-payloads` | daily | Delete sanitised webhook payloads older than the retention period |
| `refresh-fx-rates` | daily (optional) | Refresh the display-only USD and GBP rates in `fx.*` settings from a rates provider (**VERIFY**). In v1 an admin can set them by hand |

---

## 13. Google integration

### 13.1 Goal

Hotels on the platform show **your price** on their Google Maps and Search listings as a free booking link. A click lands on your hotel page with dates, guests and room prefilled.

### 13.2 What to do outside the code (start early)

1. Apply to become a Google connectivity partner through the Hotel Center partner process.
2. Sign Google's agreement and get a Hotel Center account.
3. Read the current integration guide for the exact feed formats, endpoints and tax/fee display rules (**VERIFY**: do not code from this document).
4. Pass Google's quality review, including the price accuracy check, then launch with a few hotels.
5. A fallback is to go through an existing Google-approved connectivity partner while you build the direct integration.

### 13.3 What the software provides

| Capability | Build |
|---|---|
| Property mapping | `GoogleHotelMap` table and admin tool to find a hotel's Place ID and store it; status `UNMAPPED → PENDING → LIVE/ERROR` |
| Content feed | Name, address, coordinates, phone, photos, amenities for each mapped hotel |
| Rates and availability | Push on every change (calendar edit, booking, cancellation, hold expiry), debounced; nightly full sync |
| Landing URLs | `/hotels/{slug}?checkin=…&checkout=…&adults=…&children=…&room=…&rate=…` plus Google tracking parameters stored in `Booking.utm`, with `source = GOOGLE` |
| Price accuracy | The price sent to Google is produced by `quote()` using `price.displayMode`. The landing page uses the same function. A job compares them |
| Tax and fee display | Configure how taxes and the booking fee are shown to match Google's current rules (**VERIFY**) |
| Monitoring | Admin screen with last push time, errors, accuracy score per hotel and alerts |

### 13.4 Module interface

Keep the Google specifics behind one adapter so a direct integration or a partner can be swapped in.

```ts
// packages/google-hotels/src/types.ts
export interface GoogleHotelsGateway {
  upsertProperty(hotelId: string): Promise<void>;
  pushRates(hotelId: string, from: string, to: string): Promise<void>;
  pushAvailability(hotelId: string, from: string, to: string): Promise<void>;
  buildLandingUrl(params: LandingParams): string;
}
```

### 13.5 Rules

- A hotel is only pushed when it is `ACTIVE`, in a live city, has a verified Place ID, and has current rates.
- If the exact room or price on the landing page is no longer available, show the nearest alternative with a clear notice and log it, because mismatches lower the accuracy score.
- Google onboarding for each hotel includes checking or creating its Google Business listing (photos, phone, hours). This can be sold as a setup service.

---

## 14. Frontend pages

### Public

| Route | Page |
|---|---|
| `/` | Home: city picker (Enugu live; others "coming soon"), dates, guests, featured hotels, guides |
| `/{city}` | City landing: hotels, map, top guides, events, SEO text |
| `/search` | Results list + map + filters |
| `/hotels/{slug}` | Hotel page: gallery, rooms and live prices, policies, map, reviews, "Get directions", structured data |
| `/checkout/{bookingId}` | Details; price breakdown (room, VAT, booking fee and its VAT, payment processing fee, total, with approximate US dollar and pound prices shown for reference); the cancellation policy and exactly what is not refunded if the guest cancels (booking fee, its VAT and the processing fee, plus any hotel penalty); payment; hold countdown |
| `/booking/{reference}` | Confirmation, voucher PDF, manage/cancel (shows refund preview) |
| `/guides/{city}` and `/guides/{city}/{slug}` | Tourism guides and itineraries |
| `/places/{slug}` | Attractions, restaurants, with "stay nearby" |
| `/events` and `/events/{slug}` | Events calendar with "stay near this event" links |
| `/e/{code}` | Event room block booking page |
| `/list-your-hotel` | Hotel sign-up pitch and interest form |
| `/about`, `/contact`, `/terms`, `/privacy`, `/cancellation-policy` | Static pages |

### Extranet (`/extranet/...`)

Dashboard (today's arrivals, new bookings), calendar (the most important screen), bookings, rooms and rates, policies, photos, hotel profile, payouts, invoices, staff, settings.

### Admin (`/admin/...`)

Overview, hotels (approval queue), bookings, refunds, payouts, invoices, featured listings, event blocks, content (guides, places, events), reviews, settings, Google mapping, reports, audit log.

### Key components

Date range picker, guest selector, price breakdown card, hotel card (price pin, rating), map with clustering, availability calendar grid, bulk edit drawer, photo uploader with reorder, policy editor, rich text editor, share card generator.

---

## 15. Notification catalogue

| Event | Guest | Hotel | Admin |
|---|---|---|---|
| Hold created, payment pending | Email (optional reminder after 10 min) | | |
| Booking confirmed | Email + SMS + WhatsApp, voucher PDF | Email + WhatsApp/SMS | Dashboard |
| Payment failed | Email/SMS with retry link | | |
| Booking cancelled | Email + SMS, shows what was kept and the refund | Email + WhatsApp | Dashboard |
| Refund sent | Email | | |
| Pre-arrival (24 to 48 h) | Email + SMS | | |
| Post-stay review request | Email | | |
| New review | | Email | Moderation queue |
| Payout paid | | Email with statement | |
| Invoice issued / overdue | | Email | |
| Google push failing | | | Email + WhatsApp |
| Feed price mismatch detected | | | Email |

Messages must state the cancellation policy and what is not refunded (the booking fee and the payment processing fee) in plain words in the confirmation.

---

## 16. Security and compliance

- HTTPS everywhere; Cloudflare WAF and rate limiting on login, search, booking lookup and payment endpoints.
- Argon2 password hashing; optional 2FA for hotel owners and admins.
- RBAC on every route; every hotel query scoped by hotel id (tested).
- Never store card data (Paystack handles it). Store provider references only.
- Webhook signature verification and replay protection. Store a **sanitised** payload only: keep event id, type, reference, amount, currency, status and fees; drop customer details, card authorisation objects (keep brand and last four digits only) and any token or secret fields. Default retention for payloads is 18 months; ledger entries are kept indefinitely. Confirm retention periods with a lawyer or accountant.
- Guest booking management: looking up a booking by reference plus email or phone never reveals personal details by itself. To view personal details, cancel or modify, the guest verifies with a one-time code sent to the booking's email or phone, or uses a signed, expiring link from the confirmation message. Rate limit lookups and code requests.
- Encrypt bank account numbers at rest; mask them in the UI.
- Input validation with Zod; output escaping; CSRF protection; secure, httpOnly cookies.
- Audit log for rate changes, refunds, payouts, settings and admin actions.
- Daily encrypted database backups with a tested restore; keep an off-site copy.
- **Nigeria Data Protection Act:** privacy policy, lawful basis, data retention rules, a data export/deletion process, and a breach response plan.
- Terms for guests and hotels, including commission, the non-refundable booking and processing fees (shown before payment), refunds and liability. Have a lawyer review them, including consumer-protection rules for cancellation fees.
- Tax: confirm VAT registration, invoicing and e-invoicing requirements with an accountant before launch.

---

## 17. Testing plan

| Area | Tests |
|---|---|
| Pricing | Golden cases in 7.4, property-based test that refund never exceeds paid and totals always balance |
| Ledger | Every posting balances; sum of all entries per booking is zero after complete and after cancel |
| Booking engine | **Concurrency:** 50 simultaneous holds on the last unit produce exactly one success. Hold expiry releases units. Block inventory never sold publicly |
| Payments | Duplicate webhook, bad signature, amount mismatch, late payment after expiry, missed webhook recovered by the verify job |
| Access control | Staff of hotel A cannot read or change hotel B across every extranet endpoint |
| Search | Availability matches the database for random date ranges; stop-sell and restrictions respected |
| Google | Price sent equals price on landing page for a sample of hotels and dates |
| E2E (Playwright) | Search → book → pay (test mode) → confirmation → cancel → refund |
| Load (k6) | At 200 concurrent searches and 20 concurrent bookings: search p95 under 800 ms, hotel offers p95 under 500 ms, hold p95 under 400 ms, payment initialise p95 under 1 s, error rate under 1% |
| Accessibility and mobile | Core flows work at 360 px wide and on a slow connection |

---

## 18. Environments, variables and accounts

Environments: `local` (Docker Compose), `staging`, `production`. Use separate keys for each. Paystack test keys everywhere except production.

### Accounts to open now (some take weeks)

- Paystack business account (and a Flutterwave account as backup)
- Google Cloud project with billing, Maps/Places/Geocoding keys (restrict keys, set quotas and billing alerts)
- Google Hotel Center connectivity partner application
- Cloudflare (DNS, CDN, WAF, R2)
- Email provider, SMS provider (for example Termii), WhatsApp Business Cloud API via Meta
- Sentry, uptime monitor, GitHub
- A company bank account for settlements and payouts

### Environment variables

```
DATABASE_URL=
REDIS_URL=
APP_BASE_URL=
APP_NAME=                       # brand name shown in the UI and emails (placeholder until decision 9)
AUTH_SECRET=

PAYSTACK_SECRET_KEY=
PAYSTACK_PUBLIC_KEY=
FLUTTERWAVE_SECRET_KEY=        # optional fallback

GOOGLE_MAPS_BROWSER_KEY=       # referrer restricted
GOOGLE_MAPS_SERVER_KEY=        # IP restricted (geocoding)
GOOGLE_HOTELS_CREDENTIALS=     # per Hotel Center requirements
GOOGLE_HOTELS_PARTNER_ID=

R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=
R2_PUBLIC_URL=

EMAIL_API_KEY=
SMS_API_KEY=
WHATSAPP_TOKEN=
WHATSAPP_PHONE_ID=

BANK_ACCOUNT_ENCRYPTION_KEY=
SENTRY_DSN=
```

Validate variables at startup with Zod. **Core** variables (database, Redis, app URL, auth secret) are always required. **Provider** variables (Paystack, Google, R2, email, SMS, WhatsApp, Sentry) are required only when that provider is enabled by its feature flag or when `NODE_ENV=production`. In local and test environments they may be empty and the console or sandbox adapter is used. `.env.example` lists every variable with a comment.

---

## 19. Build plan (phases and tickets)

Assumes 2 full-stack developers and a part-time designer. Adjust to your team. Phases 0 to 6 are about 14 weeks; phases 7 to 10 add about 8 weeks, with Google work overlapping.

### Phase 0: Foundations (weeks 1 to 2)

| Ticket | Task | Done when |
|---|---|---|
| T-001 | Turborepo + pnpm, TypeScript, ESLint, Prettier, Husky, all standard scripts (the `db:*` scripts are stubs that print a message and exit 0 until T-002) | `pnpm dev` runs web and worker |
| T-002 | Docker Compose (Postgres, Redis), the whole Prisma schema from section 6 in one initial migration, SQL constraints, minimal seed (default Settings) | `pnpm db:reset`, `db:migrate` and `db:seed` work on an empty database |
| T-003 | Env validation package, config loader reading `Setting` with defaults from section 2 | App fails fast on missing env; settings readable in code |
| T-004 | Auth.js, roles, RBAC helper (`requireRole`, `requireHotelAccess`) | Test: staff A cannot access hotel B |
| T-005 | GitHub Actions: lint, typecheck, test, build | Pipeline green on a pull request |
| T-006 | Design tokens, layout shell, shadcn setup | Public, extranet and admin shells render |
| T-007 | Sentry (DSN optional locally), Pino logging | Integration works locally with a test DSN or mock transport; a real Sentry event is checked once you provide the DSN |

### Phase 1: Hotels, rooms and inventory (weeks 3 to 4)

| Ticket | Task | Done when |
|---|---|---|
| T-101 | Seed: five South East states, cities (Enugu live), amenities | Seed script is repeatable |
| T-102 | Hotel profile CRUD + map picker (profile fields validated; submission rules are enforced in T-106) | A hotel profile can be created and edited |
| T-103 | Image upload to R2 with sharp resizing | Three sizes generated; WebP |
| T-104 | Room types, cancellation policies, rate plans CRUD | Policy rules validated by Zod |
| T-105 | Calendar grid + bulk edit (rates, units, stop-sell, restrictions) | Week edit in under 2 minutes on mobile |
| T-106 | Admin: approval queue, suspend/activate. "Submit for approval" requires at least 5 photos, one room type with a rate plan, calendar data, a CAC number, a TIN and a bank account whose name matches the business | Only `ACTIVE` hotels appear publicly; incomplete hotels cannot be submitted |
| T-107 | Staff invitations: owner invites by email (expiring single-use token, role OWNER or STAFF), accept flow, remove staff | Expired and reused tokens are rejected (tests) |

### Phase 2: Pricing and booking engine (weeks 5 to 6)

| Ticket | Task | Done when |
|---|---|---|
| T-201 | `packages/pricing`: `quote()` and `cancellation()` | Golden tests 7.4 pass |
| T-202 | Offers service: availability + prices for dates | Matches search SQL on random tests |
| T-203 | `holdBooking()` transaction | Rules and locks in 8.2 implemented |
| T-204 | State machine + `transition()` + audit log | Illegal transitions rejected |
| T-205 | `expire-holds` job | Units released; test passes |
| T-206 | Concurrency test (50 requests, 1 unit) | Exactly one success, repeatable |

### Phase 3: Payments, ledger and cancellations (weeks 7 to 8)

| Ticket | Task | Done when |
|---|---|---|
| T-301 | Paystack adapter: initialise, verify, refund | Works in test mode |
| T-302 | Webhook handler with signature and idempotency | Duplicate event changes nothing |
| T-303 | `confirmBooking()` transaction (8.3) | Late-payment edge case handled |
| T-304 | Ledger package with postings from section 9 | Every group balances (test) |
| T-305 | Cancel flow: preview, cancel, refund, inventory release | Both worked examples match |
| T-306 | `verify-pending-payments` and `process-refunds` jobs | Missed webhook recovered in test |
| T-307 | `complete-stays` daily job: move stays to `COMPLETED` after check-out and post the revenue ledger entries (injected clock in tests) | Ledger shows commission and booking fee revenue only after completion |

### Phase 4: Guest site (weeks 8 to 10)

| Ticket | Task | Done when |
|---|---|---|
| T-401 | Home, city page, search results, filters, approximate USD/GBP display (display only, hidden if the rate is unset or stale) | Correct results for Enugu seed data |
| T-402 | Map view with price pins (Google Maps; Leaflet fallback flag) | Pins sync with list |
| T-403 | Hotel page with live offers and policies | Prices equal `quote()` |
| T-404 | Checkout: details, price breakdown (including the processing fee and approximate USD/GBP), notice of what is not refunded, pay | Test payment completes |
| T-405 | Booking page, voucher PDF, manage/cancel with refund preview | Guest can cancel and see exact refund |
| T-406 | SEO basics: metadata, structured data, sitemap | Passes a structured-data check |

### Phase 5: Notifications (weeks 10 to 11)

| Ticket | Task | Done when |
|---|---|---|
| T-501 | Email, SMS, WhatsApp adapters + templates | Sent in sandbox |
| T-502 | Queue + logging + retries | Failed send is retried then flagged |
| T-503 | Confirmation, cancellation, reminder, hotel alerts | Messages arrive within 1 minute |

### Phase 6: Admin and finance (weeks 11 to 14)

| Ticket | Task | Done when |
|---|---|---|
| T-601 | Bookings admin, manual cancel and refund | Actions audited |
| T-602 | Payout generation, approval, bank file export | Payout equals ledger `HOTEL_PAYABLE` |
| T-603 | Hotel invoices (setup, subscription, featured) with VAT | PDF invoices; ledger entries |
| T-604 | Revenue and VAT reports from the ledger | Report matches section 7 examples |
| T-605 | Settings screen for section 2 rules | Changes apply to new quotes only |
| T-606 | Hotel extranet: bookings, payouts, invoices | Hotel sees correct statements |
| T-607 | Hotel plans and subscriptions (`HotelPlan`, `HotelSubscription`), entitlements such as a commission override, assign or cancel a plan, invoice hook | A Pro hotel gets its entitlement on new quotes |
| T-608 | Analytics events (search, hotel view, checkout started, payment success) with UTM capture and an admin funnel report by source | Funnel report matches test events; no personal data in events |

### Phase 7: Tourism content (weeks 15 to 16)

| Ticket | Task | Done when |
|---|---|---|
| T-701 | Guides, places, events models + admin editor (TipTap) | Editor publishes a guide in 10 minutes |
| T-702 | Public guide, place and events pages with "stay nearby" | Links to nearby hotels work |
| T-703 | Structured data (`Article`, `Event`, `TouristAttraction`) | Validates |
| T-704 | Share card generator (1080×1350, 1080×1920) | Cards generated on publish |
| T-705 | Interest form for cities not live | Entries visible in admin |

### Phase 8: Event blocks and reviews (weeks 17 to 18)

| Ticket | Task | Done when |
|---|---|---|
| T-801 | Event blocks (create, inventory move, `/e/{code}`, release job) | Block never oversold |
| T-802 | **Deferred: no promo codes in v1 (decision 5)** | Skipped |
| T-803 | Reviews with moderation and hotel reply | Only completed stays can review |

### Phase 9: Hardening and pilot (weeks 19 to 20)

| Ticket | Task | Done when |
|---|---|---|
| T-901 | Security review, dependency audit, pen test | No critical findings open |
| T-902 | Backups, restore drill, monitoring, alerts | Restore tested |
| T-903 | Load test with k6 | Meets targets in section 17 |
| T-904 | Onboard 5 to 10 Enugu hotels, fix extranet usability | Hotels update rates without help |
| T-905 | Legal: terms, privacy, NDPA checklist, tax setup | Signed off |

### Phase 10: Google integration (start the application in week 1; build weeks 15 to 22)

| Ticket | Task | Done when |
|---|---|---|
| T-1001 | Partner application and Hotel Center account | Account active |
| T-1002 | `GoogleHotelMap` and admin mapping tool | Hotels linked to Place IDs |
| T-1003 | Content, rate and availability push (via adapter) | Test hotel shows in Google's tools |
| T-1004 | Landing URLs and `Booking.utm`/`source` capture | Google bookings tagged |
| T-1005 | Accuracy checker job and admin screen | Mismatch alert fires in test |
| T-1006 | Pass Google quality review, launch pilot hotels | Prices live on Google for pilot hotels |

### Prompt starter for each ticket

> Implement ticket T-xxx from `OTA_SOFTWARE_BREAKDOWN.md`. Follow sections 0, 2 and the module description. Write the tests first. Money is integer kobo. All prices must come from `packages/pricing`. Do not change the Prisma schema without updating section 6 and adding a migration. Stop when the "Done when" condition passes and summarise what changed.

---

## 20. Decisions

Decisions 1 to 15 are answered. Decisions 16 to 18 are open items with a proposed default. Do not hard-code any value: defaults live in Settings.

| # | Decision | Answer | Status |
|---|---|---|---|
| 1 | VAT status | The company is VAT-registered. The platform charges VAT on its guest booking fee and on its commission to hotels | Decided |
| 2 | How hotels enter room prices | Before tax. The platform adds VAT on top | Decided |
| 3 | Service charge or state tax | None in v1 (`tax.state.rate` = 0) | Decided |
| 4 | Pay modes | Full prepayment only in v1 | Decided |
| 5 | Promo codes | None in v1. T-802 is deferred and the promo tables are not in the schema | Decided |
| 6 | Guest booking fee | ₦1,500 per booking | Decided |
| 7 | Hotel verification | CAC number, TIN and a bank account name that matches the business | Decided |
| 8 | Currency display | Naira charged. Approximate USD and GBP shown for reference only | Decided |
| 9 | Brand name | "Travel Igbo" is a working name and still a placeholder. Use `APP_NAME` | Decided (placeholder) |
| 10 | Commission on hotel cancellation penalties | None | Decided |
| 11 | Cancellation cap and priority | No platform cancellation fee, so what is kept (hotel penalty, booking fee, processing fee) can never exceed what was paid. No priority rule is needed | Decided (simplified) |
| 12 | No-show | Cancellation at time zero using the policy's last rule. Booking fee and processing fee are kept | Decided |
| 13 | Hotel- or platform-initiated cancellation | Full refund including booking fee and processing fee. No fee charged to the hotel | Decided |
| 14 | Largest single booking | ₦20,000,000. Larger groups use event blocks | Decided |
| 15 | Other answers | Commission 10% for every hotel. No platform cancellation fee. Booking fee not refunded on guest cancellation. Guest pays all payment processing fees. Payouts 3 days after check-out by manual bank transfer file | Decided |
| 16 | International card fees | Paystack charges more for international cards than the local formula used for the guest's fee line. Proposed default: the platform absorbs the shortfall, tracked in the ledger. Confirm Paystack's pass-through options in its documentation | Open (T-301, T-404) |
| 17 | Source of USD/GBP display rates | Proposed default: admin sets them in Settings; a daily job may refresh them from a provider later (**VERIFY**) | Open (T-401) |
| 18 | VAT on the processing fee line | Proposed default: no VAT added to the pass-through. Accountant to confirm | Open (T-201) |

---

## 21. Launch checklist

- [ ] All golden pricing tests pass and the ledger balances for every test booking
- [ ] Concurrency test passes in CI
- [ ] Duplicate and missed webhooks handled
- [ ] Paystack live keys set; a real small booking on the internal test hotel (`isTest = true`, hidden from search, reports and Google) paid and refunded end to end. The booking fee and its VAT still apply, so the total is the test room price plus VAT, ₦1,612.50 of booking fee and VAT, and the processing fee
- [ ] Booking confirmation shows price breakdown, taxes, the processing fee, the cancellation policy and exactly what is not refunded
- [ ] Hotel A cannot see hotel B's data
- [ ] Notifications arrive within 1 minute
- [ ] Backups run and a restore has been tested
- [ ] Terms, privacy policy and cancellation policy published and reviewed
- [ ] Tax and VAT setup confirmed with an accountant
- [ ] 20 or more Enugu hotels live with current rates and photos
- [ ] Guides for Enugu published and share cards ready
- [ ] Google price accuracy test passes for pilot hotels
- [ ] Monitoring and alerts reach a real person

---

## Changelog

**v1.2.1** (Auth.js adapter compatibility)
- Added the adapter-required optional `User.name`, `User.email`, `User.image`, mapped `User.emailVerified`, and `Session` relation in section 6. Existing email-backed accounts remain unique. Credentials sessions use JWT.

**v1.1** (review fixes)
- Rates are integer basis points; `bps()` uses integer maths only (7.1).
- Cancellation now has a cap and priority so retained never exceeds paid; ledger always balances (2, 7.1, 9). New golden tests with exact values (7.4).
- Added `cancelledBy`: hotel or platform cancellations refund in full (2, 8.4).
- Late payment recovery: `EXPIRED -> CONFIRMED` only through `recoverLatePayment()`, no double release of held units (8.1, 8.3).
- Price is locked at hold time; confirmation only validates the amount paid (M6, 2).
- Payments may be confirmed by a signed webhook or our own server-to-server verify call, never by the browser redirect (0, M7).
- Added roles and access matrix; replaced `HOTEL_STAFF`/`HOTEL_OWNER` platform roles with `HOTEL_USER` plus per-hotel `OWNER`/`STAFF` (5.1, 6).
- Schema: auth, invite, reset and 2FA tables; `RECEIVABLE`; non-negative inventory checks; `BigInt` money for bookings, payments, refunds; event block counters; `NotificationLog`; plans and subscriptions; promo redemptions; interest submissions; missing relations; `hotelPenaltyTaxKobo`; `isTest` hotel flag (6).
- Search restrictions and multi-room rules (10). Guest verification and payload retention rules (16). Measurable load targets (17).
- Environment validation is core plus per-provider (18). Brand name is a config placeholder.
- Tickets: T-001/T-002/T-102/T-106 clarified; added T-107, T-307, T-607, T-608. CSV import moved after pilot.
- Decisions 11 to 14 added (20). Launch payment test uses an internal test hotel (21).

**v1.2** (business answers applied)
- Removed the platform cancellation fee. On a guest cancellation the platform keeps the booking fee with its VAT and the processing fee; the hotel keeps its own policy penalty (2, 7, 9).
- The guest pays the payment processing fee as a separate line, grossed up with the local-card formula and capped (7.1). Ledger account `PAYMENT_FEES_RECOVERED` offsets the provider's fee (9). Worked examples and golden tests recalculated (7.2 to 7.4); every value checked by script.
- `bps()` now checks its intermediate product. Hotel prices are entered before tax. The company is VAT-registered (2).
- Promo codes removed from v1: `PromoCode` and `PromoRedemption` dropped from the schema, T-802 deferred.
- Hotel approval requires a CAC number, a TIN and a bank account whose name matches the business. Bank account numbers are stored encrypted, with last four digits only for display (6, M2, T-106).
- Approximate USD and GBP display from `fx.*` settings; never charged or sent to Google (2, M4, T-401).
- Event-block late-payment recovery and post-release cancellation defined (M9, 8.3). `closedToDeparture` with no checkout rate row defined (10). M4 wording no longer says checkout "recomputes". Admin endpoint label defers to the access matrix (11). `Payment.raw` and `WebhookEvent.payload` limited to sanitised fields (6).
- T-007 acceptance reworded so it can pass without a Sentry account.
- All decisions recorded (20). New open items 16 to 18 have proposed defaults.
