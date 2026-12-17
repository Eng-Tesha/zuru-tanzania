const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../../config/db');
const AppError = require('../../utils/AppError');
const validate = require('../../middleware/validate');
const { requireAuth, requireRole, optionalAuth } = require('../../middleware/auth');
const { paginationSchema, toOffset, pageMeta } = require('../../utils/pagination');

const listSchema = z.object({
  ...paginationSchema,
  place_type: z.enum(['national_park', 'historic_site', 'beach', 'attraction', 'museum']).optional(),
  region: z.string().trim().max(80).optional(),
  q: z.string().trim().max(100).optional(),
});

const fmt = (p) => ({
  id: p.id,
  name: p.name,
  slug: p.slug,
  placeType: p.place_type,
  region: p.region,
  description: p.description,
  latitude: p.latitude === null ? null : Number(p.latitude),
  longitude: p.longitude === null ? null : Number(p.longitude),
  coverImage: p.cover_image,
  offerings: p.offerings,
  isPublished: p.is_published,
  publishedAt: p.published_at,
  createdAt: p.created_at,
});

// Listing: filterable by type + full-text search. Public read only; admin can
// seed extra rows via the seed entry point.
router.get('/', optionalAuth, validate({ query: listSchema }), async (req, res) => {
  const { place_type, region, q } = req.query;
  const isStaff = req.user && ['admin', 'operator'].includes(req.user.role);
  const where = [];
  const params = [];
  if (!isStaff) where.push('p.is_published = TRUE');
  if (place_type) { params.push(place_type); where.push(`p.place_type = $${params.length}`); }
  if (region) { params.push(region); where.push(`LOWER(p.region) = LOWER($${params.length})`); }
  if (q) { params.push(`%${q}%`); where.push(`(p.name ILIKE $${params.length} OR p.description ILIKE $${params.length})`); }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const { limit, offset } = toOffset(req.query);
  const total = Number((await query(
    `SELECT COUNT(*) FROM places p ${whereSql}`, params
  )).rows[0].count);

  const { rows } = await query(
    `SELECT p.*, to_char(p.created_at, 'YYYY-MM-DD') AS published_at
     FROM places p ${whereSql} ORDER BY p.name ASC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );
  res.json({ data: rows.map(fmt), meta: pageMeta(req.query, total) });
});

router.get('/regions', async (_req, res) => {
  const { rows } = await query(
    `SELECT region, place_type, COUNT(*)::int AS count
     FROM places WHERE is_published GROUP BY region, place_type ORDER BY region, place_type`
  );
  res.json({ data: rows });
});

// Detail: includes the offerings + published flag for the detail page.
router.get('/:idOrSlug', optionalAuth, async (req, res) => {
  const { idOrSlug } = req.params;
  const isUuid = /^[0-9a-f-]{36}$/i.test(idOrSlug);
  const { rows } = await query(
    `SELECT p.*, to_char(p.created_at, 'YYYY-MM-DD') AS published_at
     FROM places p WHERE ${isUuid ? 'p.id' : 'p.slug'} = $1`, [idOrSlug]
  );
  const p = rows[0];
  const isStaff = req.user && ['admin', 'operator'].includes(req.user.role);
  if (!p || (!p.is_published && !isStaff)) throw AppError.notFound('Place not found');
  res.json({ data: { ...fmt(p) } });
});

// Public gallery of images attached to a place.
router.get('/:idOrSlug/images', optionalAuth, async (req, res) => {
  const { idOrSlug } = req.params;
  const isUuid = /^[0-9a-f-]{36}$/i.test(idOrSlug);
  const { rows: placeRows } = await query(
    `SELECT id, is_published FROM places WHERE ${isUuid ? 'id' : 'slug'} = $1`, [idOrSlug]
  );
  const place = placeRows[0];
  const isStaff = req.user && ['admin', 'operator'].includes(req.user.role);
  if (!place || (!place.is_published && !isStaff)) throw AppError.notFound('Place not found');
  const { rows } = await query(
    `SELECT id, url FROM images WHERE owner_type = 'place' AND owner_id = $1 ORDER BY created_at`,
    [place.id]
  );
  res.json({ data: rows });
});

// Admin-only: idempotent seed of the demo place directory. Re-executes the
// migration SQL so this endpoint stays in sync with 009_places.sql and never
// duplicates the seed rows.
router.post('/seed', requireAuth, requireRole('admin'), async (_req, res) => {
  const { pool } = require('../../config/db');
  const { readFileSync } = require('fs');
  const path = require('path');

  const sql = readFileSync(path.join(__dirname, '../../db/migrations/009_places.sql'), 'utf8');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  // Rebuild the search vector so `q` works after seeding.
  await query(
    `UPDATE places SET search_vector = setweight(to_tsvector('english', COALESCE(name, '')), 'A') ||
                              setweight(to_tsvector('english', COALESCE(description, '')), 'B')`
  );

  const { rows } = await query('SELECT COUNT(*)::int AS count FROM places');
  res.status(201).json({ data: { ok: true, count: Number(rows[0].count) } });
});

module.exports = router;
