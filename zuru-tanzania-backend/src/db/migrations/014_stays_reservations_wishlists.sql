CREATE TABLE IF NOT EXISTS hotel_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID NOT NULL REFERENCES hotels_accommodation(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  room_type TEXT NOT NULL,
  capacity INT NOT NULL CHECK (capacity > 0),
  beds INT NOT NULL DEFAULT 1 CHECK (beds > 0),
  amenities TEXT[] NOT NULL DEFAULT '{}',
  price_per_night_tzs NUMERIC(14,2) NOT NULL CHECK (price_per_night_tzs >= 0),
  currency TEXT NOT NULL DEFAULT 'TZS',
  total_units INT NOT NULL DEFAULT 1 CHECK (total_units > 0),
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_hotel_rooms_property ON hotel_rooms(property_id);

CREATE TABLE IF NOT EXISTS accommodation_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  room_id UUID NOT NULL REFERENCES hotel_rooms(id) ON DELETE RESTRICT,
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  guests INT NOT NULL CHECK (guests > 0),
  units INT NOT NULL DEFAULT 1 CHECK (units > 0),
  total_tzs NUMERIC(14,2) NOT NULL CHECK (total_tzs >= 0),
  currency TEXT NOT NULL DEFAULT 'TZS',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','cancelled','completed')),
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending','paid','refunded','failed')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (check_out > check_in)
);

CREATE INDEX IF NOT EXISTS idx_accommodation_reservations_room_dates
  ON accommodation_reservations(room_id, check_in, check_out);
CREATE INDEX IF NOT EXISTS idx_accommodation_reservations_user
  ON accommodation_reservations(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS restaurant_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE RESTRICT,
  reservation_date DATE NOT NULL,
  reservation_time TIME NOT NULL,
  guests INT NOT NULL CHECK (guests > 0),
  special_requests TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','cancelled','completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_restaurant_reservations_restaurant
  ON restaurant_reservations(restaurant_id, reservation_date);
CREATE INDEX IF NOT EXISTS idx_restaurant_reservations_user
  ON restaurant_reservations(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS wishlists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL CHECK (item_type IN ('stay','restaurant','tour','destination','place','flight')),
  item_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, item_type, item_id)
);

CREATE INDEX IF NOT EXISTS idx_wishlists_user ON wishlists(user_id, created_at DESC);

INSERT INTO hotel_rooms (property_id, name, room_type, capacity, beds, amenities, price_per_night_tzs, currency, total_units)
SELECT h.id,
       CASE h.category
         WHEN 'apartment' THEN 'Private apartment'
         WHEN 'campsite' THEN 'Standard campsite'
         ELSE 'Standard room'
       END,
       CASE h.category
         WHEN 'apartment' THEN 'Apartment'
         WHEN 'campsite' THEN 'Tent'
         ELSE 'Standard'
       END,
       h.max_guests,
       CASE WHEN h.max_guests >= 4 THEN 2 ELSE 1 END,
       h.amenities,
       h.price_per_night_tzs,
       h.currency,
       3
FROM hotels_accommodation h
WHERE NOT EXISTS (
  SELECT 1 FROM hotel_rooms r WHERE r.property_id = h.id
);
