# BUILD_PROGRESS.md

Live tracker for the OTA build. **The AI updates this file at the end of every session.** The human reviews it before approving the next phase.

Spec: `OTA_SOFTWARE_BREAKDOWN.md` · Rules: `AGENTS.md`

---

## 1. Status

| Field | Value |
|---|---|
| Current phase | Phase 0 |
| Next ticket | Gate 0 review, then T-101 |
| Last updated | 2026-12-21 |
| Last green check (typecheck, lint, test, build) | 2026-12-21 / T-007 |
| Blocked by | Human Gate 0 review before Phase 1; real Sentry delivery check waits for a human-provided DSN |
| Spec version | 1.2.1 |

Legend: `[-]` deferred · `[ ]` not started · `[~]` in progress · `[x]` done and checks pass · `[!]` blocked (reason in notes)

---

## 2. Phase gates (the human ticks these)

A phase is only closed when the human has checked the gate and ticked it.

- [ ] **Gate 0:** `pnpm dev` runs web and worker; CI is green; RBAC test proves hotel A cannot access hotel B.
- [ ] **Gate 1:** A hotel can be created, approved and given rooms, rates and a week of inventory on a phone in a reasonable time. Only ACTIVE hotels in live cities are visible.
- [ ] **Gate 2:** Golden pricing tests pass and match the spec examples to the kobo. 50 concurrent holds on one unit produce exactly one success.
- [ ] **Gate 3:** Test-mode payment confirms a booking by webhook; duplicate webhook changes nothing; cancellation refund matches the spec example; every ledger group balances.
- [ ] **Gate 4:** A guest can search, book, pay (test mode), receive a confirmation page and cancel, seeing the exact fee and refund first. E2E test passes.
- [ ] **Gate 5:** Confirmation, cancellation and reminder messages arrive (sandbox) and state the policy and what is not refunded.
- [ ] **Gate 6:** Admin can run a payout, issue invoices and see revenue/VAT reports that match the ledger.
- [ ] **Gate 7:** An editor can publish a guide and event; pages pass structured-data checks; share cards generate.
- [ ] **Gate 8:** Event blocks never oversell; reviews only from completed stays.
- [ ] **Gate 9:** Security review, backups/restore drill, load test and legal/tax sign-off done.
- [ ] **Gate 10:** Google mapping, feeds, landing URLs and accuracy checks work for pilot hotels; Google quality review passed.

---

## 3. Tickets

### Phase 0: Foundations
- [x] T-001 Turborepo + pnpm, TypeScript, ESLint, Prettier, Husky, standard scripts (`db:*` scripts are stubs until T-002)
- [x] T-002 Docker Compose (Postgres, Redis), the whole Prisma schema (spec section 6) in one initial migration, SQL constraints, minimal seed (default Settings)
- [x] T-003 Env validation package, config loader reading `Setting` with spec section 2 defaults
- [x] T-004 Auth.js, roles, RBAC helpers (`requireRole`, `requireHotelAccess`) + cross-hotel access test
- [x] T-005 GitHub Actions: lint, typecheck, test, build ([PR #1 check passed](https://github.com/VironVirus/visitigbo/actions/runs/50755658588))
- [x] T-006 Design tokens, layout shells (public, extranet, admin), shadcn setup
- [x] T-007 Sentry (DSN optional locally) and Pino logging; mock-transport event verified, real Sentry event pending DSN

### Phase 1: Hotels, rooms and inventory
- [ ] T-101 Seed: five South East states, cities (Enugu live), amenities
- [ ] T-102 Hotel profile CRUD, map picker (profile fields validated; submission rules are enforced in T-106)
- [ ] T-103 Image upload to R2 with sharp resizing (3 sizes, WebP)
- [ ] T-104 Room types, cancellation policies, rate plans CRUD
- [ ] T-105 Calendar grid and bulk edit (rates, units, stop-sell, restrictions)
- [ ] T-106 Admin approval queue, suspend/activate; "submit for approval" requires 5+ photos, a room type with a rate plan, calendar data, a CAC number, a TIN and a bank account whose name matches the business
- [ ] T-107 Staff invitations (expiring single-use token, roles OWNER/STAFF)

### Phase 2: Pricing and booking engine
- [ ] T-201 `packages/pricing`: `quote()` and `cancellation()` with golden tests
- [ ] T-202 Offers service (availability + prices for dates)
- [ ] T-203 `holdBooking()` transaction
- [ ] T-204 State machine, `transition()`, audit log
- [ ] T-205 `expire-holds` job
- [ ] T-206 Concurrency test (50 requests, 1 unit)

### Phase 3: Payments, ledger and cancellations
- [ ] T-301 Paystack adapter: initialise, verify, refund
- [ ] T-302 Webhook handler with signature check and idempotency
- [ ] T-303 `confirmBooking()` transaction (including late-payment case)
- [ ] T-304 Ledger package and postings (spec section 9)
- [ ] T-305 Cancel flow: preview, cancel, refund, inventory release
- [ ] T-306 `verify-pending-payments` and `process-refunds` jobs
- [ ] T-307 `complete-stays` daily job and revenue ledger postings

### Phase 4: Guest site
- [ ] T-401 Home, city page, search results, filters, approximate USD/GBP display
- [ ] T-402 Map view with price pins (Leaflet fallback flag)
- [ ] T-403 Hotel page with live offers and policies
- [ ] T-404 Checkout with price breakdown (including processing fee), notice of what is not refunded, payment
- [ ] T-405 Booking page, voucher PDF, manage/cancel with refund preview
- [ ] T-406 SEO basics: metadata, structured data, sitemap

### Phase 5: Notifications
- [ ] T-501 Email, SMS, WhatsApp adapters and templates
- [ ] T-502 Queue, logging, retries
- [ ] T-503 Confirmation, cancellation, reminder and hotel alerts

### Phase 6: Admin and finance
- [ ] T-601 Bookings admin, manual cancel and refund
- [ ] T-602 Payout generation, approval, bank file export
- [ ] T-603 Hotel invoices (setup, subscription, featured) with VAT
- [ ] T-604 Revenue and VAT reports from the ledger
- [ ] T-605 Settings screen for spec section 2 rules
- [ ] T-606 Extranet: bookings, payouts, invoices
- [ ] T-607 Hotel plans, subscriptions and entitlements
- [ ] T-608 Analytics events, UTM capture and funnel report

### Phase 7: Tourism content
- [ ] T-701 Guides, places, events models and admin editor
- [ ] T-702 Public guide, place and events pages with "stay nearby"
- [ ] T-703 Structured data (Article, Event, TouristAttraction)
- [ ] T-704 Share card generator (1080x1350, 1080x1920)
- [ ] T-705 Interest form for cities not live

### Phase 8: Event blocks and reviews
- [ ] T-801 Event blocks (create, inventory move, `/e/{code}`, release job)
- [-] T-802 Deferred: no promo codes in v1 (decision 5)
- [ ] T-803 Reviews with moderation and hotel reply

### Phase 9: Hardening and pilot
- [ ] T-901 Security review, dependency audit, pen test
- [ ] T-902 Backups, restore drill, monitoring, alerts
- [ ] T-903 Load test with k6
- [ ] T-904 Onboard pilot hotels and fix extranet usability
- [ ] T-905 Legal pages, NDPA checklist, tax setup (human sign-off)

### Phase 10: Google integration
- [ ] T-1001 Partner application and Hotel Center account (human task)
- [ ] T-1002 `GoogleHotelMap` and admin mapping tool
- [ ] T-1003 Content, rate and availability push via adapter
- [ ] T-1004 Landing URLs and `Booking.utm`/`source` capture
- [ ] T-1005 Accuracy checker job and admin screen
- [ ] T-1006 Pass Google quality review and launch pilot hotels

---

## 4. Decisions (from spec section 20)

Decisions 1 to 15 are answered. 16 to 18 are open items with a proposed default. Do not hard-code values: defaults live in Settings. If an open item blocks you, use the proposed default, record it under Assumptions and tell me.

| # | Decision | Answer | Status |
|---|---|---|---|
| 1 | VAT status | Company is VAT-registered. Platform charges VAT on guest fees and on commission to hotels | Decided |
| 2 | How hotels enter room prices | Before tax; platform adds VAT on top | Decided |
| 3 | Service charge or state tax | None in v1 | Decided |
| 4 | Pay modes | Full prepayment only | Decided |
| 5 | Promo codes | None in v1 (T-802 deferred) | Decided |
| 6 | Guest booking fee | ₦1,500 per booking | Decided |
| 7 | Hotel verification | CAC number, TIN, bank account name matching the business | Decided |
| 8 | Currency display | Naira charged; approximate USD and GBP shown for reference | Decided |
| 9 | Brand name | "Travel Igbo" is a working name only; use `APP_NAME` | Decided (placeholder) |
| 10 | Commission on hotel penalties | None | Decided |
| 11 | Cancellation cap and priority | No platform cancellation fee; nothing kept can exceed what was paid | Decided (simplified) |
| 12 | No-show | Cancellation at time zero with the policy's last rule; booking fee and processing fee kept | Decided |
| 13 | Hotel- or platform-initiated cancellation | Full refund including booking fee and processing fee; no fee to the hotel | Decided |
| 14 | Largest single booking | ₦20,000,000 | Decided |
| 15 | Other | Commission 10% for all hotels; no platform cancellation fee; booking fee not refunded on guest cancellation; guest pays all processing fees; payouts 3 days after check-out by manual bank transfer file | Decided |
| 16 | International card fees | Proposed default: platform absorbs the shortfall vs the local-card formula; confirm Paystack's options | Open (T-301, T-404) |
| 17 | Source of USD/GBP display rates | Proposed default: admin sets them in Settings; daily refresh job later (VERIFY) | Open (T-401) |
| 18 | VAT on the processing fee line | Proposed default: none added; accountant to confirm | Open (T-201) |

---

## 5. Human tasks

- [ ] Paystack business account (test keys now, live keys before launch)
- [ ] Google Cloud project, billing, Maps/Places/Geocoding keys (restricted, with quotas and billing alerts)
- [ ] Google Hotel Center connectivity partner application submitted
- [ ] Cloudflare (DNS, CDN, WAF, R2 bucket)
- [ ] Email provider account
- [ ] SMS provider account (for example Termii)
- [ ] WhatsApp Business Cloud API (Meta)
- [ ] Sentry and uptime monitor
- [ ] Company bank account for settlements and payouts
- [ ] Accountant: VAT registration, invoicing and e-invoicing requirements
- [ ] Lawyer: terms, privacy policy, cancellation policy (including the non-refundable booking and processing fees)
- [ ] 20+ pilot hotels agreed in Enugu

---

## 6. Verified third-party details

(AI adds one row each time it confirms something from official documentation.)

| Date | Service | What was verified | Source page |
|---|---|---|---|
| 2026-12-21 | Auth.js | Next.js setup uses `next-auth@beta`, `auth.ts` and an App Router route. Credentials require JWT sessions and custom verification. The official Prisma adapter schema uses `User.emailVerified` and `User.image`, which differ from spec section 6. | [Installation](https://authjs.dev/getting-started/installation?framework=Next.js), [Credentials](https://authjs.dev/getting-started/providers/credentials), [Prisma adapter](https://authjs.dev/getting-started/adapters/prisma) |
| 2026-12-21 | Tailwind and shadcn/ui | Tailwind v4 on Next.js uses `@tailwindcss/postcss`; shadcn/ui uses `components.json` and semantic CSS variables. | [Tailwind Next.js installation](https://tailwindcss.com/docs/installation/framework-guides/nextjs), [shadcn manual installation](https://ui.shadcn.com/docs/installation/manual) |
| 2026-12-21 | Sentry and Pino | Next.js App Router server instrumentation uses `instrumentation.ts`, server config and `captureRequestError`; Node SDK supports a custom transport; Pino emits structured JSON. | [Sentry Next.js manual setup](https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/), [Sentry options](https://docs.sentry.io/platforms/javascript/configuration/options/), [Pino](https://getpino.io/) |

---

## 7. Dependencies added

| Package | Version | Why | Ticket |
|---|---|---|---|
| turbo | 2.11.17 | Monorepo task orchestration | T-001 |
| husky | 9.1.7 | Git pre-commit lint hook | T-001 |
| prettier | 3.10.3 | Formatting | T-001 |
| next | 16.5.3 | Web app | T-001 |
| react, react-dom | 19.3.1 | Web rendering | T-001 |
| typescript | 5.9.3 | Strict type checking | T-001 |
| eslint, @eslint/js | 9.39.5 | Linting | T-001 |
| typescript-eslint | 8.76.0 | TypeScript lint rules | T-001 |
| vitest | 4.1.12 | Test runner | T-001 |
| tsx | 4.23.16 | Worker development runner | T-001 |
| @types/node | 24.19.5 | Node type definitions | T-001 |
| @types/react | 19.3.4 | React type definitions | T-001 |
| @types/react-dom | 19.3.0 | React DOM type definitions | T-001 |
| prisma, @prisma/client | 6.19.3 | Schema, migration and database client | T-002 |
| zod | 4.6.7 | Validate environment and Settings values | T-003 |
| next-auth | 5.0.0-beta.32 | Auth.js credentials sign-in and sessions | T-004 |
| argon2 | 0.45.3 | Verify password hashes | T-004 |
| @auth/prisma-adapter | 2.11.3 | Persist Auth.js OAuth accounts and verification tokens | T-004 |
| tailwindcss, @tailwindcss/postcss | 4.3.5 | Responsive styling and PostCSS integration | T-006 |
| postcss | 8.5.35 | Tailwind's PostCSS host | T-006 |
| class-variance-authority | 0.7.1 | shadcn Button variants | T-006 |
| cn | 0.5.2 | Merge shadcn component classes | T-006 |
| radix-ui | 1.9.1 | shadcn Button Slot support | T-006 |
| @sentry/nextjs | 11.28.0 | Capture web server errors when enabled | T-007 |
| @sentry/node | 11.28.0 | Capture worker errors with optional DSN | T-007 |
| pino | 10.4.0 | Structured, allowlisted server logs | T-007 |

---

## 8. Assumptions

Anything not stated in the spec that the AI had to assume. The human reviews these.

| # | Ticket | Assumption | Approved? |
|---|---|---|---|
| 1 | T-006 | Neutral and green tokens are provisional while `APP_NAME` remains a working name. | Pending brand decision |

---

## 9. Deviations from the spec

Only with human approval. Record what changed and why. If the spec itself changes, update the spec file in the same commit.

| # | Ticket | Spec section | Deviation | Approved by | Date |
|---|---|---|---|---|---|
| | | | | | |

---

## 10. Proposed changes (not acted on)

Ideas, bugs elsewhere and missing requirements noticed while working. Do not build these without approval.

| # | Ticket | Proposal | Status |
|---|---|---|---|
| 1 | T-201 | Decision 15 says 10% commission for every hotel while section 6 and T-607 allow an override. Reconcile before pricing work. | open |
| 2 | T-201 | Section 7.1 hard-codes the minimum transaction threshold outside Settings. Define it as configuration after verifying provider rules. | open |

---

## 11. Known issues

| # | Where | Issue | Severity | Ticket to fix |
|---|---|---|---|---|
| 1 | T-001 | Browser test scripts remain ticket-scoped placeholders. | low | Phase 4 |
| 2 | M1 | Google sign-in, magic links, login rate limiting and optional 2FA are not yet implemented. T-004 acceptance covers cross-hotel RBAC, which passes. | medium | Future auth ticket |
| 3 | T-007 | Browser-side Sentry capture and real Sentry delivery are not verified; the server and worker integration passed with a mock transport. | medium | Human DSN / later instrumentation |

---

## 12. Session log

| Date | Phase / tickets | Result | Commit | Notes |
|---|---|---|---|---|
| 2026-12-21 | Phase 0 / T-001 | Web and worker start; typecheck, lint, test, build and formatting checks pass. | T-001 commit | Repository initialised; startup smoke tests added; database scripts remain stubs until T-002. |
| 2026-12-21 | Phase 0 / T-002 | Postgres and Redis healthy; initial migration, reset, seed, real-database tests, typecheck, lint and build pass. | T-002 commit | Schema matches spec section 6. Seed preserves edited Settings. |
| 2026-12-21 | Phase 0 / T-003 | Environment validation and Settings loader tested; typecheck, lint, test and build pass. | T-003 commit | Core variables checked at build/startup, provider variables at server startup. |
| 2026-12-21 | Phase 0 / T-004 | Partial: credentials sign-in, current actor lookup and hotel access test pass; official Prisma adapter schema mismatch found. | T-004 partial commit | Waiting for human choice on approved spec and migration change versus custom adapter. |
| 2026-12-21 | Phase 0 / T-004 | Adapter schema updated; empty-database reset, migrate and seed, cross-hotel test, typecheck, lint, test, build pass. | T-004 follow-up commit | OAuth and magic links require later implementation and provider setup. |
| 2026-12-21 | Phase 0 / T-005 | GitHub Actions workflow created with Postgres and Redis services; YAML and local checks pass; web and auth endpoints return HTTP 200 while worker starts. | T-005 partial commit | No Git remote, so a pull request pipeline cannot yet be verified. |
| 2026-12-21 | Phase 0 / T-005 | Pull request CI check passed on GitHub. | T-005 follow-up commit | [PR #1](https://github.com/VironVirus/visitigbo/pull/1); run 50755658588. |
| 2026-12-21 | Phase 0 / T-006 | Public, extranet and admin shells render; shell test, full suite and 360 px browser checks pass. | T-006 commit | shadcn Button generated by official CLI; no horizontal overflow at 360 px. |
| 2026-12-21 | Phase 0 / T-007 | Worker Sentry event reaches a mock transport without message or source context; Pino allowlist test, full suite and build pass. | T-007 commit | Real Sentry delivery deferred until DSN is supplied. |

---

## 13. Spec versions

| Version | Date | Summary |
|---|---|---|
| 1.0 | (first release) | Initial specification |
| 1.1 | (date) | Fixes from the kickoff review: basis-point maths, cancellation cap and priority, `cancelledBy`, late-payment recovery, locked price, verify-job confirmation path, access matrix and roles, schema additions, search rules, guest verification, payload retention, load targets, environment validation, new tickets T-107, T-307, T-607, T-608, decisions 11 to 14. See the spec Changelog. |
| 1.2 | (date) | Business answers applied: no platform cancellation fee, guest-paid processing fee, booking fee kept on cancellation, promo codes removed from v1, hotel verification and encrypted bank details, USD/GBP display, decisions 1 to 15 recorded, new open items 16 to 18. See the spec Changelog. |
| 1.2.1 | 2026-12-21 | Auth.js adapter compatibility fields and Session model in spec section 6. |
