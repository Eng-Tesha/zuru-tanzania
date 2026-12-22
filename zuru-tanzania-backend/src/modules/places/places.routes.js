const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../../config/db');
const AppError = require('../../utils/AppError');
const validate = require('../../middleware/validate');
const { requireAuth, requireRole, optionalAuth } = require('../../middleware/auth');
const { paginationSchema, toOffset, pageMeta } = require('../../utils/pagination');
const { uniqueSlug } = require('../../utils/slug');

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

// Listing: filterable by type + full-text search. Public read only; staff see drafts.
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

  const { rows } = await query('SELECT COUNT(*)::int AS count FROM places');
  res.status(201).json({ data: { ok: true, count: Number(rows[0].count) } });
});

// ===================== Admin CRUD: Create, Edit, Delete ===================

const adminPlaceSchema = z.object({
  name: z.string().trim().min(2).max(120),
  place_type: z.enum(['national_park', 'historic_site', 'beach', 'attraction', 'museum']),
  region: z.string().trim().min(2).max(80),
  description: z.string().trim().max(4000).optional(),
});
const adminPlacePatchSchema = adminPlaceSchema.partial();

const placeFields = [
  ['name', 'name'], ['place_type', 'place_type'], ['region', 'region'], ['description', 'description'],
];

router.post('/', requireAuth, requireRole('admin'), validate({ body: adminPlaceSchema }), async (req, res) => {
  const { name, place_type, region, description } = req.body;
  const slug = await uniqueSlug(name, async (s) => (await query('SELECT 1 FROM places WHERE slug = $1', [s])).rowCount > 0);
  const { rows } = await query(
    `INSERT INTO places (name, slug, place_type, region, description, is_published, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, TRUE, NOW(), NOW())
     RETURNING *`,
    [name, slug, place_type, region, description ?? '']
  );
  res.status(201).json({ data: { ...fmt(rows[0]), ok: true } });
});

router.patch('/:idOrSlug', requireAuth, requireRole('admin'), validate({ body: adminPlacePatchSchema }), async (req, res) => {
  const { idOrSlug } = req.params;
  const isUuid = /^[0-9a-f-]{36}$/i.test(idOrSlug);
  const updateFields = [];
  const params = [];
  for (const [key, column] of placeFields) {
    if (req.body[key] !== undefined) {
      params.push(req.body[key]);
      updateFields.push(`${column} = $${params.length}`);
    }
  }
  if (!updateFields.length) throw AppError.badRequest('No fields to update');
  params.push(idOrSlug);
  const { rows } = await query(
    `UPDATE places SET ${updateFields.join(', ')}, updated_at = NOW() WHERE ${isUuid ? 'id' : 'slug'} = $${params.length} RETURNING *`,
    params
  );
  if (rows.length === 0) throw AppError.notFound('Place not found');
  res.json({ data: { ...fmt(rows[0]), ok: true } });
});

router.delete('/:idOrSlug', requireAuth, requireRole('admin'), async (req, res) => {
  const { idOrSlug } = req.params;
  const isUuid = /^[0-9a-f-]{36}$/i.test(idOrSlug);
  const { rowCount } = await query(`DELETE FROM places WHERE ${isUuid ? 'id' : 'slug'} = $1`, [idOrSlug]);
  if (rowCount === 0) throw AppError.notFound('Place not found');
  res.json({ data: { ok: true } });
});

module.exports = router;
