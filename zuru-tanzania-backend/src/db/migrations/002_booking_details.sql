-- Booking depth: per-traveller details, pricing tiers and promo codes.
--
-- Pricing note: Tanzanian safari operators price park fees differently for
-- residents and non-residents, and per traveller age. tour_price_tiers holds
-- those rates; a booking records which tier priced it.

CREATE TABLE tour_price_tiers (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tour_id        UUID NOT NULL REFERENCES tours(id) ON DELETE CASCADE,
  label          TEXT NOT NULL,
  traveller_type TEXT NOT NULL DEFAULT 'adult'
                 CHECK (traveller_type IN ('adult', 'child', 'resident', 'non_resident')),
  price_tzs      NUMERIC(14,2) NOT NULL CHECK (price_tzs >= 0),
  min_age        INT CHECK (min_age IS NULL OR min_age >= 0),
  max_age        INT CHECK (max_age IS NULL OR max_age > 0),
  is_active      BOOLEAN NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT tier_age_range CHECK (min_age IS NULL OR max_age IS NULL OR max_age > min_age),
  UNIQUE (tour_id, label)
);
CREATE INDEX idx_price_tiers_tour ON tour_price_tiers(tour_id);

CREATE TABLE promo_codes (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code             TEXT NOT NULL UNIQUE,
  description      TEXT NOT NULL DEFAULT '',
  discount_type    TEXT NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
  discount_value   NUMERIC(14,2) NOT NULL CHECK (discount_value > 0),
  min_total_tzs    NUMERIC(14,2) CHECK (min_total_tzs IS NULL OR min_total_tzs >= 0),
  max_redemptions  INT CHECK (max_redemptions IS NULL OR max_redemptions > 0),
  redemptions      INT NOT NULL DEFAULT 0 CHECK (redemptions >= 0),
  starts_at        TIMESTAMPTZ,
  expires_at       TIMESTAMPTZ,
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT promo_window CHECK (starts_at IS NULL OR expires_at IS NULL OR expires_at > starts_at)
);
CREATE INDEX idx_promo_active ON promo_codes(is_active);

ALTER TABLE bookings
  ADD COLUMN price_tier_id   UUID REFERENCES tour_price_tiers(id) ON DELETE SET NULL,
  ADD COLUMN promo_code_id   UUID REFERENCES promo_codes(id) ON DELETE SET NULL,
  ADD COLUMN discount_tzs    NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (discount_tzs >= 0),
  -- Deposit/partial payment: NULL means the full discounted total is due.
  ADD COLUMN deposit_tzs     NUMERIC(14,2) CHECK (deposit_tzs IS NULL OR deposit_tzs > 0),
  -- Maintained from successful payments so booking status follows the money.
  ADD COLUMN amount_paid_tzs NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (amount_paid_tzs >= 0);

-- total_tzs is now the pre-discount subtotal; what is actually owed is
-- total_tzs - discount_tzs. A CHECK keeps the discount from exceeding the subtotal.
ALTER TABLE bookings ADD CONSTRAINT discount_within_total
  CHECK (discount_tzs <= total_tzs);

-- The traveller manifest. One row per seat; exactly one lead per booking.
CREATE TABLE booking_travellers (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id       UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  full_name        TEXT NOT NULL,
  age              INT CHECK (age IS NULL OR (age > 0 AND age < 130)),
  nationality      TEXT,
  passport_number  TEXT,
  is_lead          BOOLEAN NOT NULL DEFAULT FALSE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_travellers_booking ON booking_travellers(booking_id);
-- A seat manifest must not claim more travellers than seats booked.
CREATE OR REPLACE FUNCTION booking_travellers_within_seats() RETURNS trigger AS $$
DECLARE
  n INT;
  seats INT;
BEGIN
  SELECT count(*) INTO n FROM booking_travellers WHERE booking_id = NEW.booking_id;
  SELECT b.seats INTO seats FROM bookings b WHERE b.id = NEW.booking_id;
  IF n > seats THEN
    RAISE EXCEPTION 'booking has % seat(s) but % traveller(s) supplied', seats, n
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER trg_travellers_within_seats
  AFTER INSERT OR UPDATE ON booking_travellers
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION booking_travellers_within_seats();

