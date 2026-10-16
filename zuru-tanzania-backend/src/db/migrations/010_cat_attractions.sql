-- 010_cat_attractions.sql
-- Comprehensive travel categories: accommodation, restaurants, health
-- facilities, public transport, currency rates and flight offers.
-- Safe to re-run: IF NOT EXISTS tables and ON CONFLICT-upserted seed rows.

-- ---- Accommodation -------------------------------------------------
CREATE TABLE IF NOT EXISTS hotels_accommodation (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name              TEXT NOT NULL,
  slug              TEXT NOT NULL UNIQUE,
  category          TEXT NOT NULL CHECK (category IN
    ('hotel', 'lodge', 'resort', 'apartment', 'villa', 'guesthouse', 'bnb', 'hostel', 'campsite', 'homestay')),
  place_slug        TEXT,
  city              TEXT NOT NULL,
  region            TEXT,
  address           TEXT NOT NULL DEFAULT '',
  description       TEXT NOT NULL DEFAULT '',
  stars             INT NOT NULL CHECK (stars >= 1 AND stars <= 5),
  guest_rating      NUMERIC(3,2) NOT NULL DEFAULT 0,
  review_count      INT NOT NULL DEFAULT 0,
  price_per_night_tzs NUMERIC(14,2) NOT NULL CHECK (price_per_night_tzs >= 0),
  currency          TEXT NOT NULL DEFAULT 'TZS',
  cover_image       TEXT,
  features          TEXT[] NOT NULL DEFAULT '{}',
  amenities         TEXT[] NOT NULL DEFAULT '{}',
  max_guests        INT NOT NULL DEFAULT 4,
  check_in_time     TEXT NOT NULL DEFAULT '15:00',
  check_out_time    TEXT NOT NULL DEFAULT '11:00',
  available         BOOLEAN NOT NULL DEFAULT TRUE,
  is_published      BOOLEAN NOT NULL DEFAULT TRUE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_hotels_city     ON hotels_accommodation(city);
CREATE INDEX idx_hotels_category ON hotels_accommodation(category);
CREATE INDEX idx_hotels_place    ON hotels_accommodation(place_slug);

-- ---- Restaurants ---------------------------------------------------
CREATE TABLE IF NOT EXISTS restaurants (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name         TEXT NOT NULL,
  slug         TEXT NOT NULL UNIQUE,
  city         TEXT NOT NULL,
  region       TEXT,
  address      TEXT NOT NULL DEFAULT '',
  description  TEXT NOT NULL DEFAULT '',
  cuisine      TEXT NOT NULL DEFAULT 'Mixed',
  dietary      TEXT[] NOT NULL DEFAULT '{}',
  phone        TEXT,
  min_price    NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (min_price >= 0),
  max_price    NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (max_price >= 0),
  price_level  INT NOT NULL CHECK (price_level >= 1 AND price_level <= 5),
  ratings      JSONB NOT NULL DEFAULT '{"avg":0,"count":0}'::jsonb,
  review_count INT NOT NULL DEFAULT 0,
  cover_image  TEXT,
  features     TEXT[] NOT NULL DEFAULT '{}',
  is_open_now  BOOLEAN NOT NULL DEFAULT FALSE,
  hours        TEXT NOT NULL DEFAULT '',
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_restaurants_city    ON restaurants(city);
CREATE INDEX idx_restaurants_cuisine ON restaurants(cuisine);

-- ---- Health facilities ---------------------------------------------
CREATE TABLE IF NOT EXISTS health_facilities (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name         TEXT NOT NULL,
  slug         TEXT NOT NULL UNIQUE,
  type         TEXT NOT NULL CHECK (type IN ('hospital', 'clinic', 'emergency', 'pharmacy', 'lab', 'specialist')),
  city         TEXT NOT NULL,
  region       TEXT,
  address      TEXT NOT NULL DEFAULT '',
  phone        TEXT,
  coordinates  TEXT,
  specialities TEXT[] NOT NULL DEFAULT '{}',
  services     TEXT[] NOT NULL DEFAULT '{}',
  languages    TEXT[] NOT NULL DEFAULT '{}',
  rating       NUMERIC(3,2) NOT NULL DEFAULT 0,
  review_count INT NOT NULL DEFAULT 0,
  cover_image  TEXT,
  is_emergency BOOLEAN NOT NULL DEFAULT FALSE,
  hours        TEXT NOT NULL DEFAULT '',
  insurance    TEXT,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_health_city ON health_facilities(city);
CREATE INDEX idx_health_type ON health_facilities(type);

-- ---- Public transport ----------------------------------------------
CREATE TABLE IF NOT EXISTS public_transport_routes (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  route           TEXT NOT NULL UNIQUE,
  origin          TEXT NOT NULL,
  destination     TEXT NOT NULL,
  transit_type    TEXT NOT NULL CHECK (transit_type IN ('bus', 'daladala', 'bodaboda', 'ferry', 'train', 'minibus', 'shuttle')),
  operator        TEXT NOT NULL DEFAULT '',
  frequency       TEXT NOT NULL DEFAULT '',
  price_per_person NUMERIC(14,2) NOT NULL CHECK (price_per_person >= 0),
  currency        TEXT NOT NULL DEFAULT 'TZS',
  stops           TEXT[] NOT NULL DEFAULT '{}',
  headquarter     TEXT,
  depot           TEXT,
  schedule        TEXT NOT NULL DEFAULT '',
  is_published    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_transport_origin ON public_transport_routes(origin);
CREATE INDEX idx_transport_type   ON public_transport_routes(transit_type);

-- ---- Currency rates --------------------------------------------------
CREATE TABLE IF NOT EXISTS currency_rates (
  base       TEXT NOT NULL,
  currency   TEXT NOT NULL,
  rate       NUMERIC(16,6) NOT NULL CHECK (rate > 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (base, currency)
);

-- ---- Flight offers ---------------------------------------------------
-- Demo offer inventory. In production a real OTA/airline connector feeds this
-- table; the API reads it so the UI works either way.
CREATE TABLE IF NOT EXISTS flights_searches (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  airline        TEXT NOT NULL,
  flight_number  TEXT NOT NULL,
  origin         TEXT NOT NULL,
  origin_city    TEXT NOT NULL,
  destination    TEXT NOT NULL,
  destination_city TEXT NOT NULL,
  departure_date DATE NOT NULL,
  departure_time TEXT NOT NULL,
  arrival_time   TEXT NOT NULL,
  duration       TEXT NOT NULL DEFAULT '',
  stops          INT NOT NULL DEFAULT 0,
  stops_text     TEXT NOT NULL DEFAULT 'Non-stop',
  cabin_class    TEXT NOT NULL DEFAULT 'economy',
  price          NUMERIC(14,2) NOT NULL CHECK (price >= 0),
  currency       TEXT NOT NULL DEFAULT 'TZS',
  baggage        TEXT NOT NULL DEFAULT '23kg checked',
  is_available   BOOLEAN NOT NULL DEFAULT TRUE,
  is_published   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_flights_origin      ON flights_searches(origin);
CREATE INDEX idx_flights_destination ON flights_searches(destination);

-- ---- Currency seed (TZS reference rates) ----------------------------
INSERT INTO currency_rates (base, currency, rate) VALUES
  ('TZS', 'EUR', 0.00038),
  ('TZS', 'USD', 0.00039),
  ('TZS', 'GBP', 0.00031),
  ('TZS', 'KES', 0.0503),
  ('TZS', 'BWP', 0.0763),
  ('TZS', 'ZAR', 0.0069),
  ('TZS', 'AUD', 0.00058),
  ('TZS', 'CAD', 0.00053),
  ('TZS', 'RWF', 0.5625),
  ('TZS', 'UGX', 1.1200),
  ('TZS', 'CHF', 0.00034),
  ('TZS', 'INR', 0.0327),
  ('TZS', 'JPY', 0.0581)
ON CONFLICT (base, currency) DO UPDATE SET rate = EXCLUDED.rate, updated_at = now();

-- ---- Accommodation seed --------------------------------------------
INSERT INTO hotels_accommodation
  (name, slug, category, place_slug, city, region, address, description, stars,
   guest_rating, review_count, price_per_night_tzs, currency, cover_image, features, amenities, max_guests)
VALUES
  ('Serengeti Safari Lodge', 'serengeti-safari-lodge', 'lodge', 'serengeti-national-park', 'Seronera', 'Mara',
   'Serengeti Plains', 'Classic tented camp on the endless Serengeti plains. Watch the migration from your own deck.',
   4, 4.7, 382, 180000, 'TZS',
   'https://images.unsplash.com/photo-1521405924368-64c5b84bec60?w=1600&q=78&auto=format&fit=crop',
   ARRAY['Game drives', 'Bush walks', 'Hot-air balloon', 'Star-gazing', 'Campfire dinners'],
   ARRAY['En-suite tent', 'Hot shower', 'Solar power', 'WiFi in main area', 'Restaurant', 'Bar', 'Pool'],
   6),
  ('Ngorongoro Crater Camp', 'ngorongoro-crater-camp', 'lodge', 'ngorongoro-crater', 'Ngorongoro', 'Arusha',
   'Crater Rim', 'Perched on the crater rim with unmatched views of the caldera floor and its wildlife.',
   4, 4.6, 211, 265000, 'TZS',
   'https://images.unsplash.com/photo-1523805009345-7448845a9e53?w=1600&q=78&auto=format&fit=crop',
   ARRAY['Crater floor drives', 'Olduvai Gorge visit', 'Flamingo viewing', 'Walking safari'],
   ARRAY['En-suite rooms', 'Crater-view terrace', 'Restaurant', 'Bar', 'WiFi'],
   6),
  ('Zanzibar Spice Resort', 'zanzibar-spice-resort', 'resort', 'zanzibar-beaches', 'Jambiani', 'Zanzibar',
   'Jambiani Beach, South Coast', 'Beachfront resort with a spice farm on the grounds, palm trees and turquoise water.',
   5, 4.8, 541, 420000, 'TZS',
   'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=1600&q=78&auto=format&fit=crop',
   ARRAY['Private beach', 'Water sports', 'Spa', 'Fine dining', 'Spice farm tour', 'Dhow cruise'],
   ARRAY['Beachfront bungalows', 'Pool', 'Free WiFi', 'Restaurant', 'Bar', 'Spa', 'Airport shuttle'],
   8),
  ('Dar es Salaam City Apartment', 'dar-es-salaam-city-apartment', 'apartment', 'dar-es-salaam-beaches', 'Masaki', 'Dar es Salaam',
   'Haile Selassie Road', 'Self-catering apartment in the heart of the city, minutes from the Msasani waterfront.',
   3, 4.3, 176, 95000, 'TZS',
   'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=1600&q=78&auto=format&fit=crop',
   ARRAY['Full kitchen', 'Parking', 'Air conditioning', 'Pool access'],
   ARRAY['Fully furnished', 'Kitchenette', 'AC', 'Parking', 'WiFi', 'City view'],
   4),
  ('Kilimanjaro Vineyard Lodge', 'kilimanjaro-vineyard-lodge', 'lodge', 'mount-kilimanjaro', 'Moshi', 'Kilimanjaro',
   'Kilimanjaro foothills', 'Garden suites with daylight views of the mountain. A quiet boutique base before the climb.',
   4, 4.6, 298, 195000, 'TZS',
   'https://images.unsplash.com/photo-1544554838-a2c4d1d0e2f0?w=1600&q=78&auto=format&fit=crop',
   ARRAY['Mountain views', 'Guided hikes', 'Cafe', 'Wellness', 'Gear rental'],
   ARRAY['Garden suites', 'Cafe', 'WiFi', 'Parking', 'Fireplace lounge'],
   6),
  ('Zanzibar Beach Bungalow', 'zanzibar-beach-bungalow', 'bnb', 'zanzibar-beaches', 'Paje', 'Zanzibar',
   'Paje Beach', 'Private bungalow with direct beach access. Snorkelling and kite-surfing right off the sand.',
   4, 4.7, 412, 155000, 'TZS',
   'https://images.unsplash.com/photo-1532285146620-c7b1a1294c8b?w=1600&q=78&auto=format&fit=crop',
   ARRAY['Direct beach access', 'Snorkelling', 'Kite-surf school', 'Sunset views'],
   ARRAY['Private bungalow', 'Breakfast included', 'Snorkel gear', 'Free WiFi', 'Beach deck'],
   4),
  ('Stone Town Heritage Hotel', 'stone-town-heritage-hotel', 'hotel', 'stone-town-old-town', 'Stone Town', 'Zanzibar',
   'Shangani Street', 'Carved-doors boutique hotel inside a restored 19th-century merchant house in Stone Town.',
   4, 4.5, 367, 210000, 'TZS',
   'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?w=1600&q=78&auto=format&fit=crop',
   ARRAY['Rooftop dining', 'Walking tours', 'Spice market nearby', 'Courtyard cafe'],
   ARRAY['AC rooms', 'Buffet breakfast', 'WiFi', 'Safe', 'Currency exchange'],
   4),
  ('Tarangire Treetops Camp', 'tarangire-treetops-camp', 'lodge', 'tarangire-national-park', 'Tarangire', 'Manyara',
   'Tarangire River', 'Treehouse-style suites raised into baobab and marula trees, overlooking elephant country.',
   4, 4.7, 254, 310000, 'TZS',
   'https://images.unsplash.com/photo-1547471080-7cc2caa01a7e?w=1600&q=78&auto=format&fit=crop',
   ARRAY['Elephant viewing', 'Night drives', 'Baobab walks', 'Guided bush walks'],
   ARRAY['Treehouse suites', 'En-suite', 'Private deck', 'Dining tent', 'Bar', 'WiFi in common area'],
   4)
ON CONFLICT (slug) DO UPDATE SET
  name            = EXCLUDED.name,
  category        = EXCLUDED.category,
  place_slug      = EXCLUDED.place_slug,
  city            = EXCLUDED.city,
  region          = EXCLUDED.region,
  address         = EXCLUDED.address,
  description     = EXCLUDED.description,
  stars           = EXCLUDED.stars,
  guest_rating    = EXCLUDED.guest_rating,
  review_count    = EXCLUDED.review_count,
  price_per_night_tzs = EXCLUDED.price_per_night_tzs,
  cover_image     = EXCLUDED.cover_image,
  features        = EXCLUDED.features,
  amenities       = EXCLUDED.amenities,
  max_guests      = EXCLUDED.max_guests,
  updated_at      = now();

-- ---- Restaurant seed ------------------------------------------------
INSERT INTO restaurants
  (name, slug, city, region, address, description, cuisine, dietary, phone,
   min_price, max_price, price_level, ratings, review_count, cover_image, features, is_open_now, hours)
VALUES
  ('Mama''s Kitchen', 'mamas-kitchen', 'Dar es Salaam', 'Dar es Salaam', 'Kariakoo Market Rd',
   'Family-run coastal kitchen serving fresh seafood, pilau and hot chapati. A local favourite since the 80s.',
   'Tanzanian', ARRAY['vegetarian'], '+255 22 218 3400',
   8000, 25000, 2, '{"avg":4.5,"count":214}'::jsonb, 214,
   'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1600&q=78&auto=format&fit=crop',
   ARRAY['Seafood', 'Local pilau', 'Chapati & mandazi', 'Takeaway', 'M-Pesa accepted'],
   TRUE, '08:00-22:00'),
  ('Stone Town Spice', 'stone-town-spice', 'Stone Town', 'Zanzibar', 'Kenkeni Street',
   'Rooftop dining over Stone Town''s rooftops. Swahili-Arabic spices, coconut curries and live Taarab music.',
   'Swahili', ARRAY['vegetarian', 'halal'], '+255 24 223 1188',
   15000, 45000, 3, '{"avg":4.6,"count":312}'::jsonb, 312,
   'https://images.unsplash.com/photo-1552566626-52f8b828add9?w=1600&q=78&auto=format&fit=crop',
   ARRAY['Rooftop', 'Spice cuisine', 'Live Taarab music', 'Seafood', 'Zanzibar pizza'],
   TRUE, '10:00-23:00'),
  ('Market Fresh Bistro', 'market-fresh-bistro', 'Arusha', 'Arusha', 'Sokoine Road',
   'Cafe-bistro sourcing daily from the central market. Great coffee, smoothies and big lunch salads.',
   'Cafe', ARRAY['vegetarian', 'vegan', 'gluten-free'], '+255 27 254 8899',
   6000, 18000, 2, '{"avg":4.4,"count":189}'::jsonb, 189,
   'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=1600&q=78&auto=format&fit=crop',
   ARRAY['Specialty coffee', 'Fresh juices', 'Salads', 'Breakfast all day', 'Free WiFi'],
   TRUE, '07:00-21:00'),
  ('Kilimanjaro View Grill', 'kilimanjaro-view-grill', 'Moshi', 'Kilimanjaro', 'Kaunde Street',
   'Steaks and craft beer on a terrace facing the mountain — clear mornings show the whole summit ridge.',
   'International', ARRAY[]::TEXT[], '+255 76 789 1122',
   22000, 65000, 3, '{"avg":4.7,"count":401}'::jsonb, 401,
   'https://images.unsplash.com/photo-1424847651672-bf20a4b0982b?w=1600&q=78&auto=format&fit=crop',
   ARRAY['Steakhouse', 'Mountain views', 'Craft beer', 'Wine list', 'Live music Fridays'],
   TRUE, '12:00-23:30'),
  ('Ferry Beach Grill', 'ferry-beach-grill', 'Zanzibar', 'Zanzibar', 'Kendwa Beach',
   'Sundowner beach grill with DJs after dark and fresh lines-caught fish on the coals.',
   'Seafood', ARRAY['halal'], '+255 24 224 0066',
   12000, 38000, 3, '{"avg":4.3,"count":277}'::jsonb, 277,
   'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1600&q=78&auto=format&fit=crop',
   ARRAY['Beach bar', 'Grilled seafood', 'Sundowner DJs', 'Full moon parties', 'Kids area'],
   TRUE, '15:00-00:00'),
  ('Mama Ntilie Home Cooking', 'mama-ntilie-home-cooking', 'Dodoma', 'Dodoma', 'Makole Street',
   'Daily-changing Swahili home cooking: ugali with beans and greens, plus the Dodoma speciality, mbuzi choma.',
   'Tanzanian', ARRAY['vegetarian'], '+255 26 296 3321',
   5000, 15000, 1, '{"avg":4.6,"count":165}'::jsonb, 165,
   'https://images.unsplash.com/photo-1484723091739-30a097e8f929?w=1600&q=78&auto=format&fit=crop',
   ARRAY['Home cooking', 'Daily menu', 'Ugali & greens', 'Very cheap'],
   FALSE, '11:00-16:00')
ON CONFLICT (slug) DO UPDATE SET
  name         = EXCLUDED.name,
  city         = EXCLUDED.city,
  region       = EXCLUDED.region,
  address      = EXCLUDED.address,
  description  = EXCLUDED.description,
  cuisine      = EXCLUDED.cuisine,
  dietary      = EXCLUDED.dietary,
  phone        = EXCLUDED.phone,
  min_price    = EXCLUDED.min_price,
  max_price    = EXCLUDED.max_price,
  price_level  = EXCLUDED.price_level,
  ratings      = EXCLUDED.ratings,
  review_count = EXCLUDED.review_count,
  cover_image  = EXCLUDED.cover_image,
  features     = EXCLUDED.features,
  hours        = EXCLUDED.hours,
  updated_at   = now();

-- ---- Health facilities seed ------------------------------------------
INSERT INTO health_facilities
  (name, slug, type, city, region, address, phone, coordinates, specialities, services, languages,
   rating, review_count, cover_image, is_emergency, hours, insurance)
VALUES
  ('Aga Khan Hospital Dar es Salaam', 'aga-khan-hospital-dar', 'hospital', 'Dar es Salaam', 'Dar es Salaam',
   'Ocean Road, Upanga', '+255 22 211 5151', '6.8167, 39.2833',
   ARRAY['Cardiology', 'Oncology', 'Pregnancy', 'Emergency', 'Radiology', 'Surgery'],
   ARRAY['Emergency', 'Outpatient', 'Inpatient', 'Imaging', 'Laboratory', 'Pharmacy'],
   ARRAY['English', 'Kiswahili'], 4.6, 128,
   'https://images.unsplash.com/photo-1586773860418-d37222d8fce3?w=1600&q=78&auto=format&fit=crop',
   TRUE, '24/7', 'International insurance accepted'),
  ('Muhimbili National Hospital', 'muhimbili-national-hospital', 'hospital', 'Dar es Salaam', 'Dar es Salaam',
   'United Nations Road', '+255 22 215 0402', '6.8200, 39.2850',
   ARRAY['Cardiology', 'NICU', 'Infectious diseases', 'Neurosurgery', 'Oncology'],
   ARRAY['Emergency', 'Inpatient', 'Surgery', 'Laboratory', 'Pharmacy'],
   ARRAY['English', 'Kiswahili'], 4.1, 512,
   'https://images.unsplash.com/photo-1587351021759-3e566b6af7cc?w=1600&q=78&auto=format&fit=crop',
   TRUE, '24/7', 'Public / NHC insurance'),
  ('Arusha Lutheran Medical Centre', 'arusha-lutheran-medical-centre', 'hospital', 'Arusha', 'Arusha',
   'Sokoine Road', '+255 27 254 8440', '3.3869, 36.6830',
   ARRAY['General surgery', 'Obstetrics', 'Emergency', 'Ophthalmology'],
   ARRAY['Emergency', 'Outpatient', 'Maternity', 'Dental', 'Laboratory', 'Pharmacy'],
   ARRAY['English', 'Kiswahili'], 4.3, 176,
   'https://images.unsplash.com/photo-1551190849-012113a355dc?w=1600&q=78&auto=format&fit=crop',
   TRUE, '24/7', 'Some insurances'),
  ('Serengeti Medical Clinic', 'serengeti-medical-clinic', 'clinic', 'Seronera', 'Mara',
   'Park headquarters', '+255 28 262 1540', '2.3333, 34.8333',
   ARRAY['General practice', 'Travel medicine', 'Emergency', 'Anti-malarials'],
   ARRAY['Walk-in clinic', 'First aid', 'Malaria testing', 'Airstrip evacuation point'],
   ARRAY['English', 'Kiswahili'], 4.2, 96,
   'https://images.unsplash.com/photo-1580281657527-47f249e8f4df?w=1600&q=78&auto=format&fit=crop',
   FALSE, '07:00-19:00', 'Travel insurance / cash'),
  ('Stone Town Clinic Zanzibar', 'stone-town-clinic-zanzibar', 'clinic', 'Stone Town', 'Zanzibar',
   'Malindi Street', '+255 24 223 1540', '6.1649, 39.1903',
   ARRAY['General practice', 'Pediatrics', 'Tourist health', 'Anti-malarials'],
   ARRAY['Consultations', 'Diagnostics', 'Pharmacy', 'Vaccinations'],
   ARRAY['English', 'Kiswahili', 'Basic Italian'], 4.0, 84,
   'https://images.unsplash.com/photo-1512069772985-fd7e7fc0e0a5?w=1600&q=78&auto=format&fit=crop',
   FALSE, '08:00-21:00', 'Cash / travel insurance'),
  ('Shelly Beach Pharmacy', 'shelly-beach-pharmacy', 'pharmacy', 'Mombasa Rd, Dar', 'Dar es Salaam',
   'Shelly Beach Rd', '+255 22 260 2233', '7.1180, 39.3950',
   ARRAY['OTC medicines', 'Travel kit', 'First aid'],
   ARRAY['Prescriptions', 'OTC', 'Consultation', 'Delivery'],
   ARRAY['English', 'Kiswahili'], 4.4, 61,
   'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?w=1600&q=78&auto=format&fit=crop',
   FALSE, '08:00-22:00', 'Cash / mobile money')
ON CONFLICT (slug) DO UPDATE SET
  name         = EXCLUDED.name,
  type         = EXCLUDED.type,
  city         = EXCLUDED.city,
  region       = EXCLUDED.region,
  address      = EXCLUDED.address,
  phone        = EXCLUDED.phone,
  coordinates  = EXCLUDED.coordinates,
  specialities = EXCLUDED.specialities,
  services     = EXCLUDED.services,
  languages    = EXCLUDED.languages,
  rating       = EXCLUDED.rating,
  review_count = EXCLUDED.review_count,
  cover_image  = EXCLUDED.cover_image,
  is_emergency = EXCLUDED.is_emergency,
  hours        = EXCLUDED.hours,
  insurance    = EXCLUDED.insurance,
  updated_at   = now();

-- ---- Public transport seed --------------------------------------------
INSERT INTO public_transport_routes
  (route, origin, destination, transit_type, operator, frequency, price_per_person, currency, stops, headquarter, depot, schedule)
VALUES
  ('Daladala 44', 'Posta, Dar es Salaam', 'Mbezi Cage', 'daladala', 'Utoufa Dar', 'Rush every 5-8 min; off-peak 10-15 min',
   800, 'TZS', ARRAY['Posta', 'Gerezani', 'Tandika', 'Mbagala', 'Mbezi Cage'], 'Ubungo', 'Mbezi', '05:30-22:00 daily'),
  ('Daladala 23', 'Kariakoo', 'Sinza Kogoro A', 'daladala', 'Kariakoo Operator', 'Every 5-10 min',
   700, 'TZS', ARRAY['Kariakoo', 'Uhuru St', 'Magufuli', 'Sinza Kogoro A'], 'Kariakoo', 'Sinza', '05:30-22:30 daily'),
  ('BRT Line 1 (Daladala BRT)', 'Kimara Stop', 'Kariakoo BRT Terminal', 'bus', 'DART', 'A BRT bus every 3-5 min',
   1000, 'TZS', ARRAY['Kimara', 'Ubungo', 'Magomeni', 'Jangwani', 'Kariakoo BRT Terminal'], 'Ubungo', 'Ubungo', '05:00-23:00 daily'),
  ('Kilimanjaro Shuttle', 'Kilimanjaro Airport (JRO)', 'Arusha city centre', 'shuttle', 'Riverside Shuttle', 'Daily (AI) 06:00, 09:30, 12:30, 15:30, 18:00',
   25000, 'TZS', ARRAY['JRO', 'Moshi town', 'Arusha'], 'JRO', 'Arusha', 'Timetable per booking'),
  ('Zanzibar Stone Town Water Ferry', 'Stone Town (Zanzibar)', 'Mikunguni Port Ferry', 'ferry', 'Azam Marine', 'Daily 07:00, 12:00, 16:30',
   5000, 'TZS', ARRAY['Stone Town', 'Michenzani', 'Mikunguni'], 'Stone Town', 'Mikunguni', 'Ticket desk opens 30 min before departure'),
  ('Kilwa Ferry', 'Dar es Salaam ferry terminal', 'Kilwa Kisiwani', 'ferry', 'Kilwa Marine', 'Wed & Sat 06:00 (weather permitting)',
   45000, 'TZS', ARRAY['Kivukoni Ferry', 'Ras Banas', 'Kilwa Kisiwani'], 'Kivukoni', 'Kilwa', 'Check season'),
  ('TRC coastal train', 'Dar es Salaam (TRC)', 'Mwanza', 'train', 'TRC', 'Daily 11:30',
   55000, 'TZS', ARRAY['Dar (TRC)', 'Kilindini', 'Urambo', 'Tabora', 'Mwanza'], 'Dar (TRC)', 'Mwanza', 'Ticketing 2 days before'),
  ('Morogoro-Coastal bus', 'Dar es Salaam (Ubungo)', 'Morogoro (Boma road)', 'bus', 'Kilimanjaro Express', 'Daily 06:00, 08:00, 12:00, 16:00',
   9000, 'TZS', ARRAY['Ubungo', 'Kimara', 'Vigwaza', 'Chalinze', 'Morogoro'], 'Ubungo', 'Morogoro', 'Timetable visible at Ubungo counter'),
  ('Stone Town-Unguja Nungwi bus', 'Stone Town (Darajani)', 'Nungwi Beach', 'daladala', 'Northern Route', 'Every 30 min until 17:00',
   3000, 'TZS', ARRAY['Darajani', 'Mahonda road', 'Gamba', 'Nungwi Beach'], 'Darajani', 'Nungwi', '06:00-17:30 daily'),
  ('Voi Shuttle', 'Voi town', 'Tanga city', 'bus', 'Tanga Buses', 'Daily 07:00, 09:00, 13:00',
   26000, 'TZS', ARRAY['Voi', 'Kisinde', 'Tanga city'], 'Voi', 'Tanga', 'Call +255 46 222 to confirm')
ON CONFLICT (route) DO UPDATE SET
  origin           = EXCLUDED.origin,
  destination      = EXCLUDED.destination,
  transit_type     = EXCLUDED.transit_type,
  operator         = EXCLUDED.operator,
  frequency        = EXCLUDED.frequency,
  price_per_person = EXCLUDED.price_per_person,
  currency         = EXCLUDED.currency,
  stops            = EXCLUDED.stops,
  headquarter      = EXCLUDED.headquarter,
  depot            = EXCLUDED.depot,
  schedule         = EXCLUDED.schedule,
  updated_at       = now();

-- ---- Flight offers seed ------------------------------------------------
-- A snapshot of the demo offer inventory (the UI shows "demo mode" when the
-- provider is mock). In production an OTA connector would refresh this table.
INSERT INTO flights_searches
  (airline, flight_number, origin, origin_city, destination, destination_city,
   departure_date, departure_time, arrival_time, duration, stops, stops_text,
   cabin_class, price, currency, baggage)
VALUES
  ('Air Tanzania', 'TC 130', 'DAR', 'Dar es Salaam', 'ZNZ', 'Zanzibar',
   CURRENT_DATE + 3, '08:30', '09:05', '35 min', 0, 'Non-stop', 'economy',
   92000, 'TZS', '23kg checked'),
  ('Air Tanzania', 'TC 134', 'DAR', 'Dar es Salaam', 'ZNZ', 'Zanzibar',
   CURRENT_DATE + 3, '16:45', '17:20', '35 min', 0, 'Non-stop', 'economy',
   92000, 'TZS', '23kg checked'),
  ('Precision Air', 'PW 434', 'DAR', 'Dar es Salaam', 'JRO', 'Kilimanjaro',
   CURRENT_DATE + 5, '09:15', '10:50', '1h 35m', 0, 'Non-stop', 'economy',
   185000, 'TZS', '23kg checked'),
  ('Precision Air', 'PW 210', 'DAR', 'Dar es Salaam', 'JRO', 'Kilimanjaro',
   CURRENT_DATE + 5, '17:30', '19:05', '1h 35m', 0, 'Non-stop', 'economy',
   195000, 'TZS', '23kg checked'),
  ('Coastal Aviation', 'CQ 541', 'ZNZ', 'Zanzibar', 'SEU', 'Seronera Airstrip',
   CURRENT_DATE + 7, '08:00', '09:45', '1h 45m', 1, '1 stop (Arusha)', 'economy',
   268000, 'TZS', '15kg soft bag'),
  ('Coastal Aviation', 'CQ 201', 'ZNZ', 'Zanzibar', 'LKY', 'Lake Manyara Airstrip',
   CURRENT_DATE + 7, '09:30', '11:20', '1h 50m', 1, '1 stop (Arusha)', 'economy',
   245000, 'TZS', '15kg soft bag'),
  ('Air Tanzania', 'TC 256', 'DAR', 'Dar es Salaam', 'MYQ', 'Mwanza',
   CURRENT_DATE + 9, '10:10', '12:35', '2h 25m', 0, 'Non-stop', 'economy',
   225000, 'TZS', '23kg checked'),
  ('Kenya Airways', 'KQ 483', 'DAR', 'Dar es Salaam', 'JRO', 'Kilimanjaro',
   CURRENT_DATE + 12, '14:20', '15:55', '1h 35m', 0, 'Non-stop', 'economy',
   210000, 'TZS', '23kg checked'),
  ('Ethiopian Airlines', 'ET 893', 'DAR', 'Dar es Salaam', 'ADD', 'Addis Ababa (international)',
   CURRENT_DATE + 14, '04:05', '06:40', '2h 35m', 0, 'Non-stop', 'economy',
   890000, 'TZS', '30kg checked'),
  ('Precision Air', 'PW 110', 'DAR', 'Dar es Salaam', 'MZA', 'Mzizima (Mafia Island)',
   CURRENT_DATE + 16, '09:40', '10:25', '45 min', 0, 'Non-stop', 'economy',
   175000, 'TZS', '15kg soft bag')
ON CONFLICT DO NOTHING;
