# Zuru Tanzania - Backend API

Tourism & travel booking API (Node.js, Express 5, PostgreSQL). See `PROGRESS.md` for status and next steps.

## Quick start
```bash
cp .env.example .env
npm install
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

**Auth** - `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/logout-all`, `/auth/change-password`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/verify-email/send`, `/auth/verify-email`; `GET|PATCH /auth/me`

**Destinations** - `GET /destinations`, `/destinations/regions`, `/destinations/:idOrSlug`; admin: `POST`, `PATCH /:id`, `DELETE /:id`

**Tours** - `GET /tours` (full-text search via `q`, filters: `destination, category, difficulty, minPrice, maxPrice, maxDays, sort`, pagination), `GET /tours/:idOrSlug` (includes departures, images, price tiers); operator/admin: `POST /tours`, `PATCH|DELETE /tours/:id`, `POST /tours/:id/departures`, `DELETE /tours/:id/departures/:departureId`, `POST /tours/:id/price-tiers`, `DELETE /tours/:id/price-tiers/:tierId`

**Bookings** - `POST /bookings` (supports `travellerType, priceTierId, promoCode, depositTzs, travellers[]`), `GET /bookings/mine`, `GET /bookings/:id`, `PUT /bookings/:id/travellers`, `POST /bookings/:id/cancel`; operator/admin: `GET /bookings/managed`, `POST /bookings/:id/complete`

**Payments** - `POST /payments` (mpesa | tigopesa | airtelmoney | halopesa), `GET /payments/booking/:bookingId`, `POST /payments/webhook` (HMAC signed), `POST /payments/:id/refresh`, `POST /payments/:id/refund` (operator/admin, idempotent), dev: `POST /payments/:id/mock-complete`; callbacks: `POST /payments/callback/selcom` (HS256 signed), `POST /payments/callback/pesapal` (IPN -> status query), `POST /payments/callback/mpesa/:token`

**Promos** - `POST /promos` (admin), `GET /promos` (admin), `POST /promos/validate` (public), `PATCH /promos/:id` (admin), `DELETE /promos/:id` (admin)

**Reviews** - `GET /tours/:tourId/reviews`, `PUT /tours/:tourId/reviews` (after completed booking), `DELETE /reviews/:id`

**Uploads** - `POST /uploads/:destination|tour|user/:ownerId` (multipart field `images`, magic-byte sniffed), `DELETE /uploads/:imageId`; files served from `/uploads/*`

**Admin** - `GET /admin/stats`, `/admin/users`, `/admin/payments`; `PATCH /admin/users/:id`; `POST /admin/maintenance/expire-bookings`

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
npm test            # 24 e2e tests (requires throwaway DB)
npm run notify -- --stats   # show notification queue depth
```

## Environment
Key variables: `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `PAYMENT_PROVIDER`, `PAYMENT_WEBHOOK_SECRET`, `CORS_ORIGINS`, `PUBLIC_BASE_URL`, `UPLOAD_DIR`.

Mail: `MAIL_TRANSPORT=console|json|smtp`, `MAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`.

## Conventions
- Errors: `{ "error": { "code", "message", "details?" } }`. Throw `AppError`.
- Lists: `{ "data": [...], "meta": { page, limit, total, totalPages } }`; single: `{ "data": {...} }`.
- Phones normalised to `255XXXXXXXXX`.
- Validation: Zod 4 schemas in `validate()` middleware.
- Seat safety: single conditional `UPDATE ... WHERE booked_seats + $n <= capacity`.
- Webhook signature: `x-signature` = hex HMAC-SHA256(rawBody, `PAYMENT_WEBHOOK_SECRET`).
