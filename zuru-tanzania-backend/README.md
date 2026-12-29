# Zuru Tanzania - Backend API

Tourism & travel booking API (Node.js, Express 5, PostgreSQL). See `PROGRESS.md` for status and next steps.

## Quick start
```bash
cp .env.example .env
npm ci
npm run migrate
npm run seed      # demo data (dev only)
npm run dev       # http://localhost:4000
```

## Docker
```bash
docker compose up --build          # api + postgres + notify worker
docker compose run --rm seed       # demo data
docker compose run --rm notify     # drain notification queue once
```

## Endpoints (all under `/api`)

**Config** - `GET /config` (public runtime flags: `payments.provider`, `payments.mockCheckoutEnabled`, `ai.enabled`, `ai.configured`, `google.enabled`, `google.clientId`, `flights.provider`, `flights.liveSearchEnabled`, `uploads.maxMb`, `uploads.publicBaseUrl`)

**Auth** - `POST /auth/register`, `/auth/login`, `/auth/google` (Google ID token; 503 until `GOOGLE_CLIENT_ID` is set), `/auth/refresh`, `/auth/logout`, `/auth/logout-all`, `/auth/change-password`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/verify-email/send`, `/auth/verify-email`; `GET|PATCH /auth/me` (`name`, `phone`, `avatarUrl`)

**Destinations** - `GET /destinations`, `/destinations/regions`, `/destinations/:idOrSlug`; admin: `POST`, `PATCH /:id`, `DELETE /:id`

**Tours** - `GET /tours` (full-text search via `q`, filters: `destination, category, difficulty, minPrice, maxPrice, maxDays, sort`, pagination), `GET /tours/:idOrSlug` (includes departures, images, price tiers); operator/admin: `POST /tours`, `PATCH|DELETE /tours/:id`, `POST /tours/:id/departures`, `DELETE /tours/:id/departures/:departureId`, `POST /tours/:id/price-tiers`, `DELETE /tours/:id/price-tiers/:tierId`

**Bookings** - `POST /bookings` (supports `travellerType, priceTierId, promoCode, depositTzs, travellers[]`), `GET /bookings/mine`, `GET /bookings/:id`, `PUT /bookings/:id/travellers`, `POST /bookings/:id/cancel`; operator/admin: `GET /bookings/managed`, `POST /bookings/:id/complete`

**Payments** - `POST /payments` (mpesa | tigopesa | airtelmoney | halopesa), `GET /payments/booking/:bookingId`, `POST /payments/webhook` (HMAC signed), `POST /payments/:id/refresh`, `POST /payments/:id/refund` (operator/admin, idempotent), dev: `POST /payments/:id/mock-complete`; callbacks: `POST /payments/callback/selcom` (HS256 signed), `POST /payments/callback/pesapal` (IPN -> status query), `POST /payments/callback/mpesa/:token`

**Promos** - `POST /promos` (admin), `GET /promos` (admin), `POST /promos/validate` (public), `PATCH /promos/:id` (admin), `DELETE /promos/:id` (admin)

**Reviews** - `GET /tours/:tourId/reviews`, `PUT /tours/:tourId/reviews` (after completed booking), `DELETE /reviews/:id`

**Uploads** - `POST /uploads/:ownerType/:ownerId` (`ownerType` = `destination | tour | user | place`; multipart field `images`, max 5, magic-byte sniffed; returns absolute URLs from `PUBLIC_BASE_URL`), `DELETE /uploads/:imageId`; files served from `/uploads/*`. Roles: destination/place = admin; tour = owning operator or admin; user = self or admin.

**Places** - `GET /places` (filters: `place_type, region, q`), `GET /places/regions`, `GET /places/:idOrSlug`, `GET /places/:idOrSlug/images`; admin: `POST /places/seed` (idempotent demo seed)

**Directories (public, read-only)** - `GET /hotels`, `GET /hotels/:idOrSlug`; `GET /restaurants`, `GET /restaurants/:idOrSlug`; `GET /hospitals`, `GET /hospitals/:idOrSlug`; `GET /transport`, `GET /transport/:id`; `GET /flights`, `GET /flights/:id`

**Currency** - `GET /currency` (TZS-based rates), `GET /currency/convert?from=&to=&amount=`

**AI assistant** - `GET /ai/health`; `GET /ai/phrases` (all locales when unfiltered), `POST /ai/phrases` (admin upsert); `GET|PATCH /ai/preferences`; `GET /ai/plans`, `POST /ai/plan`; `POST /chat` (503 when no `OPENAI_API_KEY`), `GET /chat/conversations`, `DELETE /chat/conversations/:id`, `GET /chat/health`

**Admin** - `GET /admin/stats`, `/admin/users`, `/admin/payments`; `PATCH /admin/users/:id`; `POST /admin/maintenance/expire-bookings`; `GET /ai/seed` (admin content flags)

**Stays** - `GET /hotels`, `/hotels/:idOrSlug`, `/hotels/:idOrSlug/rooms`; authenticated `POST /hotels/reservations`, `GET /hotels/reservations/mine`, `POST /hotels/reservations/:id/cancel`

**Restaurants** - `GET /restaurants`, `/restaurants/:idOrSlug`; authenticated `POST /restaurants/:idOrSlug/reservations`, `GET /restaurants/reservations/mine`, `POST /restaurants/reservations/:id/cancel`

**Flights** - `GET /flights` and `/flights/:id` search provider-fed or seeded inventory. When Amadeus is configured, searches with origin, destination, and departure date use live flight offers; these offers are search-only and are not bookable through Zuru yet.

**Wishlists** - authenticated `GET|POST /wishlists`, `DELETE /wishlists/:id`, `DELETE /wishlists/item/:itemType/:itemId`

**Docs** - `GET /api/openapi.json`, `GET /api/docs` (Swagger UI)

Health check: `GET /health`.

## Payment providers

| Provider | Env prefix | Notes |
|---|---|---|
| `mock` | none | Dev only; complete via `POST /payments/:id/mock-complete` |
| `pesapal` | `PESAPAL_*` | Primary. Pesapal API 3.0 - M-Pesa TZ, Tigo Pesa, Airtel Money, cards. Returns `checkoutUrl`. |
| `selcom` | `SELCOM_*` | Selcom Checkout API - HS256 signed requests + callbacks. |
| `mpesa-daraja` | `MPESA_*` | Safaricom STK Push (Kenya only, 254-7xx). |

## Tests
```bash
npm run migrate && npm run seed
npm test            # 24 e2e tests (requires throwaway DB; newer modules not covered yet)
npm run notify -- --stats   # show notification queue depth
```

## Environment
Key variables: `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `PAYMENT_PROVIDER`, `PAYMENT_WEBHOOK_SECRET`, `CORS_ORIGINS`, `PUBLIC_BASE_URL`, `UPLOAD_DIR`, `GOOGLE_CLIENT_ID` (optional; enables `POST /auth/google`).

Google sign-in: set `GOOGLE_CLIENT_ID` in the API and `VITE_GOOGLE_CLIENT_ID` in the frontend build. `POST /api/auth/google` verifies the Google credential, creates or finds the user, and returns Zuru tokens. Without credentials, the endpoint is disabled and the frontend marks Google sign-in unavailable.

Live flight search: create an API app in the [Amadeus for Developers portal](https://developers.amadeus.com/), then set `AMADEUS_CLIENT_ID` and `AMADEUS_CLIENT_SECRET` in the backend `.env`. Use `AMADEUS_ENV=test` while validating; switch to `production` and production credentials only after Amadeus grants production API access. Optionally set `AMADEUS_CURRENCY` (defaults to `TZS`). Credentials remain backend-only. Full searches use three-letter IATA airport codes (for example `DAR` to `ZNZ`) and require a departure date; without configured credentials, the existing seeded catalog remains available.

Mail: `MAIL_TRANSPORT=console|json|smtp`, `MAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`.

## Conventions
- Errors: `{ "error": { "code", "message", "details?" } }`. Throw `AppError`.
- Lists: `{ "data": [...], "meta": { page, limit, total, totalPages } }`; single: `{ "data": {...} }`.
- Phones normalised to `255XXXXXXXXX`.
- Validation: Zod 4 schemas in `validate()` middleware.
- Seat safety: single conditional `UPDATE ... WHERE booked_seats + $n <= capacity`.
- Webhook signature: `x-signature` = hex HMAC-SHA256(rawBody, `PAYMENT_WEBHOOK_SECRET`).
