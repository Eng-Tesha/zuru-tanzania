-- AI travel assistant data: planner, safety, languages, health, translations.
-- Safe to re-run: existing tables are left untouched.

-- Core user preferences for the AI assistant.
CREATE TABLE IF NOT EXISTS user_ai_preferences (
  user_id       UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  language_code TEXT NOT NULL DEFAULT 'en',
  currency_code TEXT NOT NULL DEFAULT 'TZS',
  home_region   TEXT NOT NULL DEFAULT '',
  travel_style  TEXT NOT NULL DEFAULT '',
  budget_tier   TEXT NOT NULL DEFAULT '',
  interests     TEXT NOT NULL DEFAULT '',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One saved AI trip plan per row (planner output + user notes).
CREATE TABLE IF NOT EXISTS user_trip_plans (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  destination   TEXT NOT NULL DEFAULT '',
  start_date    DATE,
  end_date      DATE,
  travellers    TEXT NOT NULL DEFAULT '',
  budget_brief  TEXT NOT NULL DEFAULT '',
  notes         TEXT NOT NULL DEFAULT '',
  plan_text     TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_user_trip_plans_user ON user_trip_plans(user_id);

-- User-safety notes: emergency contacts and scam alerts saved per user.
CREATE TABLE IF NOT EXISTS user_safety_alerts (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category      TEXT NOT NULL DEFAULT 'general',
  title         TEXT NOT NULL,
  body          TEXT NOT NULL,
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_user_safety_alerts_user ON user_safety_alerts(user_id);

-- User language picks used to select the display language for the app.
CREATE TABLE IF NOT EXISTS user_languages (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code          TEXT NOT NULL,
  label         TEXT NOT NULL,
  order_idx     INTEGER NOT NULL DEFAULT 0,
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_user_languages_user ON user_languages(user_id);

-- Health advice shown in the safety hub.
CREATE TABLE IF NOT EXISTS health_advice (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category      TEXT NOT NULL DEFAULT 'general',
  title         TEXT NOT NULL,
  body          TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Campaign content (admin-managed later; seeds are the first row set).
CREATE TABLE IF NOT EXISTS safety_campaigns (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category      TEXT NOT NULL DEFAULT 'general',
  title         TEXT NOT NULL,
  body          TEXT NOT NULL,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  starts_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- App-wide settings (title, payment policy, emergency contact walkthrough flag).
CREATE TABLE IF NOT EXISTS app_settings (
  key           TEXT PRIMARY KEY,
  value         TEXT NOT NULL DEFAULT ''
);

-- Translations fall back to the app_settings blob so a single row carries all
-- locale data and migrations never break when new languages arrive.
CREATE TABLE IF NOT EXISTS translation_keys (
  key            TEXT NOT NULL,
  locale         TEXT NOT NULL DEFAULT 'en',
  value          TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (key, locale)
);
CREATE INDEX IF NOT EXISTS idx_translation_keys_locale ON translation_keys(locale);

-- Seed the AI preferences table for all existing users (idempotent).
INSERT INTO user_ai_preferences (user_id, language_code, currency_code, home_region, travel_style, budget_tier, interests, updated_at)
SELECT id, 'en', 'TZS', '', '', '', '', now()
FROM users
ON CONFLICT (user_id) DO NOTHING;

-- Safety campaign text (active until the admin UI replaces it).
INSERT INTO safety_campaigns (category, title, body, is_active, starts_at, expires_at)
VALUES ('general', 'Tanzania travel safety reminder', 'This is the default safety campaign. Avoid walking alone at night in unfamiliar areas, keep valuables out of sight, use registered transport, confirm prices before paying, and share your route with someone you trust. In an emergency call 119 (police/fire/ambulance) or 118 (marine police).', TRUE, NOW() - INTERVAL '1 day', NOW() + INTERVAL '30 days');

-- Health preparation boilerplate.
INSERT INTO health_advice (category, title, body)
VALUES ('preparation', 'Before you go', 'Check malaria prophylaxis and yellow-fever requirements with a travel clinic. Carry a basic medical kit, use high-factor sunscreen, and drink bottled or boiled water in areas without reliable tap water.'),
('health', 'Food and water', 'Eat food that is thoroughly cooked and served hot. Avoid raw salads, unpeeled fruit and ice unless it is made from purified water. Peeling your own fruit and using bottled water for brushing teeth greatly reduces stomach illness risk.'),
('travel', 'Guides and transport', 'Use registered guides for safaris and treks. Confirm driver and vehicle details before departure, and agree a price in advance. Take motion-sickness medication on long routes.'),
('health', 'Alcohol and night safety', 'Drink responsibly and never leave your drink unattended. Avoid walking alone at night in unfamiliar neighbourhoods, especially around tourist areas where distraction and theft scams are common.'),
('health', 'When to seek medical help', 'Seek urgent care for high fever, uncontrolled bleeding, difficulty breathing, severe dehydration, chest pain, or a head injury. Carry the number of the nearest clinic and your travel insurance provider.');

-- Seed translation keys (fallback copy used until the admin UI adds more).
-- Idempotent on re-run: translation_keys has a composite primary key
-- (key, locale), so every duplicate row is ignored instead of failing.
INSERT INTO translation_keys (key, locale, value) VALUES
('menu.destinations', 'en', 'Destinations'),
('menu.tours', 'en', 'Tours'),
('menu.bookings', 'en', 'My bookings'),
('menu.safety', 'en', 'Safety'),
('menu.language', 'en', 'Language'),
('menu.plan', 'en', 'Plan your trip'),
('menu.about', 'en', 'About'),
('menu.contact', 'en', 'Contact'),
('btn.plan', 'en', 'Plan your trip'),
('btn.search', 'en', 'Search'),
('btn.book', 'en', 'Book now'),
('btn.login', 'en', 'Sign in'),
('btn.signup', 'en', 'Create account'),
('btn.save', 'en', 'Save'),
('btn.cancel', 'en', 'Cancel'),
('btn.submit', 'en', 'Submit'),
('btn.send', 'en', 'Send'),
('btn.close', 'en', 'Close'),
('page.home.title', 'en', 'Discover. Plan. Experience.'),
('page.home.tagline', 'en', 'Your all-in-one travel companion for an unforgettable East African journey.'),
('text.placeholder.search', 'en', 'Search tours, places, safety tips, languages...'),
('text.placeholder.find-destination', 'en', 'Find a destination, tour or activity'),
('text.plan.discover', 'en', 'Discover the best of Tanzania'),
('text.plan.tagline', 'en', 'A smart trip planner for travellers in Tanzania.'),
('text.plan.bullets', 'en', 'Get a day-by-day plan tailored to your destination, dates and interests. Review, edit, send or download before you go.'),
('text.safety.title', 'en', 'Safety first'),
('text.safety.bullets', 'en', 'Emergency contacts, scam alerts, health advice and local laws for Tanzania and Zanzibar.'),
('text.language.title', 'en', 'Languages'),
('text.language.note', 'en', 'Choose which languages you speak so we can show you content in them.'),
('text.health.title', 'en', 'Health info'),
('text.health.note', 'en', 'General health preparation, food and water safety, and when to get medical help. Not medical advice.'),
('text.emergency.title', 'en', 'Emergency contacts'),
('text.emergency.note', 'en', 'Quick numbers and who to call in Tanzania, Zanzibar and at sea.'),
('text.contact.title', 'en', 'Contact us'),
('safety.first', 'en', 'Safety First'),
('language', 'en', 'Language'),
('health', 'en', 'Health'),
('emergency.contacts', 'en', 'Emergency contacts'),
('health.advice', 'en', 'Health advice'),
('translations', 'en', 'Translations'),
('plan.your.trip', 'en', 'Plan your trip'),
('plan.day.by.day', 'en', 'Day-by-day plan'),
('plan.review', 'en', 'Review plan'),
('plan.edit', 'en', 'Edit plan'),
('plan.send', 'en', 'Send / download'),
('scam.alert', 'en', 'Scam alert'),
('quick.actions', 'en', 'Quick actions'),
('popular.destinations', 'en', 'Popular destinations'),
('emergency.ambulance', 'en', 'Ambulance'),
('emergency.police', 'en', 'Police'),
('emergency.fire', 'en', 'Fire'),
('emergency.sea.police', 'en', 'Marine police'),
('emergency.airport.ambulance', 'en', 'Airport ambulance'),
('emergency.airport.ambulance.details', 'en', 'In-Zanzibar emergency medical response.'),
('scam.phone.scams', 'en', 'Phone scams'),
('scam.avoid', 'en', 'Avoid phone/online scams'),
('health.mosquito', 'en', 'Mosquito-borne illness'),
('health.food', 'en', 'Food and water'),
('health.guided', 'en', 'Use a guide'),
('health.carry', 'en', 'Carry a basic kit'),
('health.symptoms', 'en', 'When to seek help'),
('general.help', 'en', 'General help')
ON CONFLICT (key, locale) DO NOTHING;
