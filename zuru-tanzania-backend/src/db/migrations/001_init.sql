CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE user_role AS ENUM ('user', 'operator', 'admin');
CREATE TYPE booking_status AS ENUM ('pending', 'confirmed', 'cancelled', 'completed');
CREATE TYPE payment_status AS ENUM ('pending', 'successful', 'failed', 'refunded');
CREATE TYPE payment_method AS ENUM ('mpesa', 'tigopesa', 'airtelmoney', 'halopesa');

CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  phone         TEXT,
  password_hash TEXT NOT NULL,
  role          user_role NOT NULL DEFAULT 'user',
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  avatar_url    TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE refresh_tokens (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ NOT NULL,
  revoked_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_refresh_user ON refresh_tokens(user_id);

CREATE TABLE destinations (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name         TEXT NOT NULL,
  slug         TEXT NOT NULL UNIQUE,
  region       TEXT NOT NULL,
  description  TEXT NOT NULL DEFAULT '',
  latitude     NUMERIC(9,6),
  longitude    NUMERIC(9,6),
  cover_image  TEXT,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_destinations_region ON destinations(region);

CREATE TABLE tours (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  destination_id UUID NOT NULL REFERENCES destinations(id) ON DELETE RESTRICT,
  operator_id    UUID REFERENCES users(id) ON DELETE SET NULL,
  title          TEXT NOT NULL,
  slug           TEXT NOT NULL UNIQUE,
  description    TEXT NOT NULL DEFAULT '',
  category       TEXT NOT NULL DEFAULT 'safari',
  difficulty     TEXT NOT NULL DEFAULT 'easy',
  duration_days  INT NOT NULL CHECK (duration_days > 0),
  price_tzs      NUMERIC(14,2) NOT NULL CHECK (price_tzs >= 0),
  max_capacity   INT NOT NULL DEFAULT 12 CHECK (max_capacity > 0),
  inclusions     JSONB NOT NULL DEFAULT '[]'::jsonb,
  cover_image    TEXT,
  is_published   BOOLEAN NOT NULL DEFAULT TRUE,
  avg_rating     NUMERIC(3,2) NOT NULL DEFAULT 0,
  review_count   INT NOT NULL DEFAULT 0,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_tours_destination ON tours(destination_id);
CREATE INDEX idx_tours_category ON tours(category);
CREATE INDEX idx_tours_price ON tours(price_tzs);

CREATE TABLE tour_departures (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tour_id        UUID NOT NULL REFERENCES tours(id) ON DELETE CASCADE,
  start_date     DATE NOT NULL,
  capacity       INT NOT NULL CHECK (capacity > 0),
  booked_seats   INT NOT NULL DEFAULT 0,
  price_override NUMERIC(14,2),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT seats_within_capacity CHECK (booked_seats >= 0 AND booked_seats <= capacity),
  UNIQUE (tour_id, start_date)
);
CREATE INDEX idx_departures_date ON tour_departures(start_date);

CREATE TABLE bookings (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference    TEXT NOT NULL UNIQUE,
  user_id      UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  departure_id UUID NOT NULL REFERENCES tour_departures(id) ON DELETE RESTRICT,
  seats        INT NOT NULL CHECK (seats > 0),
  total_tzs    NUMERIC(14,2) NOT NULL,
  status       booking_status NOT NULL DEFAULT 'pending',
  notes        TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_bookings_user ON bookings(user_id);
CREATE INDEX idx_bookings_departure ON bookings(departure_id);
CREATE INDEX idx_bookings_status ON bookings(status);

CREATE TABLE payments (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id   UUID NOT NULL REFERENCES bookings(id) ON DELETE RESTRICT,
  provider     TEXT NOT NULL,
  method       payment_method NOT NULL,
  phone        TEXT NOT NULL,
  amount_tzs   NUMERIC(14,2) NOT NULL,
  status       payment_status NOT NULL DEFAULT 'pending',
  provider_ref TEXT UNIQUE,
  raw          JSONB,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_payments_booking ON payments(booking_id);

CREATE TABLE reviews (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tour_id    UUID NOT NULL REFERENCES tours(id) ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating     INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment    TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tour_id, user_id)
);

CREATE TABLE images (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_type  TEXT NOT NULL CHECK (owner_type IN ('destination', 'tour', 'user')),
  owner_id    UUID NOT NULL,
  url         TEXT NOT NULL,
  filename    TEXT NOT NULL,
  uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_images_owner ON images(owner_type, owner_id);
