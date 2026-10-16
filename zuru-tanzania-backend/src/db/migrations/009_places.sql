-- 009_places.sql
-- Places directory: national parks, historic sites, beaches and tourist
-- attraction centres across Tanzania. Each row carries a JSONB `offerings`
-- array describing what is available/provided to a visitor in that specific
-- area, which the storefront renders on the place detail page.

CREATE TYPE place_type AS ENUM (
  'national_park',
  'historic_site',
  'beach',
  'attraction'
);

CREATE TABLE places (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  slug          TEXT NOT NULL UNIQUE,
  place_type    place_type NOT NULL,
  region        TEXT NOT NULL,
  description   TEXT NOT NULL DEFAULT '',
  latitude      NUMERIC(9,6),
  longitude     NUMERIC(9,6),
  cover_image   TEXT,
  offerings     JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_published  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_places_type    ON places(place_type);
CREATE INDEX idx_places_region  ON places(region);
CREATE INDEX idx_places_pub     ON places(is_published);

-- Weighted full-text index so `q` also works against place names/descriptions.
ALTER TABLE places ADD COLUMN search_vector tsvector
  GENERATED ALWAYS AS (
    setweight(to_tsvector('english', COALESCE(name, '')), 'A') ||
    setweight(to_tsvector('english', COALESCE(description, '')), 'B')
  ) STORED;

CREATE INDEX idx_places_search ON places USING GIN (search_vector);
