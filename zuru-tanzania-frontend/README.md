# Zuru Tanzania — Frontend

React + Vite + Tailwind CSS frontend for the Zuru Tanzania tourism booking platform. Connects to the
companion Express/PostgreSQL backend (`zuru-tanzania-backend`).

## Quick start
```bash
cp .env.example .env     # leave VITE_API_URL blank for local dev (defaults to /api)
npm install
npm run dev              # http://localhost:5173
```

Vite proxies `/api` and `/uploads` to the backend at `http://localhost:4000`. For a production build,
set `VITE_API_URL` to the deployed API origin (e.g. `https://api.zuru.co.tz/api`).

The backend must be running and migrated/seeded first (see its own README). Demo accounts from the
backend seed: `admin@zuru.co.tz` / `Admin12345!`, `operator@zuru.co.tz` / `Operator12345!`,
`traveller@zuru.co.tz` / `Traveller12345!` — dev only, delete before going live.

## Runtime configuration
Public, non-secret flags are fetched at startup from `GET /api/config`:
- **Payments** — the mock "simulate paid/failed" helpers only render when the backend runs the mock
  provider outside production (`payments.mockCheckoutEnabled`).
- **AI** — the planner and chat assistant check `ai.enabled` / `ai.configured`; when no API key is
  configured the planner falls back to a deterministic itinerary and chat shows an unavailable notice.
- **Google sign-in** — the Google button is rendered only when `google.enabled` and `google.clientId`
  are set (backend `GOOGLE_CLIENT_ID`). `VITE_GOOGLE_CLIENT_ID` is an optional build-time fallback.
- **Uploads** — the uploader uses `uploads.maxMb` to enforce the backend's per-file size limit.

## What's built
- **Home / Destinations / Tours / Places** — live data from the API with search, filters, pagination
  and image galleries.
- **Auth** — register, login, Google sign-in, forgot/reset password, email verification, profile
  editing with avatar upload, and password change. JWT access token kept in memory; refresh token in
  `localStorage`, auto-refreshed on 401 via an axios interceptor. Changing the password revokes all
  refresh tokens, so the user is signed out and sent back to login.
- **Booking & payment** — pick a departure, book, pay by mobile money (M-Pesa/Tigo Pesa/Airtel
  Money/HaloPesa), see live payment status (polls while a payment is pending), refresh status on
  non-mock providers, and open hosted checkout URLs when the provider returns one.
- **Stay reservations** — choose an available room, dates, guests and room count on a stay detail
  page, see an estimated total, then submit an authenticated reservation (payment is not collected yet).
- **Restaurant reservations** — request a table by date and time, set party size and add special
  requests; sign-in returns to the selected restaurant and restores the reservation draft.
- **AI planner & chat assistant** — day-by-day plans saved to history (`/plan`), and a floating chat
  widget that reports when the AI backend is not configured.
- **Travel directory** — destinations, places, tours, flights, stays, restaurants, hospitals,
  transport, currency converter, attractions map, translations and offline/language pages.
- **Admin/operator dashboard** (`/admin`) — stats (admin only), manage destinations and tours with
  cover image uploads, departures, review/cancel/complete bookings, manage users and refund payments
  (admin only).

## Design
Visual language (colors, fonts, hero style) is carried over from the original marketing-site
artifact: Playfair Display + Inter, deep green/gold palette (see `tailwind.config.js`).
