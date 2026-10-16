const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../../config/db');
const AppError = require('../../utils/AppError');
const validate = require('../../middleware/validate');
const { optionalAuth } = require('../../middleware/auth');
const { paginationSchema, toOffset, pageMeta } = require('../../utils/pagination');

// Restaurant directory (read-only, public). Reads restaurants (migration 010).

const listSchema = z.object({
  ...paginationSchema,
  city: z.string().trim().max(120).optional(),
  cuisine: z.string().trim().max(80).optional(),
  dietary: z.string().trim().max(40).optional(),
  minLevel: z.coerce.number().int().min(1).max(5).optional(),
  maxLevel: z.coerce.number().int().min(1).max(5).optional(),
  q: z.string().trim().max(120).optional(),
});

const fmt = (r) => ({
  id: r.id,
  name: r.name,
  slug: r.slug,
  city: r.city,
  region: r.region,
  address: r.address,
  description: r.description,
  cuisine: r.cuisine,
  dietary: r.dietary,
  phone: r.phone,
  priceLevel: r.price_level,
  minPriceTzs: Number(r.min_price),
  maxPriceTzs: Number(r.max_price),
  rating: Number(r.ratings?.avg ?? 0),
  reviewCount: r.review_count,
  image: r.cover_image,
  features: r.features,
  isOpenNow: r.is_open_now,
  hours: r.hours,
});

router.get('/', optionalAuth, validate({ query: listSchema }), async (req, res) => {
  const { city, cuisine, dietary, minLevel, maxLevel, q } = req.query;
  const params = [];
  const where = ['is_published = TRUE'];
  if (city) { params.push(`%${city}%`); where.push(`(city ILIKE $${params.length} OR region ILIKE $${params.length})`); }
  if (cuisine) { params.push(`%${cuisine}%`); where.push(`cuisine ILIKE $${params.length}`); }
  if (dietary) { params.push(`%${dietary}%`); where.push(`$${params.length} = ANY(dietary)`); }
  if (minLevel !== undefined) { params.push(minLevel); where.push(`price_level >= $${params.length}`); }
  if (maxLevel !== undefined) { params.push(maxLevel); where.push(`price_level <= $${params.length}`); }
  if (q) { params.push(`%${q}%`); where.push(`(name ILIKE $${params.length} OR description ILIKE $${params.length} OR features::text ILIKE $${params.length})`); }
  const whereSql = `WHERE ${where.join(' AND ')}`;

  const { limit, offset } = toOffset(req.query);
  const total = Number((await query(`SELECT COUNT(*) FROM restaurants ${whereSql}`, params)).rows[0].count);
  const { rows } = await query(
    `SELECT * FROM restaurants ${whereSql}
     ORDER BY (ratings->>'avg')::numeric DESC NULLS LAST, name ASC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );
  res.json({ data: rows.map(fmt), meta: pageMeta(req.query, total) });
});

router.get('/:id', optionalAuth, async (req, res) => {
  const isUuid = /^[0-9a-f-]{36}$/i.test(req.params.id);
  const { rows } = await query(
    `SELECT * FROM restaurants WHERE ${isUuid ? 'id' : 'slug'} = $1 AND is_published`,
    [req.params.id]
  );
  const r = rows[0];
  if (!r) throw AppError.notFound('Restaurant not found');
  res.json({ data: fmt(r) });
});

module.exports = router;
