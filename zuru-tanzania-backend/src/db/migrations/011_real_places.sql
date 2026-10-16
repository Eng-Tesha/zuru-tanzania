-- 011_real_places.sql
-- Curate the places directory with real, verifiable Tanzanian sites and give
-- every row a real photograph (stored as a /photos/<slug>.jpg path served by
-- the web app). A handful of earlier seed rows were placeholders that pointed
-- at places outside Tanzania (e.g. "Kasama Museum" is in Zambia) or carried
-- invented descriptions; those are removed here.
-- Safe to re-run: every INSERT is an ON CONFLICT (slug) upsert.

-- `museum` is a new place_type. PG requires the new enum value to be added in
-- its own statement and forbids USING it inside the same transaction, so the
-- museum rows are inserted by 012_places_museums.sql instead of here.
ALTER TYPE place_type ADD VALUE IF NOT EXISTS 'museum';

-- ---- Remove fabricated / non-Tanzanian placeholder rows ----------------
DELETE FROM places WHERE slug IN (
  'kasama-museum',      -- in Zambia, not Tanzania
  'ruins-of-ruwi',      -- Ruwi is in Oman
  'ruins-of-kigoma',    -- description was copy-pasted from Kilwa; no such ruins
  'nisiri',             -- invented
  'nisiri-reef',        -- invented
  'mbwakimbe',          -- invented
  'njombe',             -- description wrongly placed the Battle of Tabora here
  'daressalam',         -- duplicate of the Dar es Salaam beach row
  'jogoo-hill',         -- invented viewpoint
  'kongowe',            -- a village, not an attraction
  'serengeti-heritage-centre' -- invented venue
);

-- ---- National parks (photos are the matching file in /photos) ----------
INSERT INTO places (name, slug, place_type, region, description, latitude, longitude, cover_image, offerings) VALUES
('Serengeti National Park', 'serengeti-national-park', 'national_park', 'Mara',
 'Endless plains famous for the Great Migration: over a million wildebeest and zebra move through with lion, cheetah, elephant and giraffe.',
 -2.3333, 34.8333, '/photos/serengeti-national-park.jpg',
 '["Game drives","Great Migration river crossings","Hot-air balloon safari","Walking safari","Birdwatching","Bush camping"]'),
('Ngorongoro Crater', 'ngorongoro-crater', 'national_park', 'Arusha',
 'The worlds largest intact volcanic caldera, a natural amphitheatre holding black rhino, lion, flamingo and thousands of other animals.',
 -3.1617, 35.5876, '/photos/ngorongoro-crater.jpg',
 '["Crater floor game drive","Lake Magadi flamingos","Olduvai Gorge visit","Maasai cultural visit","Walking safari","Birdwatching"]'),
('Mount Kilimanjaro', 'mount-kilimanjaro', 'national_park', 'Kilimanjaro',
 'Africa''s highest peak at 5,895 m. Trekkers climb through rainforest, moorland, alpine desert and ice to the Uhuru summit.',
 -3.0674, 37.3556, '/photos/mount-kilimanjaro.jpg',
 '["Machame, Marangu, Lemosho, Rongai and Umbwe routes","Summit sunrise at Uhuru Peak","Mountain huts and camps","Porters and certified guides","Wildlife and plant zones","Acclimatisation days"]'),
('Tarangire National Park', 'tarangire-national-park', 'national_park', 'Manyara',
 'Known for huge elephant herds and ancient baobab trees gathered along the Tarangire River in the dry season.',
 -3.8333, 36.0, '/photos/tarangire-national-park.jpg',
 '["Elephant herds","Baobab tree walks","River game drives","Birdwatching","Night drives","Camping and lodges"]'),
('Nyerere National Park (Selous)', 'selous-nyerere-national-park', 'national_park', 'Morogoro',
 'One of Africa''s largest wilderness areas, explored by boat and on foot along the Rufiji River.',
 -7.9, 37.9, '/photos/selous-nyerere-national-park.jpg',
 '["Boat safari on the Rufiji","Walking safari with armed ranger","Fishing","Hippos and crocodiles","Fly camping","Scenic flights"]'),

-- ---- Historic & archaeological sites ----------------------------------
('Stone Town', 'stone-town-old-town', 'historic_site', 'Zanzibar',
 'The UNESCO-listed old quarter of Zanzibar City: carved doors, spice markets, the old slave market site and Swahili, Arab, Indian and European architecture layered together.',
 -6.1622, 39.1888, '/photos/stone-town-old-town.jpg',
 '["Guided walking tour","House of Wonders","Old slave market site","Forodhani night market","Spice and craft shops","Dhow sunset cruise"]'),
('Kilwa Kisiwani', 'kilwa-kisiwani', 'historic_site', 'Lindi',
 'UNESCO-listed ruins of a medieval Swahili trading city, including the Great Mosque of Kilwa and Husuni Kubwa palace.',
 -8.9622, 39.5186, '/photos/kilwa-kisiwani.jpg',
 '["Great Mosque of Kilwa","Husuni Kubwa palace ruins","Gereji ruins","Island walking tour","Coastal boat trip","Snorkelling"]'),
('Bagamoyo', 'bagamoyo', 'historic_site', 'Coast',
 'A historic Swahili port and the first capital of German East Africa, with the old Caravanserai, mission churches and a Kaole mosque nearby.',
 -6.4422, 38.9072, '/photos/bagamoyo.jpg',
 '["Caravanserai ruins","Old German boma","St Thomas church","Kaole mosque and ruins","Dhow and fishing trips","Swahili heritage walk"]'),
('Olduvai Gorge', 'olduvai-gorge', 'historic_site', 'Arusha',
 'The ravine where Louis and Mary Leakey found ancient hominin footprints and tools, cradle of early human history.',
 -2.9833, 35.35, '/photos/olduvai-gorge.jpg',
 '["Leakey excavation sites","Small museum and viewpoint","Guided geological walk","Ngorongoro day trip","Fossil heritage tour"]'),
('Laetoli', 'laetoli', 'historic_site', 'Arusha',
 'Site of 3.6-million-year-old hominin footprints preserved in volcanic ash, among the oldest evidence of upright walking.',
 -3.0333, 35.3833, '/photos/laetoli.jpg',
 '["Ancient footprints site","Guided heritage walk","Archaeological context tour","Ngorongoro highlands visit"]'),
('Isimila Stone Age Site', 'isimila', 'historic_site', 'Iringa',
 'One of the richest Stone Age sites in Africa, with thousands of hand axes and stone tools left by early humans beside a sandstone pillar landscape.',
 -7.9833, 35.8333, '/photos/isimila.jpg',
 '["Stone tool collections","Sandstone pillars","Site museum","Guided archaeological tour","Picnic area"]'),
('Kondoa Rock Art Sites', 'kondoa-rock-art', 'historic_site', 'Dodoma',
 'UNESCO-listed caves and rock shelters holding thousands of paintings made over several thousand years by hunter-gatherer and pastoral communities.',
 -4.9, 35.7833, '/photos/kondoa-rock-art.jpg',
 '["Rock art shelters","Guided cave walk","Local community tour","Photography","Cultural heritage"]'),
('Kaole Ruins', 'kaole-ruins', 'historic_site', 'Pwani',
 'Thirteenth-century mosque ruins and a Shirazi settlement near Mafia Island, overlooking the channel.',
 -6.75, 39.3, '/photos/kaole-ruins.jpg',
 '["13th century mosque ruins","Shirazi tombs","Coastal heritage walk","Boat trip to Mafia Island","Snorkelling"]'),
('Pangani', 'pangani', 'historic_site', 'Tanga',
 'A quiet coastal town at the Pangani River mouth with old German colonial buildings, a former slave route and coral beaches.',
 -5.3, 39.1, '/photos/pangani.jpg',
 '["Colonial-era buildings","River and estuary boat trip","Old slave route walk","Beach and snorkelling","Tanga day trips"]'),
('Ujiji', 'ujiji', 'historic_site', 'Kigoma',
 'The historic lakeside town on Lake Tanganyika where Henry Morton Stanley met David Livingstone in 1871.',
 -4.925, 32.945, '/photos/ujiji.jpg',
 '["Stanley-Livingstone monument","Lake Tanganyika shore","Old market and mosque","Cultural walk","Fishing village visit"]'),

-- ---- Beaches -----------------------------------------------------------
('Nungwi Beach', 'nungwi-beach', 'beach', 'Zanzibar',
 'A fishing village on Zanzibar''s northern tip with white sand, calm clear water and traditional dhow building.',
 -5.7267, 39.2967, '/photos/nungwi-beach.jpg',
 '["Swimming at any tide","Dhow building","Snorkelling","Sunset sail","Sea turtle centre","Beach restaurants"]'),
('Kendwa Rocks', 'kendwa-beach', 'beach', 'Zanzibar',
 'One of Zanzibar''s finest beaches: wide white sand, turquoise water and full-moon beach parties.',
 -5.745, 39.2867, '/photos/kendwa-beach.jpg',
 '["Full moon party","Snorkelling and diving","Sunset dhow cruise","Beach bars","Water sports"]'),
('Paje Beach', 'paje-beach', 'beach', 'Zanzibar',
 'A long stretch of powder sand on Zanzibar''s east coast, popular for kitesurfing at low tide.',
 -6.25, 39.5333, '/photos/paje-beach.jpg',
 '["Kitesurfing","Seaweed farm visit","Swimming at high tide","Beach cafes","Bike rides to Jambiani"]'),
('Jambiani Beach', 'jambiani-beach', 'beach', 'Zanzibar',
 'A laid-back fishing village on the south-east coast with reef-protected swimming and local life close by.',
 -6.3167, 39.55, '/photos/jambiani-beach.jpg',
 '["Reef swimming","Fishing village tour","Snorkelling","Sunset walks","Local cooking classes"]'),
('Kizimkazi Beach', 'kizimkazi-beach', 'beach', 'Zanzibar',
 'The southernmost village of Zanzibar, famous for dolphin trips and the historic Kizimkazi mosque.',
 -6.3333, 39.5167, '/photos/kizimkazi-beach.jpg',
 '["Wild dolphin trips","Snorkelling","Historic mosque visit","Dhow sailing","Swimming"]'),
('Matemwe Beach', 'matemwe-beach', 'beach', 'Zanzibar',
 'A quiet north-east beach facing Mnemba Atoll, with white sand and some of the best snorkelling on the island.',
 -5.7833, 39.35, '/photos/matemwe-beach.jpg',
 '["Mnemba Atoll snorkelling","Dhow trips","Swimming","Seaweed farm visit","Beach relaxation"]'),
('Bwejuu Beach', 'bwejuu-beach', 'beach', 'Zanzibar',
 'A calm south-coast beach with a protective reef, palm trees and a slow village rhythm.',
 -6.15, 39.55, '/photos/bwejuu-beach.jpg',
 '["Reef-protected swimming","Kite surfing","Village walk","Sunset dhow","Beach lodges"]'),
('Coco Beach (Oysterbay)', 'coco-beach', 'beach', 'Dar es Salaam',
 'Dar es Salaam''s popular public beach on the Msasani peninsula, busy with swimmers, food stalls and weekend crowds.',
 -6.775, 39.2833, '/photos/coco-beach.jpg',
 '["Swimming","Local food stalls","Boat trips to Bongoyo","Beach volleyball","Sunset viewing"]'),
('Kunduchi Beach', 'kunduchi-beach', 'beach', 'Dar es Salaam',
 'A long sandy beach north of the city with hotels, water sports and calm swimming water.',
 -6.7, 39.2917, '/photos/kunduchi-beach.jpg',
 '["Swimming","Water sports","Beach hotels and restaurants","Family days out","Boat rides"]'),
('Bongoyo Island', 'bongoyo-island', 'beach', 'Dar es Salaam',
 'A marine reserve island a short boat ride from Dar es Salaam, with a picnic beach, snorkelling and monkeys.',
 -6.7333, 39.25, '/photos/bongoyo-island.jpg',
 '["Snorkelling","Picnic beach","Nature trail","Monkeys and birds","Day boat trips"]'),
('Mbudya Island', 'mbudya-island', 'beach', 'Dar es Salaam',
 'An uninhabited island north of Dar es Salaam with white sand, clear water and seafood cooked on the shore.',
 -6.7167, 39.2667, '/photos/mbudya-island.jpg',
 '["Snorkelling","Seafood lunch on the beach","Swimming","Hiking the island trail","Boat transfers"]'),
('Zanzibar Beaches', 'zanzibar-beaches', 'beach', 'Zanzibar',
 'The Indian Ocean shoreline of Unguja and Pemba: white sand, coral reefs and dhow sailing from north to south.',
 -6.2, 39.5, '/photos/zanzibar-beaches.jpg',
 '["Snorkelling and diving","Dhow cruises","Sunset sailing","Beach hopping","Spa and wellness"]'),
('Dar es Salaam Beaches', 'dar-es-salaam-beaches', 'beach', 'Dar es Salaam',
 'The city coastline from Oysterbay to Kunduchi, plus the nearby islands of Bongoyo and Mbudya.',
 -6.8, 39.28, '/photos/dar-es-salaam-beaches.jpg',
 '["City beaches","Island day trips","Snorkelling","Seafood","Boat charters"]'),
('Mafia Island', 'mafia-island', 'beach', 'Pwani',
 'A relaxed island south of Zanzibar known for whale sharks (seasonal), Chole Bay marine park and unspoilt reefs.',
 -7.95, 39.75, '/photos/mafia-island.jpg',
 '["Whale shark season Oct-Mar","Chole Bay marine park","Diving and snorkelling","Chole ruins","Deep sea fishing"]'),

-- ---- Attractions -------------------------------------------------------
('Tanga', 'tanga', 'attraction', 'Tanga',
 'A historic port city with the Amboni caves, old colonial architecture, the Amboni Hills and quiet beaches nearby.',
 -5.07, 39.1, '/photos/tanga.jpg',
 '["Amboni caves","Colonial architecture","Coastal beaches","Regional museum","Fish market"]'),
('Zanzibar City Centre', 'zanzibar-city-centre', 'attraction', 'Zanzibar',
 'The living heart of Zanzibar City, from the Darajani market and Forodhani gardens to the ferry terminal and harbour.',
 -6.1622, 39.2, '/photos/zanzibar-city-centre.jpg',
 '["Darajani market","Forodhani gardens","Ferry terminal harbour","Local food","Shopping"]'),
('Amboni Caves', 'amboni-caves', 'attraction', 'Tanga',
 'East Africa''s largest cave system, a limestone maze of tunnels and chambers with stalactites and local legends.',
 -4.9, 39.1, '/photos/amboni-caves.jpg',
 '["Guided cave tour","Stalactites","Bat colonies","Local legends","Tanga day trip"]')
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name, place_type = EXCLUDED.place_type, region = EXCLUDED.region,
  description = EXCLUDED.description, latitude = EXCLUDED.latitude, longitude = EXCLUDED.longitude,
  cover_image = EXCLUDED.cover_image, offerings = EXCLUDED.offerings,
  is_published = TRUE, updated_at = now();

-- ---- Destinations: real cover images, drop test rows -------------------
-- Drop leftover test rows: a destination with tours would be deleted (CASCADE),
-- so tear them down first.
DELETE FROM payments WHERE booking_id IN (SELECT id FROM bookings WHERE departure_id IN (SELECT id FROM tour_departures WHERE tour_id IN (SELECT id FROM tours WHERE destination_id IN (SELECT id FROM destinations WHERE slug LIKE 'test-dest-%'))));
DELETE FROM bookings WHERE departure_id IN (SELECT id FROM tour_departures WHERE tour_id IN (SELECT id FROM tours WHERE destination_id IN (SELECT id FROM destinations WHERE slug LIKE 'test-dest-%')));
DELETE FROM tour_departures WHERE tour_id IN (SELECT id FROM tours WHERE destination_id IN (SELECT id FROM destinations WHERE slug LIKE 'test-dest-%'));
DELETE FROM tours WHERE destination_id IN (SELECT id FROM destinations WHERE slug LIKE 'test-dest-%');
DELETE FROM destinations WHERE slug LIKE 'test-dest-%';
DELETE FROM tour_departures WHERE tour_id IN (SELECT id FROM tours WHERE destination_id IN (SELECT id FROM destinations WHERE slug LIKE 'test-dest-%'));
DELETE FROM tours WHERE destination_id IN (SELECT id FROM destinations WHERE slug LIKE 'test-dest-%');
DELETE FROM destinations WHERE slug LIKE 'test-dest-%';
DELETE FROM tours WHERE destination_id IN (SELECT id FROM destinations WHERE slug LIKE 'test-dest-%');
DELETE FROM destinations WHERE slug LIKE 'test-dest-%';
DELETE FROM destinations WHERE slug LIKE 'test-dest-%';

UPDATE destinations SET cover_image = '/photos/serengeti-national-park.jpg' WHERE slug = 'serengeti-national-park';
UPDATE destinations SET cover_image = '/photos/ngorongoro-crater.jpg'     WHERE slug = 'ngorongoro-crater';
UPDATE destinations SET cover_image = '/photos/mount-kilimanjaro.jpg'     WHERE slug = 'mount-kilimanjaro';
UPDATE destinations SET cover_image = '/photos/tarangire-national-park.jpg' WHERE slug = 'tarangire-national-park';
UPDATE destinations SET cover_image = '/photos/selous-nyerere-national-park.jpg' WHERE slug = 'selous-nyerere-national-park';
-- The old row was named "Zanzibar (Stone Town)" (slug zanzibar-stone-town),
-- which did not match the place slug, so its card linked to a 404. Re-slug it
-- so the destination card resolves to the Stone Town place page.
UPDATE destinations SET name = 'Stone Town', slug = 'stone-town-old-town',
  cover_image = '/photos/stone-town-old-town.jpg', description =
  'The UNESCO-listed old quarter of Zanzibar City, with carved doors, spice markets and Swahili heritage.'
  WHERE slug = 'zanzibar-stone-town';

-- Extra featured destinations so the Destinations page covers museums,
-- historic sites and beaches. Each slug matches a place above so the card
-- links to a real page.
INSERT INTO destinations (name, slug, region, description, latitude, longitude, cover_image, is_published) VALUES
('Bagamoyo', 'bagamoyo', 'Coast',
 'Historic Swahili port and first capital of German East Africa, with ruins, missions and a calm beach.',
 -6.4422, 38.9072, '/photos/bagamoyo.jpg', TRUE),
('Kilwa Kisiwani', 'kilwa-kisiwani', 'Lindi',
 'UNESCO ruins of a medieval Swahili trading city on the southern coast.',
 -8.9622, 39.5186, '/photos/kilwa-kisiwani.jpg', TRUE),
('Olduvai Gorge', 'olduvai-gorge', 'Arusha',
 'The cradle of early humanity, where Leakey found ancient hominin fossils and tools.',
 -2.9833, 35.35, '/photos/olduvai-gorge.jpg', TRUE),
('National Museum of Tanzania', 'national-museum-of-tanzania', 'Dar es Salaam',
 'Tanzania''s national museum, home to early human fossils, royal boats and Kiswahili heritage.',
 -6.8167, 39.2917, '/photos/national-museum-of-tanzania.jpg', TRUE),
('Nungwi Beach', 'nungwi-beach', 'Zanzibar',
 'White sand, clear water and dhow building on Zanzibar''s northern tip.',
 -5.7267, 39.2967, '/photos/nungwi-beach.jpg', TRUE),
('Kendwa Rocks', 'kendwa-beach', 'Zanzibar',
 'One of the best beaches on Zanzibar, famous for full-moon parties and turquoise water.',
 -5.745, 39.2867, '/photos/kendwa-beach.jpg', TRUE),
('Paje Beach', 'paje-beach', 'Zanzibar',
 'A long powder-sand beach on the east coast, popular for kitesurfing.',
 -6.25, 39.5333, '/photos/paje-beach.jpg', TRUE),
('Coco Beach', 'coco-beach', 'Dar es Salaam',
 'Dar es Salaam''s favourite public beach on the Msasani peninsula.',
 -6.775, 39.2833, '/photos/coco-beach.jpg', TRUE),
('Amboni Caves', 'amboni-caves', 'Tanga',
 'East Africa''s largest cave system, a maze of limestone tunnels near Tanga.',
 -4.9, 39.1, '/photos/amboni-caves.jpg', TRUE)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name, region = EXCLUDED.region, description = EXCLUDED.description,
  latitude = EXCLUDED.latitude, longitude = EXCLUDED.longitude,
  cover_image = EXCLUDED.cover_image, is_published = TRUE;
