-- 014_images_place_owner.sql
-- Places gained a public gallery endpoint in 009_places.sql, but the images
-- table CHECK still only allowed destination/tour/user. Allow 'place' too.
-- Idempotent: safe to re-run.

ALTER TABLE images DROP CONSTRAINT IF EXISTS images_owner_type_check;
ALTER TABLE images ADD CONSTRAINT images_owner_type_check
  CHECK (owner_type IN ('destination', 'tour', 'user', 'place'));
