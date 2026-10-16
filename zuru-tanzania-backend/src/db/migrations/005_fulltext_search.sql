-- Weighted full-text search for tours and destinations, replacing ILIKE '%q%'.
-- 'english' is deliberate: the searchable corpus is proper nouns (Serengeti,
-- Ngorongoro, Kilimanjaro) and English prose, not Swahili inflected text.
-- Stemming also makes "booking" match "book", which plain trigram search misses.

ALTER TABLE tours ADD COLUMN search_vector tsvector
  GENERATED ALWAYS AS (
    setweight(to_tsvector('english', COALESCE(title, '')), 'A') ||
    setweight(to_tsvector('english', COALESCE(description, '')), 'B') ||
    setweight(to_tsvector('english', COALESCE(category, '')), 'C') ||
    setweight(to_tsvector('english', COALESCE(difficulty, '')), 'C')
  ) STORED;

ALTER TABLE destinations ADD COLUMN search_vector tsvector
  GENERATED ALWAYS AS (
    setweight(to_tsvector('english', COALESCE(name, '')), 'A') ||
    setweight(to_tsvector('english', COALESCE(region, '')), 'B') ||
    setweight(to_tsvector('english', COALESCE(description, '')), 'C')
  ) STORED;

CREATE INDEX idx_tours_search ON tours USING GIN (search_vector);
CREATE INDEX idx_destinations_search ON destinations USING GIN (search_vector);

-- Unaccented matching for names like "Serengeti" vs "Serengeta", plus typo
-- tolerance via pg_trgm. Kept separate from the tsvector index: trigram scans
-- the text and is only used when FTS finds nothing.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX idx_tours_title_trgm ON tours USING GIN (title gin_trgm_ops);
CREATE INDEX idx_destinations_name_trgm ON destinations USING GIN (name gin_trgm_ops);