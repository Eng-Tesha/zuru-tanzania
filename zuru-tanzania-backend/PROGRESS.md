# Zuru Tanzania backend - progress & handoff

Read this first when resuming. Last updated: 2026-12-17.

## What this is
REST API for a Tanzanian tourism/travel booking platform. Node 22, Express 5, PostgreSQL 16, plain SQL via `pg` (no ORM), Zod 4 validation, JWT access tokens + rotating opaque refresh tokens.
Assumption made at kickoff: "Zuru Tanzania" = tourism & travel booking (safaris, treks, beach/culture tours). Currency is TZS.

## Status: backend boots; core + newer modules implemented (DB tests not re-run since newer modules landed)

| Area | State | Files |
|---|---|---|
| Config, DB pool, migrations | done | `src/config/*`, `src/db/migrate.js`, `src/db/migrations/001_init.sql` |
| Auth (register/login/refresh/logout/me/change-password) | done | `src/modules/auth` |
| Google Sign-In (ID token verification, find-or-create user) + public `GET /api/config` flags | done | `auth.routes.js`, `src/modules/config/routes.js` |
| Roles: user / operator / admin | done | `src/middleware/auth.js` |
| Destinations CRUD + regions | done | `src/modules/destinations` |
| Tours CRUD, filters, sort, departures | done | `src/modules/tours` |
| Bookings (atomic seat reservation, cancel, complete, 30-min expiry sweep) | done | `src/modules/bookings` |
| Mobile-money payments (mock + Pesapal + Selcom + Daraja providers, signed/verified webhooks, idempotent) | done | `src/modules/payments` |
| Reviews (only after completed booking, rating aggregates) | done | `src/modules/reviews` |
| Image uploads (local disk, multer, magic-byte sniffing; destination/tour/user/place, absolute URLs) | done | `src/modules/uploads/uploads.routes.js`, `src/middleware/upload.js`, `014_images_place_owner.sql` |
| Admin API (stats, users, payments, maintenance) | done | `src/modules/admin` |
| Seed data (6 destinations, 6 tours, 3 demo users) | done | `src/db/seed.js` |
| Price tiers (resident/non-resident/child) | done | `src/modules/bookings/pricing.service.js`, `002_booking_details.sql` |
| Promo codes (percent/fixed, limits, date windows) | done | `src/modules/promos` |
| Deposit / partial payments | done | `bookings.service.js`, `payments.service.js` |
| Per-traveller manifest | done | `src/modules/bookings/bookings.service.js`, `002_booking_details.sql` |
| Password reset + email verification | done | `src/modules/auth/auth.tokens.js`, auth routes |
| Notification outbox + mailer | done | `src/modules/notifications`, `src/utils/mailer.js` |
| Real Pesapal refunds | done | `providers/pesapal.js` refund(), `POST /payments/:id/refund` |
| Postgres full-text search | done | `005_fulltext_search.sql`, tours routes |
| Structured logging + global rate limiting | done | `src/config/logger.js`, `src/middleware/logging.js` |
| Docker + docker-compose + CI | done | `Dockerfile`, `docker-compose.yml`, repo-root `.github/workflows/ci.yml` |
| OpenAPI spec + Swagger UI (covers new modules too) | done | `src/openapi/spec.js`, `docs/openapi.json`, `docs/index.html`, `/api/openapi.json` |
| Places directory + gallery | done | `src/modules/places`, `009_places.sql`, `012_places_museums.sql`, `014_images_place_owner.sql` |
| Travel directories + flights + currency (public, read-only) | done | `src/modules/{hotels,restaurants,hospitals,transport,flights,currency}`, `010_cat_attractions.sql` |
| AI assistant: chat (persisted, ownership-checked), trip planner, preferences, translations | done | `src/modules/chat`, `src/modules/ai`, `007_chat_history.sql`, `008_ai_safety_languages.sql`, `011_language_packs.sql`, `013_ui_translations.sql` |
| E2E tests (24 tests; core modules only) | present | `tests/e2e.test.js`, `tests/pesapal.test.js` |

## NOT done yet
1. **Tests for the newer modules.** The 24 existing tests cover the older core (auth, tours, bookings, payments, ...). None cover uploads, places, directories, currency, flights, chat, AI or translations. Run `npm test` against a throwaway Postgres DB.
2. **S3/Cloudflare R2 uploads.** Local disk with magic-byte sniffing is in place; object storage is the production upgrade.
3. **SMS notifications.** The mailer supports email only today; add an SMS transport (Twilio, Naima) for markets where email penetration is low.
4. **Admin CRUD for the new directories.** Places, hotels, restaurants, hospitals, transport and flights are public read-only (only the places demo seed exists).
5. **Frontend.** A React/Vite frontend lives beside this folder (`../zuru-tanzania-frontend`); integration gaps are tracked in the project status report at the repo root.
6. **Down-migrations** are not supported; add new numbered SQL files under `src/db/migrations/` (never edit `001_init.sql` once deployed). Two files share number `011` (applied history); new migrations start at `014`.

## Conventions
- Errors: `{ "error": { "code", "message", "details?" } }`. Throw `AppError` (Express 5 forwards async errors automatically).
- Lists: `{ "data": [...], "meta": { page, limit, total, totalPages } }`; single: `{ "data": {...} }`. JSON keys are camelCase, DB columns snake_case.
- Phones are normalised to `255XXXXXXXXX`.
- Validation: `validate({ body, query, params })` with Zod schemas (Zod 4: `z.uuid()`, `z.url()`, `z.iso.date()`).
- Seat safety lives in one conditional `UPDATE ... WHERE booked_seats + $n <= capacity` in `bookings.service.js`; keep it that way.
- Webhook signature: header `x-signature` = hex HMAC-SHA256 of the raw body with `PAYMENT_WEBHOOK_SECRET`.

## Running it
```bash
cp .env.example .env            # set DATABASE_URL + secrets
npm ci                          # npm install fails on openai@4 vs zod@4 peer resolution
npm run migrate && npm run seed # seed creates demo accounts (dev only, see below)
npm run dev                     # http://localhost:4000, health at /health
DATABASE_URL=postgres://.../zuru_test npm test   # use a throwaway DB!
```

Selcom provider E2E (webhook signature, DB apply, idempotency; add `SELCOM_LIVE_E2E=1` to also hit the real gateway - the demo creds prove the signing chain, real merchant credentials are needed to create orders):
```bash
DATABASE_URL=postgres://.../zuru_test node tests/selcom-e2e.js
```
Pesapal provider E2E (offline IPN contract checks always run; with `PESAPAL_CONSUMER_KEY/SECRET` set it creates a real sandbox order and queries its status):
```bash
DATABASE_URL=postgres://.../zuru_test node tests/pesapal-e2e.js
```
Demo accounts (seed, **dev only - delete before any real deployment**): `admin@zuru.co.tz / Admin12345!`, `operator@zuru.co.tz / Operator12345!`, `traveller@zuru.co.tz / Traveller12345!`.

Dev payment flow: `POST /api/payments` -> `POST /api/payments/:id/mock-complete` (only when `PAYMENT_PROVIDER=mock` and not production).

Real payment flow (Pesapal, primary): `POST /api/payments` -> `SubmitOrderRequest` (bearer-token auth) -> customer pays on the returned `checkoutUrl` -> Pesapal posts an IPN (no status, no signature) to `POST /api/payments/callback/pesapal`, which queries `GetTransactionStatus` and feeds `applyPaymentResult` -> booking confirmed. Lost IPNs reconcile with `POST /api/payments/:id/refresh`. Env: `PESAPAL_CONSUMER_KEY`, `PESAPAL_CONSUMER_SECRET`, `PESAPAL_ENV=sandbox|live`, `PESAPAL_CALLBACK_URL` (public base URL), `PESAPAL_RETURN_URL`.

Selcom flow (implemented, unused for now): `POST /api/payments` -> signed `create-order-minimal` -> pay on `checkoutUrl` -> signed callback to `POST /api/payments/callback/selcom` (HS256 headers, timestamp-drift checked) -> `applyPaymentResult`. Reconcile with `POST /api/payments/:id/refresh` (order-status query). Needs merchant credentials from Selcom (info@selcom.net).

Kenya-only flow (M-Pesa Daraja): `POST /api/payments` sends an STK Push (providerRef = Daraja `CheckoutRequestID`) -> Safaricom posts to `POST /api/payments/callback/mpesa/<MPESA_CALLBACK_SECRET>` (URL-token protected, no HMAC) -> booking confirmed; `POST /api/payments/:id/refresh` uses `/mpesa/stkpushquery/v1/query`. Prompts deliver only to 254-7xx numbers.

## Environment notes
- The original build sandbox had Postgres 16 (`pg_ctlcluster 16 main start`, user `postgres`/`postgres`, test DB `zuru_test`).
- As of 2026-12-17 this Windows dev machine has no local PostgreSQL or Docker, so DB-backed tests/migrations were not run here; `require('./src/app')` loads cleanly. Use CI or `docker compose up` for a real DB.
- On Windows PowerShell use `npm.cmd` (execution policy blocks `npm.ps1`); `npm ci` is required because `openai@4` declares peerOptional zod 3 while the project uses zod 4.
