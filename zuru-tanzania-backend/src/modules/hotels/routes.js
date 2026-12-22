const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../../config/db');
const AppError = require('../../utils/AppError');
const validate = require('../../middleware/validate');
const { requireAuth, requireRole, optionalAuth } = require('../../middleware/auth');
const { paginationSchema, toOffset, pageMeta } = require('../../utils/pagination');
const { uniqueSlug } = require('../../utils/slug');

// Accommodation directory (hotels, lodges, resorts, apartments, b&bs, camps).
// Reads hotels_accommodation (migration 010).

const listSchema = z.object({
  ...paginationSchema,
  city: z.string().trim().max(120).optional(),
  placeSlug: z.string().trim().max(120).optional(),
  category: z.enum(['hotel', 'lodge', 'resort', 'apartment', 'villa', 'guesthouse', 'bnb', 'hostel', 'campsite', 'homestay']).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  stars: z.coerce.number().int().min(1).max(5).optional(),
  q: z.string().trim().max(120).optional(),
});

const fmt = (h) => ({
  id: h.id,
  name: h.name,
  slug: h.slug,
  category: h.category,
  placeSlug: h.place_slug,
  city: h.city,
  region: h.region,
  address: h.address,
  description: h.description,
  stars: h.stars,
  guestRating: Number(h.guest_rating),
  reviewCount: h.review_count,
  pricePerNightTzs: Number(h.price_per_night_tzs),
  currency: h.currency,
  image: h.cover_image,
  features: h.amenities,
  amenities: h.amenities,
  maxGuests: h.max_guests,
  checkIn: h.check_in_time,
  checkOut: h.check_out_time,
  available: h.available,
});

router.get('/', optionalAuth, validate({ query: listSchema }), async (req, res) => {
  const { city, placeSlug, category, minPrice, maxPrice, stars, q } = req.query;
  const params = [];
  const where = ['is_published = TRUE'];
  if (city) { params.push(`%${city}%`); where.push(`(city ILIKE $${params.length} OR region ILIKE $${params.length})`); }
  if (placeSlug) { params.push(placeSlug); where.push(`place_slug = $${params.length}`); }
  if (category) { params.push(category); where.push(`category = $${params.length}`); }
  if (minPrice !== undefined) { params.push(minPrice); where.push(`price_per_night_tzs >= $${params.length}`); }
  if (maxPrice !== undefined) { params.push(maxPrice); where.push(`price_per_night_tzs <= $${params.length}`); }
  if (stars) { params.push(stars); where.push(`stars = $${params.length}`); }
  if (q) { params.push(`%${q}%`); where.push(`(name ILIKE $${params.length} OR description ILIKE $${params.length})`); }
  const whereSql = `WHERE ${where.join(' AND ')}`;

  const { limit, offset } = toOffset(req.query);
  const total = Number((await query(`SELECT COUNT(*) FROM hotels_accommodation ${whereSql}`, params)).rows[0].count);
  const { rows } = await query(
    `SELECT * FROM hotels_accommodation ${whereSql}
     ORDER BY guest_rating DESC, price_per_night_tzs ASC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );
  res.json({ data: rows.map(fmt), meta: pageMeta(req.query, total) });
});

router.get('/:id', optionalAuth, async (req, res) => {
  const isUuid = /^[0-9a-f-]{36}$/i.test(req.params.id);
  const { rows } = await query(
    `SELECT * FROM hotels_accommodation WHERE ${isUuid ? 'id' : 'slug'} = $1 AND is_published`,
    [req.params.id]
  );
  const h = rows[0];
  if (!h) throw AppError.notFound('Stay not found');
  res.json({ data: fmt(h) });
});

// ===================== Admin CRUD: Create, Edit, Delete ===================

const adminHotelSchema = z.object({
  name: z.string().trim().min(2).max(120),
  category: z.enum(['hotel', 'lodge', 'resort', 'apartment', 'villa', 'guesthouse', 'bnb', 'hostel', 'campsite', 'homestay']),
  placeSlug: z.string().trim().max(120).optional(),
  city: z.string().trim().min(2).max(120),
  region: z.string().trim().max(80).optional(),
  address: z.string().trim().max(200).optional(),
  description: z.string().trim().max(2000).optional(),
  stars: z.coerce.number().int().min(1).max(5),
  pricePerNightTzs: z.coerce.number().min(0),
  maxGuests: z.coerce.number().int().min(1).optional(),
  checkIn: z.string().trim().max(10).optional(),
  checkOut: z.string().trim().max(10).optional(),
  available: z.boolean().optional(),
});
const adminHotelPatchSchema = adminHotelSchema.partial();

const hotelFields = [
  ['name', 'name'], ['category', 'category'], ['placeSlug', 'place_slug'],
  ['city', 'city'], ['region', 'region'], ['address', 'address'],
  ['description', 'description'], ['stars', 'stars'],
  ['pricePerNightTzs', 'price_per_night_tzs'], ['maxGuests', 'max_guests'],
  ['checkIn', 'check_in_time'], ['checkOut', 'check_out_time'], ['available', 'available'],
];

router.post('/', requireAuth, requireRole('admin'), validate({ body: adminHotelSchema }), async (req, res) => {
  const { name, category, placeSlug, city, region, address, description, stars, pricePerNightTzs, maxGuests, checkIn, checkOut, available } = req.body;
  const slug = await uniqueSlug(name, async (s) => (await query('SELECT 1 FROM hotels_accommodation WHERE slug = $1', [s])).rowCount > 0);
  const { rows } = await query(
    `INSERT INTO hotels_accommodation (name, slug, category, place_slug, city, region, address, description, stars, price_per_night_tzs, max_guests, check_in_time, check_out_time, available, is_published, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7, ''), COALESCE($8, ''), $9, $10, COALESCE($11, 4), COALESCE($12, '15:00'), COALESCE($13, '11:00'), COALESCE($14, TRUE), TRUE, NOW(), NOW())
     RETURNING *`,
    [name, slug, category, placeSlug, city, region, address, description, stars, pricePerNightTzs, maxGuests, checkIn, checkOut, available]
  );
  res.status(201).json({ data: { ...fmt(rows[0]), ok: true } });
});

router.patch('/:id', requireAuth, requireRole('admin'), validate({ body: adminHotelPatchSchema }), async (req, res) => {
  const { id } = req.params;
  const isUuid = /^[0-9a-f-]{36}$/i.test(id);
  const updateFields = [];
  const params = [];
  for (const [key, column] of hotelFields) {
    if (req.body[key] !== undefined) {
      params.push(req.body[key]);
      updateFields.push(`${column} = $${params.length}`);
    }
  }
  if (!updateFields.length) throw AppError.badRequest('No fields to update');
  params.push(id);
  const { rows } = await query(
    `UPDATE hotels_accommodation SET ${updateFields.join(', ')}, updated_at = NOW() WHERE ${isUuid ? 'id' : 'slug'} = $${params.length} RETURNING *`,
    params
  );
  if (rows.length === 0) throw AppError.notFound('Stay not found');
  res.json({ data: { ...fmt(rows[0]), ok: true } });
});

router.delete('/:id', requireAuth, requireRole('admin'), async (req, res) => {
  const { id } = req.params;
  const isUuid = /^[0-9a-f-]{36}$/i.test(id);
  const { rowCount } = await query(`DELETE FROM hotels_accommodation WHERE ${isUuid ? 'id' : 'slug'} = $1`, [id]);
  if (rowCount === 0) throw AppError.notFound('Stay not found');
  res.json({ data: { ok: true } });
});

module.exports = router;
