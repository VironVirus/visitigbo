# AGENTS.md: Project rules for AI coding tools

Hotel booking platform (OTA) for the South East of Nigeria, Enugu first.
This file is read at the start of **every** session. If these rules conflict with anything you were told in chat, stop and ask.

> Copy or symlink this file under the name your tool expects: `AGENTS.md` (Codex), `CLAUDE.md` (Claude Code), `GEMINI.md` (Gemini CLI). If your tool does not load a rules file automatically (for example Antigravity), tell it in the first message: "Read AGENTS.md and follow it for the whole session."

---

## 1. The three files that run this project

| File | Role | Who edits it |
|---|---|---|
| `OTA_SOFTWARE_BREAKDOWN.md` | The specification. **Source of truth** for rules, data model, money logic, tickets | Human, or AI only when a human approves a spec change |
| `AGENTS.md` (this file) | How to work: guardrails, workflow, definition of done | Human |
| `BUILD_PROGRESS.md` | Live tracker: what is done, decisions, assumptions, deviations, session log | AI updates it at the end of every session |

**Read order at the start of every session:**
1. `AGENTS.md` (this file)
2. `BUILD_PROGRESS.md` (find the current phase and the next unchecked ticket)
3. The spec sections named in the ticket (use the section numbers in the phase prompt)

Do not rely on memory of earlier sessions. Re-read these files every time.

---

## 2. What we are building (one paragraph)

A hotel marketplace for South Eastern Nigeria (Enugu, Anambra, Imo, Abia, Ebonyi; Enugu live first). Guests search, compare on a map, pay online and get confirmation. Hotels manage rooms, rates and availability in an extranet. The company earns 10% commission on completed stays, a guest booking fee (kept even when a booking is cancelled), and hotel setup, subscription and listing fees. There is no platform cancellation fee. Taxes and payment processing fees are added on top of the guest's price and passed on, never counted as revenue. Prices are pushed to Google so the platform's price shows on hotels' Google Maps/Search listings. A tourism content engine (guides, places, events) supports social media and search traffic.

---

## 3. Invariants (never break these)

1. **Money is an integer in kobo.** Never use floats, `Number` with decimals, or `toFixed` for money. Use the `Kobo` type. Rates (commission, VAT, fee percentages) are integer **basis points** (1000 = 10%, 750 = 7.5%) and are applied only through `bps()` in `packages/pricing`.
2. **One pricing function.** Every price, tax, fee, commission and refund comes from `packages/pricing` (`quote()`, `cancellation()`). Never calculate money anywhere else, including the UI, the Google feed, reports and tests (tests assert against fixed expected values, not by re-implementing the formula).
3. **Business rules come from the `Setting` table** with the defaults in spec section 2. Never hard-code commission, fees, VAT, hold minutes or cancellation percentages.
4. **Stay dates are `DATE` values in `Africa/Lagos`.** Never store or compare a stay date as a timestamp.
5. **Inventory changes happen only inside a database transaction with row locks** (`SELECT ... FOR UPDATE`, rows ordered by date). Only `packages/booking` may change `InventoryDay` counts.
6. **Payments are confirmed only by a server-verified provider event:** a signed webhook, or our own server-to-server verify call (the verify job). Never by the browser redirect. Verify the signature (webhooks), amount, currency and reference against the booking's stored total. Every handler is idempotent (use `WebhookEvent`).
7. **Every money movement posts balanced double-entry ledger lines** (spec section 9). Finance reports read from the ledger, not from booking fields.
8. **Every hotel-scoped query is filtered by the user's hotel ids and role.** There must be an automated test proving hotel A cannot read or change hotel B.
9. **Bookings store immutable snapshots** (`pricingSnapshot`, `policySnapshot`). Never recompute an existing booking's price from current settings.
10. **Booking status changes only through `transition()`**, which enforces the state machine (spec 8.1) and writes an `AuditLog` row.
11. **Taxes and payment processing fees are never revenue.** Taxes are recorded as liabilities (`VAT_PAYABLE`) or passed to the hotel. The processing fee charged to the guest is recorded in `PAYMENT_FEES_RECOVERED` against the provider's fee.
12. **Never store card data, secrets or full bank details in logs.** Encrypt bank account numbers at rest.

If a task would require breaking an invariant, stop and ask the human.

---

## 4. Workflow for every ticket

Work on **one ticket at a time**, in the order in `BUILD_PROGRESS.md`.

1. **Plan.** Write a short plan: the files you will create or change and the tests you will write. Keep it under 15 lines. If the plan touches anything outside the ticket's scope, justify it or drop it.
2. **Test first** for anything involving money, inventory, bookings, payments, access control or webhooks. Write the failing test, then make it pass.
3. **Implement** the smallest change that satisfies the ticket's "Done when" condition in the spec.
4. **Run the full check suite** (section 6). All of it must pass.
5. **Update `BUILD_PROGRESS.md`:** tick the ticket, add notes, and log any assumption, deviation or open question.
6. **Commit** with the ticket number: `T-203: hold booking transaction with row locks`. One ticket per commit (more commits are fine; mixing tickets is not).
7. **Stop at the end of the phase** and produce the phase report (section 9). Do not start the next phase until the human confirms.

### Scope discipline

- Build only what the ticket asks. No extra features, no "nice to have", no refactors of unrelated code.
- If you notice a missing requirement, a bug elsewhere or a better design, **write it under "Proposed changes" in `BUILD_PROGRESS.md`** and carry on. Do not act on it without approval.
- Do not add a dependency without adding a line to the "Dependencies added" table in `BUILD_PROGRESS.md` (name, version, why). Prefer what is already in the stack.
- Do not edit past migrations. Add a new one.
- Do not change the Prisma schema without also updating spec section 6 and adding a migration. Both go in the same commit.

---

## 5. Stop-and-ask triggers

Stop and ask the human (do not guess, do not work around) when:

- The spec is unclear, incomplete or contradicts itself. (The spec is version 1.1; read its Changelog to see what was already fixed.)
- A decision in spec section 20 is needed and is not marked decided in `BUILD_PROGRESS.md`.
- A third-party detail marked **VERIFY** cannot be confirmed from official documentation.
- A task needs credentials, accounts, legal text, tax advice or a real payment that the human must provide.
- A test keeps failing and you are tempted to weaken, skip or delete it.
- You think an invariant in section 3 should change.
- The work will take more than one phase or will touch more than ~25 files (the initial scaffolding in T-001 and T-002 is exempt).

When you ask, give: what you were doing, what is unclear, 2 or 3 options, and your recommendation.

---

## 6. Definition of done

A ticket is done only when **all** of these are true:

- [ ] The ticket's "Done when" condition in the spec passes.
- [ ] `pnpm typecheck` passes with no errors.
- [ ] `pnpm lint` passes with no errors.
- [ ] `pnpm test` passes (unit and integration). New code has tests; money, inventory, booking, payment and access-control code has tests written first.
- [ ] `pnpm build` passes.
- [ ] If the schema changed: a migration exists, `pnpm db:reset && pnpm db:migrate && pnpm db:seed` works on an empty database, and spec section 6 is updated.
- [ ] No `TODO`, `FIXME`, commented-out code, `console.log`, `any` in money/booking/payment code, or skipped tests left behind (anything deliberately deferred is listed in `BUILD_PROGRESS.md`).
- [ ] UI work: works at 360 px wide, keyboard accessible, has loading and error states.
- [ ] `BUILD_PROGRESS.md` is updated.

**Standard scripts** (created in T-001 and kept working; the `db:*` scripts are stubs that print a clear message and exit 0 until T-002, and `db:seed` grows in T-101): `pnpm dev`, `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, `pnpm db:migrate`, `pnpm db:seed`, `pnpm db:reset`.

---

## 6.1 Things that must never happen

- Skipping, weakening or deleting a test to make a build pass.
- Mocking the database in the concurrency test or in any test that checks inventory, holds or ledger balances. These use a real Postgres.
- Swallowing errors with an empty `catch`, or returning success when a payment, refund or inventory operation failed.
- Skipping webhook signature verification, even "temporarily" or in development.
- Logging secrets, card data, bank account numbers or full personal data.
- Inventing a third-party API endpoint, header, field name or payload shape. If you cannot verify it from official docs, build the adapter interface plus a clearly marked stub and record it in `BUILD_PROGRESS.md`.
- Using `Math.random()` for booking references or tokens (use `crypto`).
- Using `force-push`, rewriting history, or committing `.env` files.
- Changing the meaning of a business rule (for example the commission rate) because it seems more sensible. Business rules change only by human decision, recorded in `BUILD_PROGRESS.md`.

---

## 7. Code conventions

- **Language:** TypeScript with `strict` on. No `any` in `packages/pricing`, `packages/booking`, `packages/payments` or `packages/ledger`.
- **Validation:** Zod at every boundary (API input, webhooks, environment, settings JSON). Share schemas between client and server.
- **Errors:** throw typed errors (`BookingError('SOLD_OUT')`, `PaymentError(...)`). API responses use `{ error: { code, message } }`. Never leak stack traces or internals to clients.
- **Where code lives:**
  - Pure money logic: `packages/pricing` (no database access).
  - Transactions that change inventory/bookings: `packages/booking`.
  - Provider code: `packages/payments`, `packages/notifications`, `packages/google-hotels`. Always behind an interface so providers can be swapped.
  - Raw SQL: only in `packages/db` and `packages/booking`.
  - Route handlers stay thin: validate, authorise, call a package function, return.
- **Naming:** money fields end in `Kobo`; dates for stays are `checkIn`/`checkOut`/`date` as `DATE`; booleans read as questions (`isLive`, `closed`).
- **Time:** use one helper module for Lagos dates and "now". Never call `new Date()` inside business logic; inject a clock so tests can control time.
- **Logging:** structured (Pino). Include `bookingId`, `hotelId`, `requestId`. No personal data or secrets.
- **Tests:** unit tests beside the code; integration tests use a real Postgres and Redis from Docker Compose; E2E in `apps/web/e2e`.
- **Comments:** explain why, not what. Reference the spec section for non-obvious rules (for example `// spec 8.3: late payment after expiry`).
- **UI:** mobile first, Tailwind + shadcn/ui, loading/empty/error states for every data view, forms validated client and server.

---

## 8. Third-party rule (VERIFY items)

Google Hotel Center, Paystack, WhatsApp Cloud API, SMS providers and tax rules change. For each:

1. Open the current official documentation and read the relevant pages.
2. Write what you verified (with the page title and date) in `BUILD_PROGRESS.md` under "Verified third-party details".
3. Build against an interface (`PaymentProvider`, `GoogleHotelsGateway`, `Notifier`). Use sandbox/test mode.
4. If you cannot access or verify something, stop at the interface plus a stub and ask the human.

Tax and legal: you do not decide VAT treatment, legal wording or tax filing. Implement the configurable rules in the spec and flag questions for the human (accountant/lawyer).

---

## 9. Reports

### End of every session (short)

```
SESSION REPORT
Phase / tickets worked:
Completed (with commit hashes):
Not completed and why:
Tests: <command> -> <result>
Assumptions added (also in BUILD_PROGRESS.md):
Deviations from the spec (also in BUILD_PROGRESS.md):
Proposed changes (not acted on):
Questions for the human:
Next ticket:
```

### End of every phase (full)

The session report plus:
- Files created or changed (grouped by package).
- How to run and try it (exact commands and URLs).
- Which invariants (section 3) this phase touched and the tests that protect them.
- The "gate" checks the human should perform before the next phase.

---

## 10. Human-only tasks (do not attempt, remind the human)

- Opening accounts: Paystack, Google Cloud (billing, Maps keys), Google Hotel Center partner application, Cloudflare, email, SMS, WhatsApp Business, Sentry.
- Setting real API keys and production secrets.
- Legal review (terms, privacy policy, cancellation policy wording) and tax/VAT confirmation.
- Onboarding real hotels and entering real rates.
- Approving any spec change, and any decision from spec section 20.

If a phase needs one of these first, say so at the start of the phase and continue only with the parts that do not depend on it.

---

## 11. If you get lost

1. Re-read this file, `BUILD_PROGRESS.md` and the ticket in the spec.
2. Run the full check suite to see the true state.
3. Compare what you were about to do with the ticket's "Done when" condition. If it is not needed for that condition, do not do it.
4. If still unsure, stop and ask (section 5).
