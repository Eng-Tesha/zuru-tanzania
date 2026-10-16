const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../../config/db');
const AppError = require('../../utils/AppError');
const validate = require('../../middleware/validate');
const { optionalAuth } = require('../../middleware/auth');
const { paginationSchema, toOffset, pageMeta } = require('../../utils/pagination');

// Accommodation directory (hotels, lodges, resorts, apartments, b&bs, camps).
// Reads hotels_accommodation (migration 010); operators manage inventory through
// the admin surface later — this module is public, read-only.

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
  features: h.features,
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

module.exports = router;
