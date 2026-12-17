// Seeds demo data. Safe to re-run: skips records whose slug/email already exist.
// Demo passwords are for local development only.
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const migrate = require('./migrate');
const { makeSlug } = require('../utils/slug');

const USERS = [
  { name: 'Zuru Admin', email: 'admin@zuru.co.tz', role: 'admin', password: 'Admin12345!' },
  { name: 'Safari Operator', email: 'operator@zuru.co.tz', role: 'operator', password: 'Operator12345!' },
  { name: 'Demo Traveller', email: 'traveller@zuru.co.tz', role: 'user', password: 'Traveller12345!' },
];

const DESTINATIONS = [
  { name: 'Serengeti National Park', slug: 'serengeti-national-park', region: 'Mara',
    description: 'Endless plains famous for the Great Migration of wildebeest and zebra, with large lion and cheetah populations.',
    lat: -2.3333, lng: 34.8333, cover: '/photos/serengeti-national-park.jpg' },
  { name: 'Ngorongoro Crater', slug: 'ngorongoro-crater', region: 'Arusha',
    description: 'The world’s largest intact volcanic caldera, a natural amphitheatre of wildlife, flamingos and Maasai culture.',
    lat: -3.1617, lng: 35.5876, cover: '/photos/ngorongoro-crater.jpg' },
  { name: 'Mount Kilimanjaro', slug: 'mount-kilimanjaro', region: 'Kilimanjaro',
    description: 'Africa’s highest peak at 5,895 m. A seven-day climb through five climate zones to the Uhuru summit.',
    lat: -3.0674, lng: 37.3556, cover: '/photos/mount-kilimanjaro.jpg' },
  { name: 'Zanzibar (Stone Town)', slug: 'stone-town-old-town', region: 'Zanzibar',
    description: 'UNESCO-listed old quarter of Zanzibar City: carved doors, spice markets and Swahili, Arab, Indian and European architecture.',
    lat: -6.1622, lng: 39.1888, cover: '/photos/stone-town-old-town.jpg' },
  { name: 'Tarangire National Park', slug: 'tarangire-national-park', region: 'Manyara',
    description: 'Known for huge elephant herds and ancient baobab trees resting along the Tarangire River in the dry season.',
    lat: -3.8333, lng: 36.0, cover: '/photos/tarangire-national-park.jpg' },
  { name: 'Selous / Nyerere National Park', slug: 'selous-nyerere-national-park', region: 'Morogoro',
    description: 'One of Africa’s largest wilderness areas, explored by boat and on foot along the Rufiji River.',
    lat: -7.9, lng: 37.9, cover: '/photos/selous-nyerere-national-park.jpg' },
  { name: 'Bagamoyo', slug: 'bagamoyo', region: 'Coast',
    description: 'Historic Swahili port and the first capital of German East Africa, with the Caravanserai and Kaole ruins.',
    lat: -6.4422, lng: 38.9072, cover: '/photos/bagamoyo.jpg' },
  { name: 'Kilwa Kisiwani', slug: 'kilwa-kisiwani', region: 'Lindi',
    description: 'UNESCO-listed ruins of a medieval Swahili trading city on the southern coast.',
    lat: -8.9622, lng: 39.5186, cover: '/photos/kilwa-kisiwani.jpg' },
  { name: 'Olduvai Gorge', slug: 'olduvai-gorge', region: 'Arusha',
    description: 'The ravine where Leakey found ancient hominin footprints and stone tools, cradle of early human history.',
    lat: -2.9833, lng: 35.35, cover: '/photos/olduvai-gorge.jpg' },
  { name: 'Village Museum', slug: 'village-museum', region: 'Dar es Salaam',
    description: 'An open-air museum in Mikocheni showing traditional houses from across Tanzania, with dance and craft demonstrations.',
    lat: -6.775, lng: 39.2333, cover: '/photos/village-museum.jpg' },
  { name: 'Coco Beach', slug: 'coco-beach', region: 'Dar es Salaam',
    description: 'Dar es Salaam’s favourite public beach on the Msasani peninsula, busy with swimmers and weekend families.',
    lat: -6.775, lng: 39.2833, cover: '/photos/coco-beach.jpg' },
  { name: 'Nungwi Beach', slug: 'nungwi-beach', region: 'Zanzibar',
    description: 'A fishing village on Zanzibar’s northern tip with white sand, calm clear water and traditional dhow building.',
    lat: -5.7267, lng: 39.2967, cover: '/photos/nungwi-beach.jpg' },
  { name: 'Kendwa Rocks', slug: 'kendwa-beach', region: 'Zanzibar',
    description: 'One of Zanzibar’s finest beaches with wide white sand and turquoise water.',
    lat: -5.745, lng: 39.2867, cover: '/photos/kendwa-beach.jpg' },
  { name: 'Paje Beach', slug: 'paje-beach', region: 'Zanzibar',
    description: 'A long stretch of powder sand on the east coast, popular for kitesurfing at low tide.',
    lat: -6.25, lng: 39.5333, cover: '/photos/paje-beach.jpg' },
];

const TOURS = [
  { dest: 'Serengeti National Park', title: '4-Day Serengeti Migration Safari', category: 'safari', difficulty: 'easy',
    days: 4, price: 2400000, cap: 8, cover: '/photos/serengeti-national-park.jpg',
    description: 'Track the Great Migration across the Serengeti plains with game drives, full-board meals and a 4x4 safari vehicle.',
    inclusions: ['Park fees', 'Game drives', 'Full board', '4x4 safari vehicle'] },
  { dest: 'Ngorongoro Crater', title: 'Ngorongoro Crater Day Trip', category: 'wildlife', difficulty: 'easy',
    days: 1, price: 450000, cap: 12, cover: '/photos/ngorongoro-crater.jpg',
    description: 'Descend into the Ngorongoro Crater for a full day of wildlife viewing, including black rhino, lion and flamingos.',
    inclusions: ['Crater fees', 'Lunch box', 'Guide'] },
  { dest: 'Mount Kilimanjaro', title: '7-Day Machame Route Climb', category: 'hiking', difficulty: 'challenging',
    days: 7, price: 3800000, cap: 10, cover: '/photos/mount-kilimanjaro.jpg',
    description: 'Climb Africa’s highest peak via the scenic Machame Route with certified guides, porters and mountain camps.',
    inclusions: ['Park fees', 'Porters & guides', 'Camping gear', 'Meals'] },
  { dest: 'Zanzibar (Stone Town)', title: 'Stone Town & Spice Farm Tour', category: 'culture', difficulty: 'easy',
    days: 1, price: 150000, cap: 15, cover: '/photos/stone-town-old-town.jpg',
    description: 'Explore Stone Town’s historic alleys and markets, then visit a spice farm for a Swahili lunch.',
    inclusions: ['Guide', 'Spice farm entry', 'Swahili lunch'] },
  { dest: 'Tarangire National Park', title: '2-Day Tarangire Elephant Safari', category: 'safari', difficulty: 'easy',
    days: 2, price: 980000, cap: 8, cover: '/photos/tarangire-national-park.jpg',
    description: 'Two days of game drives among Tarangire’s giant baobabs and large elephant herds, with an overnight lodge stay.',
    inclusions: ['Park fees', 'Game drives', 'Lodge stay'] },
  { dest: 'Selous / Nyerere National Park', title: '3-Day Nyerere Boat & Walking Safari', category: 'wildlife', difficulty: 'moderate',
    days: 3, price: 1650000, cap: 8, cover: '/photos/selous-nyerere-national-park.jpg',
    description: 'Discover Nyerere National Park by boat on the Rufiji River and on foot with an armed ranger.',
    inclusions: ['Park fees', 'Boat safari', 'Armed ranger', 'Full board'] },
];

// Future departure dates so the seeded catalogue is bookable. Dates are stored
// as DATE strings (UTC) and are unique per tour, so re-runs stay idempotent.
const DEPARTURE_OFFSETS = [14, 30, 45];

function addDays(days) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

async function seed() {
  await migrate();

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    let newUsers = 0;
    const userIdByEmail = new Map();
    for (const u of USERS) {
      const existing = await client.query('SELECT id FROM users WHERE email = $1', [u.email]);
      if (existing.rows.length) {
        userIdByEmail.set(u.email, existing.rows[0].id);
        continue;
      }
      const hash = await bcrypt.hash(u.password, 10);
      const { rows } = await client.query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [u.name, u.email, hash, u.role],
      );
      userIdByEmail.set(u.email, rows[0].id);
      newUsers += 1;
    }
    const operatorId = userIdByEmail.get('operator@zuru.co.tz') || null;

    let newDestinations = 0;
    for (const d of DESTINATIONS) {
      const { rowCount } = await client.query(
        `INSERT INTO destinations (name, slug, region, description, latitude, longitude, cover_image)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (slug) DO NOTHING`,
        [d.name, d.slug, d.region, d.description, d.lat, d.lng, d.cover || null],
      );
      newDestinations += rowCount;
    }

    const destRows = (await client.query('SELECT id, name FROM destinations')).rows;
    const destByName = new Map(destRows.map((r) => [r.name, r.id]));

    let newTours = 0;
    let newDepartures = 0;
    for (const t of TOURS) {
      const destinationId = destByName.get(t.dest);
      if (!destinationId) throw new Error(`seed: destination not found for tour "${t.title}": ${t.dest}`);
      const slug = makeSlug(t.title);

      let tourId;
      const existing = await client.query('SELECT id FROM tours WHERE slug = $1', [slug]);
      if (existing.rows.length) {
        tourId = existing.rows[0].id;
      } else {
        const { rows } = await client.query(
          `INSERT INTO tours
             (destination_id, operator_id, title, slug, description, category, difficulty,
              duration_days, price_tzs, max_capacity, inclusions, cover_image)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
           RETURNING id`,
          [destinationId, operatorId, t.title, slug, t.description, t.category, t.difficulty,
            t.days, t.price, t.cap, JSON.stringify(t.inclusions), t.cover || null],
        );
        tourId = rows[0].id;
        newTours += 1;
      }

      for (const offset of DEPARTURE_OFFSETS) {
        const { rowCount } = await client.query(
          `INSERT INTO tour_departures (tour_id, start_date, capacity)
           VALUES ($1, $2, $3)
           ON CONFLICT (tour_id, start_date) DO NOTHING`,
          [tourId, addDays(offset), t.cap],
        );
        newDepartures += rowCount;
      }
    }

    await client.query('COMMIT');
    console.log(`seed inserted: ${newUsers} users, ${newDestinations} destinations, ${newTours} tours, ${newDepartures} departures`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  seed()
    .then(() => pool.end())
    .catch((err) => {
      console.error('seed failed:', err.message || err);
      pool.end().finally(() => process.exit(1));
    });
}

module.exports = seed;
