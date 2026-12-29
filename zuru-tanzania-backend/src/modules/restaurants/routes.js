const router = require('express').Router();
const { z } = require('zod');
const crypto = require('crypto');
const { query } = require('../../config/db');
const AppError = require('../../utils/AppError');
const validate = require('../../middleware/validate');
const { requireAuth, requireRole, optionalAuth } = require('../../middleware/auth');
const { paginationSchema, toOffset, pageMeta } = require('../../utils/pagination');
const { uniqueSlug } = require('../../utils/slug');

// Restaurant directory. Reads restaurants (migration 010).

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
  if (dietary) { params.push(`%${dietary}%`); where.push(`EXISTS (SELECT 1 FROM unnest(dietary) AS d WHERE d ILIKE $${params.length})`); }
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

const reservationSchema = z.object({
  reservationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reservationTime: z.string().regex(/^\d{2}:\d{2}$/),
  guests: z.number().int().min(1).max(30),
  specialRequests: z.string().trim().max(1000).optional(),
});

router.get('/reservations/mine', requireAuth, async (req, res) => {
  const { rows } = await query(`
    SELECT r.*, rest.name AS restaurant_name, rest.slug AS restaurant_slug
    FROM restaurant_reservations r
    JOIN restaurants rest ON rest.id = r.restaurant_id
    WHERE r.user_id = $1
    ORDER BY r.reservation_date DESC, r.reservation_time DESC
  `, [req.user.id]);
  res.json({ data: rows.map((r) => ({
    id: r.id,
    reference: r.reference,
    reservationDate: r.reservation_date,
    reservationTime: r.reservation_time,
    guests: r.guests,
    specialRequests: r.special_requests,
    status: r.status,
    restaurant: { name: r.restaurant_name, slug: r.restaurant_slug },
  })) });
});

router.post('/:id/reservations', requireAuth, validate({ body: reservationSchema }), async (req, res) => {
  const isUuid = /^[0-9a-f-]{36}$/i.test(req.params.id);
  const found = await query(
    `SELECT id FROM restaurants WHERE ${isUuid ? 'id' : 'slug'} = $1 AND is_published`,
    [req.params.id]
  );
  const restaurant = found.rows[0];
  if (!restaurant) throw AppError.notFound('Restaurant not found');
  if (req.body.reservationDate < new Date().toISOString().slice(0, 10)) {
    throw AppError.badRequest('Reservation date cannot be in the past');
  }
  const reference = `ZRS-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
  const { rows } = await query(`
    INSERT INTO restaurant_reservations
      (reference, user_id, restaurant_id, reservation_date, reservation_time, guests, special_requests)
    VALUES ($1,$2,$3,$4,$5,$6,$7)
    RETURNING *
  `, [
    reference,
    req.user.id,
    restaurant.id,
    req.body.reservationDate,
    req.body.reservationTime,
    req.body.guests,
    req.body.specialRequests || null,
  ]);
  const r = rows[0];
  res.status(201).json({ data: {
    id: r.id,
    reference: r.reference,
    reservationDate: r.reservation_date,
    reservationTime: r.reservation_time,
    guests: r.guests,
    specialRequests: r.special_requests,
    status: r.status,
  } });
});

router.post('/reservations/:id/cancel', requireAuth, async (req, res) => {
  const found = await query(
    'SELECT id, status FROM restaurant_reservations WHERE id = $1 AND user_id = $2',
    [req.params.id, req.user.id]
  );
  const reservation = found.rows[0];
  if (!reservation) throw AppError.notFound('Reservation not found');
  if (reservation.status === 'cancelled') throw AppError.conflict('Reservation is already cancelled');
  if (reservation.status === 'completed') throw AppError.conflict('Completed reservations cannot be cancelled');
  const updated = await query(
    `UPDATE restaurant_reservations SET status = 'cancelled', updated_at = now()
     WHERE id = $1 RETURNING id, status`,
    [req.params.id]
  );
  res.json({ data: updated.rows[0] });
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

// ===================== Admin CRUD: Create, Edit, Delete ===================

const adminRestaurantSchema = z.object({
  name: z.string().trim().min(2).max(120),
  city: z.string().trim().min(2).max(120),
  region: z.string().trim().max(80).optional(),
  address: z.string().trim().max(200).optional(),
  description: z.string().trim().max(2000).optional(),
  cuisine: z.string().trim().max(80).optional(),
  dietary: z.array(z.string().trim().min(1).max(50)).optional(),
  phone: z.string().trim().max(40).optional(),
  priceLevel: z.coerce.number().int().min(1).max(5),
  minPriceTzs: z.coerce.number().min(0).optional(),
  maxPriceTzs: z.coerce.number().min(0).optional(),
  rating: z.coerce.number().min(0).max(5).optional(),
  features: z.array(z.string().trim()).optional(),
  isOpenNow: z.boolean().optional(),
  hours: z.string().trim().max(120).optional(),
});
const adminRestaurantPatchSchema = adminRestaurantSchema.partial();

const restaurantFields = [
  ['name', 'name'], ['city', 'city'], ['region', 'region'], ['address', 'address'],
  ['description', 'description'], ['cuisine', 'cuisine'], ['dietary', 'dietary'],
  ['phone', 'phone'], ['priceLevel', 'price_level'], ['minPriceTzs', 'min_price'],
  ['maxPriceTzs', 'max_price'], ['features', 'features'], ['isOpenNow', 'is_open_now'],
  ['hours', 'hours'],
];

router.post('/', requireAuth, requireRole('admin'), validate({ body: adminRestaurantSchema }), async (req, res) => {
  const { name, city, region, address, description, cuisine, dietary, phone, priceLevel, minPriceTzs, maxPriceTzs, rating, features, isOpenNow, hours } = req.body;
  const slug = await uniqueSlug(name, async (s) => (await query('SELECT 1 FROM restaurants WHERE slug = $1', [s])).rowCount > 0);
  const ratings = rating === undefined ? null : JSON.stringify({ avg: rating, count: 0 });
  const { rows } = await query(
    `INSERT INTO restaurants (name, slug, city, region, address, description, cuisine, dietary, phone, price_level, min_price, max_price, ratings, features, is_open_now, hours, is_published, created_at, updated_at)
     VALUES ($1, $2, $3, $4, COALESCE($5, ''), COALESCE($6, ''), COALESCE($7, 'Mixed'), $8, $9, $10, COALESCE($11, 0), COALESCE($12, 0), COALESCE($13::jsonb, '{"avg":0,"count":0}'::jsonb), $14, COALESCE($15, FALSE), COALESCE($16, ''), TRUE, NOW(), NOW())
     RETURNING *`,
    [name, slug, city, region, address, description, cuisine, dietary ?? [], phone, priceLevel, minPriceTzs, maxPriceTzs, ratings, features ?? [], isOpenNow, hours]
  );
  res.status(201).json({ data: { ...fmt(rows[0]), ok: true } });
});

router.patch('/:id', requireAuth, requireRole('admin'), validate({ body: adminRestaurantPatchSchema }), async (req, res) => {
  const { id } = req.params;
  const isUuid = /^[0-9a-f-]{36}$/i.test(id);
  const updateFields = [];
  const params = [];
  for (const [key, column] of restaurantFields) {
    if (req.body[key] !== undefined) {
      params.push(req.body[key]);
      updateFields.push(`${column} = $${params.length}`);
    }
  }
  if (req.body.rating !== undefined) {
    params.push(req.body.rating);
    updateFields.push(`ratings = jsonb_set(COALESCE(ratings, '{"avg":0,"count":0}'::jsonb), '{avg}', to_jsonb($${params.length}::numeric))`);
  }
  if (!updateFields.length) throw AppError.badRequest('No fields to update');
  params.push(id);
  const { rows } = await query(
    `UPDATE restaurants SET ${updateFields.join(', ')}, updated_at = NOW() WHERE ${isUuid ? 'id' : 'slug'} = $${params.length} RETURNING *`,
    params
  );
  if (rows.length === 0) throw AppError.notFound('Restaurant not found');
  res.json({ data: { ...fmt(rows[0]), ok: true } });
});

router.delete('/:id', requireAuth, requireRole('admin'), async (req, res) => {
  const { id } = req.params;
  const isUuid = /^[0-9a-f-]{36}$/i.test(id);
  const { rowCount } = await query(`DELETE FROM restaurants WHERE ${isUuid ? 'id' : 'slug'} = $1`, [id]);
  if (rowCount === 0) throw AppError.notFound('Restaurant not found');
  res.json({ data: { ok: true } });
});

module.exports = router;
