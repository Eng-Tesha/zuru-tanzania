const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../../config/db');
const AppError = require('../../utils/AppError');
const validate = require('../../middleware/validate');
const { optionalAuth } = require('../../middleware/auth');
const { paginationSchema, toOffset, pageMeta } = require('../../utils/pagination');

// Health facilities directory (hospitals, clinics, pharmacies). Read-only public.
// Reads health_facilities (migration 010).

const listSchema = z.object({
  ...paginationSchema,
  city: z.string().trim().max(120).optional(),
  type: z.enum(['hospital', 'clinic', 'emergency', 'pharmacy', 'lab', 'specialist']).optional(),
  emergency: z.enum(['true', 'false']).optional(),
  q: z.string().trim().max(120).optional(),
});

const fmt = (h) => ({
  id: h.id,
  name: h.name,
  slug: h.slug,
  type: h.type,
  city: h.city,
  region: h.region,
  address: h.address,
  phone: h.phone,
  coordinates: h.coordinates,
  specialities: h.specialities,
  services: h.services,
  languages: h.languages,
  rating: Number(h.rating),
  reviewCount: h.review_count,
  image: h.cover_image,
  isEmergency: h.is_emergency,
  hours: h.hours,
  insurance: h.insurance,
});

router.get('/', optionalAuth, validate({ query: listSchema }), async (req, res) => {
  const { city, type, emergency, q } = req.query;
  const params = [];
  const where = ['is_published = TRUE'];
  if (city) { params.push(`%${city}%`); where.push(`(city ILIKE $${params.length} OR region ILIKE $${params.length})`); }
  if (type) { params.push(type); where.push(`type = $${params.length}`); }
  if (emergency === 'true') where.push('is_emergency = TRUE');
  if (q) { params.push(`%${q}%`); where.push(`(name ILIKE $${params.length} OR address ILIKE $${params.length} OR specialities::text ILIKE $${params.length})`); }
  const whereSql = `WHERE ${where.join(' AND ')}`;

  const { limit, offset } = toOffset(req.query);
  const total = Number((await query(`SELECT COUNT(*) FROM health_facilities ${whereSql}`, params)).rows[0].count);
  const { rows } = await query(
    `SELECT * FROM health_facilities ${whereSql}
     ORDER BY is_emergency DESC, rating DESC, name ASC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );
  res.json({ data: rows.map(fmt), meta: pageMeta(req.query, total) });
});

router.get('/:id', optionalAuth, async (req, res) => {
  const isUuid = /^[0-9a-f-]{36}$/i.test(req.params.id);
  const { rows } = await query(
    `SELECT * FROM health_facilities WHERE ${isUuid ? 'id' : 'slug'} = $1 AND is_published`,
    [req.params.id]
  );
  const h = rows[0];
  if (!h) throw AppError.notFound('Facility not found');
  res.json({ data: fmt(h) });
});

module.exports = router;
