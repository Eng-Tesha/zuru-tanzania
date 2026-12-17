# Zuru Tanzania

A Tanzanian tourism and travel booking platform. The repository contains two apps:

- **`zuru-tanzania-backend/`** — Node 22, Express 5, PostgreSQL 16, plain SQL via `pg`, Zod 4 validation, JWT auth, mobile-money payments, OpenAI-powered planner/chat, OpenAPI docs.
- **`zuru-tanzania-frontend/`** — React 19, Vite 8, Tailwind CSS 3, React Router 7, Leaflet maps.

## Features

- Destinations, places directory with galleries, tours with departures and price tiers
- Bookings with seat reservation, per-traveller manifests, promo codes and deposits
- Mobile-money payments: mock (dev), Pesapal, Selcom and M-Pesa Daraja, with verified webhooks and refunds
- Reviews, notifications outbox, email verification and password reset, Google sign-in
- AI trip planner and chat assistant (deterministic fallback when no OpenAI key is set)
- Travel directories: flights, stays, restaurants, hospitals, transport, currency converter and attractions map
- Profile with image uploads (avatars and admin cover images)
- Admin/operator dashboard: stats, destinations, tours, departures, bookings, users and payment refunds
- Runtime frontend configuration served by `GET /api/config` (mock payments, AI, Google sign-in, upload limits)

## Prerequisites

- Node.js 22+
- PostgreSQL 16 (or Docker for `docker compose up` in the backend)

## Quick start

### 1. Backend

```bash
cd zuru-tanzania-backend
cp .env.example .env          # set DATABASE_URL and secrets
npm ci
npm run migrate && npm run seed
npm run dev                   # http://localhost:4000, health at /health
```

Seed data includes demo accounts (**dev only — delete before any real deployment**):

| Role | Email | Password |
|---|---|---|
| Admin | `admin@zuru.co.tz` | `Admin12345!` |
| Operator | `operator@zuru.co.tz` | `Operator12345!` |
| Traveller | `traveller@zuru.co.tz` | `Traveller12345!` |

### 2. Frontend

```bash
cd zuru-tanzania-frontend
cp .env.example .env          # leave VITE_API_URL blank for local dev
npm ci
npm run dev                   # http://localhost:5173
```

In development Vite proxies `/api` and `/uploads` to `http://localhost:4000`. For a production
build, set `VITE_API_URL` to the deployed API origin (for example `https://api.example.com/api`).

## Configuration

Backend secrets and provider credentials live in `zuru-tanzania-backend/.env` (see
`.env.example` there): database URL, JWT secrets, `PAYMENT_PROVIDER`, webhook secrets, Pesapal /
Selcom / Daraja credentials, optional OpenAI and Google OAuth settings, SMTP/outbox settings,
and `PUBLIC_BASE_URL` for absolute upload URLs.

The frontend reads public feature flags from `GET /api/config` at startup, so enabling Google
sign-in, AI, or mock payments is configured on the backend rather than at frontend build time.

## Checks and CI

```bash
# Backend
cd zuru-tanzania-backend
npm run lint
DATABASE_URL=postgres://.../zuru_test npm test   # use a throwaway database

# Frontend
cd zuru-tanzania-frontend
npm run lint
npm run build
```

GitHub Actions (`.github/workflows/ci.yml`) runs three jobs: backend migrations, seed and tests
against a PostgreSQL 16 service; frontend lint and production build; and a backend Docker build.

## API documentation

- OpenAPI JSON: `GET /api/openapi.json` when the backend is running, or `zuru-tanzania-backend/docs/openapi.json`
- Swagger UI: `zuru-tanzania-backend/docs/index.html`

## More documentation

- [`zuru-tanzania-backend/README.md`](zuru-tanzania-backend/README.md) — API endpoints, payment flows, deployment
- [`zuru-tanzania-backend/PROGRESS.md`](zuru-tanzania-backend/PROGRESS.md) — backend status, conventions and known gaps
- [`zuru-tanzania-frontend/README.md`](zuru-tanzania-frontend/README.md) — frontend setup and runtime configuration

## Deploy on Vercel

The repo is configured to run as two Vercel projects from this monorepo.

### 1. Backend (`zuru-tanzania-backend`)
- Import the repo in Vercel and set **Root Directory** to `zuru-tanzania-backend`.
- Framework preset: **Other** (detected as a Node serverless function via `api/index.js`).
- Environment variables (Production):
  - `DATABASE_URL` — PostgreSQL connection string (for example Neon/Supabase; Vercel does not host Postgres)
  - `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` — each at least 32 characters
  - `PAYMENT_WEBHOOK_SECRET`
  - `PAYMENT_PROVIDER` — `mock` for a demo, or `pesapal`/`selcom`/`mpesa-daraja` with their credentials
  - `CORS_ORIGINS` — the deployed frontend origin, e.g. `https://your-frontend.vercel.app`
  - `PUBLIC_BASE_URL` — the backend URL, e.g. `https://your-backend.vercel.app`
  - `UPLOAD_DIR=/tmp/uploads` (serverless filesystem is read-only outside `/tmp`; uploads are ephemeral on Vercel — use S3/R2 or a persistent server for durable uploads)
  - Optional: `OPENAI_API_KEY`, `GOOGLE_CLIENT_ID`, SMTP/mail variables
- Run migrations against that database before/after the first deploy: `cd zuru-tanzania-backend && DATABASE_URL=postgres://... npm run migrate` (and `npm run seed` for demo data).
- The background notification worker is a separate process; on Vercel schedule it with a Cron Job or run it on a persistent worker host.

### 2. Frontend (`zuru-tanzania-frontend`)
- Import the same repo as a second Vercel project with **Root Directory** `zuru-tanzania-frontend`.
- Framework preset: **Vite**; build command `npm run build`; output directory `dist` (`vercel.json` includes the SPA rewrite for deep links).
- Add the environment variable `VITE_API_URL=https://your-backend.vercel.app/api` for Production, then redeploy.

### Deploying from the CLI
```bash
npx vercel login
npx vercel --prod --cwd zuru-tanzania-backend
npx vercel --prod --cwd zuru-tanzania-frontend
```

## Production notes

- Uploads are stored on local disk under `uploads/`; use a persistent volume or move to object storage (S3/R2).
- Configure real payment credentials and `PUBLIC_BASE_URL`, disable the mock provider, and remove seeded demo accounts.
- Add SMS transport if needed (email notifications are supported today).
- Admin CRUD for the newer directories (places, stays, restaurants, hospitals, transport, flights) is not built yet; they are seeded read-only public endpoints.
