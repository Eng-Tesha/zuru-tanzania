const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../../config/db');
const AppError = require('../../utils/AppError');
const validate = require('../../middleware/validate');
const { requireAuth, requireRole, optionalAuth } = require('../../middleware/auth');
const { paginationSchema, toOffset, pageMeta } = require('../../utils/pagination');
const { uniqueSlug } = require('../../utils/slug');

const createSchema = z.object({
  name: z.string().trim().min(2).max(120),
  region: z.string().trim().min(2).max(80),
  description: z.string().trim().max(5000).default(''),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  coverImage: z.string().url().optional(),
  isPublished: z.boolean().default(true),
});
const updateSchema = createSchema.partial().refine((v) => Object.keys(v).length > 0, 'Nothing to update');

const listSchema = z.object({
  ...paginationSchema,
  region: z.string().trim().optional(),
  q: z.string().trim().max(100).optional(),
});

const fmt = (d) => ({
  id: d.id, name: d.name, slug: d.slug, region: d.region, description: d.description,
  latitude: d.latitude === null ? null : Number(d.latitude),
  longitude: d.longitude === null ? null : Number(d.longitude),
  coverImage: d.cover_image, isPublished: d.is_published, createdAt: d.created_at,
  ...(d.tour_count !== undefined ? { tourCount: Number(d.tour_count) } : {}),
});

router.get('/', optionalAuth, validate({ query: listSchema }), async (req, res) => {
  const { region, q } = req.query;
  const isStaff = req.user && ['admin', 'operator'].includes(req.user.role);
  const where = [];
  const params = [];
  if (!isStaff) where.push('d.is_published = TRUE');
  if (region) { params.push(region); where.push(`LOWER(d.region) = LOWER($${params.length})`); }
  if (q) { params.push(`%${q}%`); where.push(`(d.name ILIKE $${params.length} OR d.description ILIKE $${params.length})`); }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const { limit, offset } = toOffset(req.query);
  const total = Number((await query(`SELECT COUNT(*) FROM destinations d ${whereSql}`, params)).rows[0].count);
  const { rows } = await query(
    `SELECT d.*, (SELECT COUNT(*) FROM tours t WHERE t.destination_id = d.id AND t.is_published) AS tour_count
     FROM destinations d ${whereSql} ORDER BY d.name ASC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );
  res.json({ data: rows.map(fmt), meta: pageMeta(req.query, total) });
});

router.get('/regions', async (_req, res) => {
  const { rows } = await query(
    `SELECT region, COUNT(*)::int AS count FROM destinations WHERE is_published GROUP BY region ORDER BY region`
  );
  res.json({ data: rows });
});

router.get('/:idOrSlug', optionalAuth, async (req, res) => {
  const { idOrSlug } = req.params;
  const isUuid = /^[0-9a-f-]{36}$/i.test(idOrSlug);
  const { rows } = await query(
    `SELECT d.*, (SELECT COUNT(*) FROM tours t WHERE t.destination_id = d.id AND t.is_published) AS tour_count
     FROM destinations d WHERE ${isUuid ? 'd.id' : 'd.slug'} = $1`,
    [idOrSlug]
  );
  const d = rows[0];
  const isStaff = req.user && ['admin', 'operator'].includes(req.user.role);
  if (!d || (!d.is_published && !isStaff)) throw AppError.notFound('Destination not found');
  const images = (await query(
    `SELECT id, url FROM images WHERE owner_type = 'destination' AND owner_id = $1 ORDER BY created_at`, [d.id]
  )).rows;
  res.json({ data: { ...fmt(d), images } });
});

router.post('/', requireAuth, requireRole('admin'), validate({ body: createSchema }), async (req, res) => {
  const b = req.body;
  const slug = await uniqueSlug(b.name, async (s) =>
    (await query('SELECT 1 FROM destinations WHERE slug = $1', [s])).rowCount > 0);
  const { rows } = await query(
    `INSERT INTO destinations (name, slug, region, description, latitude, longitude, cover_image, is_published)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [b.name, slug, b.region, b.description, b.latitude ?? null, b.longitude ?? null, b.coverImage ?? null, b.isPublished]
  );
  res.status(201).json({ data: fmt(rows[0]) });
});

router.patch('/:id', requireAuth, requireRole('admin'), validate({ body: updateSchema }), async (req, res) => {
  const b = req.body;
  const { rows } = await query(
    `UPDATE destinations SET
       name = COALESCE($2, name), region = COALESCE($3, region), description = COALESCE($4, description),
       latitude = COALESCE($5, latitude), longitude = COALESCE($6, longitude),
       cover_image = COALESCE($7, cover_image), is_published = COALESCE($8, is_published), updated_at = now()
     WHERE id = $1 RETURNING *`,
    [req.params.id, b.name ?? null, b.region ?? null, b.description ?? null, b.latitude ?? null,
      b.longitude ?? null, b.coverImage ?? null, b.isPublished ?? null]
  );
  if (!rows[0]) throw AppError.notFound('Destination not found');
  res.json({ data: fmt(rows[0]) });
});

router.delete('/:id', requireAuth, requireRole('admin'), async (req, res) => {
  const r = await query('DELETE FROM destinations WHERE id = $1', [req.params.id]);
  if (!r.rowCount) throw AppError.notFound('Destination not found');
  res.status(204).end();
});

module.exports = router;
