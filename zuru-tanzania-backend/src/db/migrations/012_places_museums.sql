-- 012_places_museums.sql
-- Museums of Tanzania. Split from 011 because Postgres cannot USE a newly
-- added enum value inside the transaction that added it, so `museum` rows are
-- inserted here, in a later transaction.
-- Safe to re-run: every INSERT is an ON CONFLICT (slug) upsert.

INSERT INTO places (name, slug, place_type, region, description, latitude, longitude, cover_image, offerings) VALUES
('National Museum of Tanzania', 'national-museum-of-tanzania', 'museum', 'Dar es Salaam',
 'The country''s flagship museum on Shaaban Robert Street, with early human fossils, Kiswahili and coastal heritage, royal ceremonial boats and ethnographic collections.',
 -6.8167, 39.2917, '/photos/national-museum-of-tanzania.jpg',
 '["Early human fossil exhibits","Kiswahili and coastal heritage","Royal ceremonial boats","Ethnography galleries","Mikumi wildlife hall","Guided tours"]'),
('Village Museum (Makumbusho)', 'village-museum', 'museum', 'Dar es Salaam',
 'An open-air museum in Mikocheni showing traditional houses from across Tanzania, with dance performances and craft demonstrations.',
 -6.775, 39.2333, '/photos/village-museum.jpg',
 '["Traditional houses from 16 ethnic groups","Live dance performances","Craft and basketry demonstrations","Guided cultural tours","Souvenir shop"]'),
('Arusha Declaration Museum', 'arusha-declaration-museum', 'museum', 'Arusha',
 'Housed in the old German boma, it tells the story of Tanzania''s independence, the Arusha Declaration and the life of Julius Nyerere.',
 -3.3667, 36.6833, '/photos/arusha-declaration-museum.jpg',
 '["Independence and union history","Arusha Declaration exhibits","Julius Nyerere life","Old German boma building","Political heritage"]'),
('Kalenga Museum', 'kalenga-museum', 'museum', 'Iringa',
 'A regional history museum in Kalenga holding the skull of Chief Mkwawa, resistance leader against German colonial rule.',
 -8.5667, 35.5, '/photos/kalenga-museum.jpg',
 '["Skull of Chief Mkwawa","Hehe resistance history","Colonial-era artefacts","Regional heritage","Guided visits"]'),
('History of Zanzibar Museum', 'history-of-zanzibar-museum', 'museum', 'Zanzibar',
 'The Peace Memorial Museum in Stone Town covering Zanzibar''s sultanate, the spice trade, slavery, the revolution and independence.',
 -6.1622, 39.1888, '/photos/history-of-zanzibar-museum.jpg',
 '["Sultanate and spice trade","Slavery and the revolution","Independence exhibits","Photography and documents","Stone Town walking tours"]'),
('Old Fort Cultural Centre', 'old-fort-zanzibar', 'museum', 'Zanzibar',
 'Ngome Kongwe, the oldest building in Stone Town, built by Omani Arabs in the 1690s; now a cultural centre with a museum, arena and crafts market.',
 -6.1622, 39.1872, '/photos/old-fort-zanzibar.jpg',
 '["17th century Omani fort","History and culture museum","Crafts and curio market","Open-air arena","Evening shows"]'),
('House of Wonders', 'house-of-wonders', 'museum', 'Zanzibar',
 'Beit al-Ajaib, the ceremonial palace of the Sultan of Zanzibar and a landmark of the Stone Town seafront.',
 -6.1628, 39.1889, '/photos/house-of-wonders.jpg',
 '["Historic seafront palace","Sultan era exhibits","Clock tower landmark","Seafront views","Guided history tours"]')
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name, place_type = EXCLUDED.place_type, region = EXCLUDED.region,
  description = EXCLUDED.description, latitude = EXCLUDED.latitude, longitude = EXCLUDED.longitude,
  cover_image = EXCLUDED.cover_image, offerings = EXCLUDED.offerings,
  is_published = TRUE, updated_at = now();

-- Featured museum destination so the Destinations page links through.
INSERT INTO destinations (name, slug, region, description, latitude, longitude, cover_image, is_published) VALUES
('Village Museum', 'village-museum', 'Dar es Salaam',
 'An open-air museum of traditional Tanzanian houses, dances and crafts in Mikocheni.',
 -6.775, 39.2333, '/photos/village-museum.jpg', TRUE),
('History of Zanzibar Museum', 'history-of-zanzibar-museum', 'Zanzibar',
 'The Peace Memorial Museum in Stone Town: sultanate, spice trade, slavery and revolution.',
 -6.1622, 39.1888, '/photos/history-of-zanzibar-museum.jpg', TRUE)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name, region = EXCLUDED.region, description = EXCLUDED.description,
  latitude = EXCLUDED.latitude, longitude = EXCLUDED.longitude,
  cover_image = EXCLUDED.cover_image, is_published = TRUE;
