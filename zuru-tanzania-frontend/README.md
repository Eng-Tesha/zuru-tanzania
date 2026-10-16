# Zuru Tanzania — Frontend

React + Vite + Tailwind CSS frontend for the Zuru Tanzania tourism booking platform. Connects to the
companion Express/PostgreSQL backend (`zuru-tanzania-backend`).

## Quick start
```bash
cp .env.example .env     # set VITE_API_URL to your backend, e.g. http://localhost:4000/api
npm install
npm run dev              # http://localhost:5173
```

The backend must be running and migrated/seeded first (see its own README). Demo accounts from the
backend seed: `admin@zuru.co.tz` / `Admin12345!`, `operator@zuru.co.tz` / `Operator12345!`,
`traveller@zuru.co.tz` / `Traveller12345!` — dev only, delete before going live.

## What's built
- **Home / Destinations / Tours** — live data from `/api/destinations` and `/api/tours`, with search,
  category filters and sorting.
- **Auth** — register, login, profile editing, password change. JWT access token kept in memory;
  refresh token in `localStorage`, auto-refreshed on 401 via an axios interceptor.
- **Booking & payment** — pick a departure, book, pay by mobile money (M-Pesa/Tigo Pesa/Airtel
  Money/HaloPesa), see live payment status (polls while a payment is pending). Includes a
  "simulate paid/failed" dev helper that only appears when the backend's `PAYMENT_PROVIDER=mock`.
- **Admin/operator dashboard** (`/admin`) — stats (admin only), manage destinations, tours and
  departures, review/cancel/complete bookings, manage users and view payments (admin only).
- **Reviews** — post a review after a completed booking; tour rating updates live.

## Design
Visual language (colors, fonts, hero style) is carried over from the original marketing-site
artifact: Playfair Display + Inter, deep green/gold palette (see `tailwind.config.js`). The original
artifact also had hardcoded mock sections for hotels, flights and car rentals — those were left out
here since the backend has no matching data model; add them later if the backend grows those
modules.

## Known gaps (see backend's PROGRESS.md for the fuller list)
- No real payment provider is wired up yet (backend's Selcom adapter is a stub) — the "simulate
  paid" button is for local development only and should not ship to production.
- No image upload UI for destinations/tours yet (backend API supports it: `POST /api/uploads/...`).
- No password-reset flow (backend doesn't have one yet either).
- Hotels/flights/car rentals from the original design artifact are not implemented.
