const router = require('express').Router();
const { z } = require('zod');
const crypto = require('crypto');
const { query, withTransaction } = require('../../config/db');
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

router.get('/reservations/mine', requireAuth, async (req, res) => {
  const { rows } = await query(`
    SELECT r.*, rm.name AS room_name, h.name AS property_name, h.slug AS property_slug
    FROM accommodation_reservations r
    JOIN hotel_rooms rm ON rm.id = r.room_id
    JOIN hotels_accommodation h ON h.id = rm.property_id
    WHERE r.user_id = $1
    ORDER BY r.created_at DESC
  `, [req.user.id]);
  res.json({ data: rows.map((r) => ({
    id: r.id,
    reference: r.reference,
    checkIn: r.check_in,
    checkOut: r.check_out,
    guests: r.guests,
    units: r.units,
    totalTzs: Number(r.total_tzs),
    currency: r.currency,
    status: r.status,
    paymentStatus: r.payment_status,
    roomName: r.room_name,
    property: { name: r.property_name, slug: r.property_slug },
  })) });
});

router.get('/:id/rooms', optionalAuth, async (req, res) => {
  const isUuid = /^[0-9a-f-]{36}$/i.test(req.params.id);
  const property = await query(
    `SELECT id, name, slug FROM hotels_accommodation WHERE ${isUuid ? 'id' : 'slug'} = $1 AND is_published`,
    [req.params.id]
  );
  const h = property.rows[0];
  if (!h) throw AppError.notFound('Stay not found');
  const { rows } = await query(
    'SELECT * FROM hotel_rooms WHERE property_id = $1 AND is_available ORDER BY price_per_night_tzs',
    [h.id]
  );
  res.json({ data: rows.map((r) => ({
    id: r.id,
    name: r.name,
    roomType: r.room_type,
    capacity: r.capacity,
    beds: r.beds,
    amenities: r.amenities,
    pricePerNightTzs: Number(r.price_per_night_tzs),
    currency: r.currency,
    totalUnits: r.total_units,
  })) });
});

const reservationSchema = z.object({
  roomId: z.uuid(),
  checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  guests: z.number().int().min(1).max(30),
  units: z.number().int().min(1).max(10).default(1),
  notes: z.string().trim().max(1000).optional(),
}).refine((v) => v.checkOut > v.checkIn, {
  message: 'checkOut must be after checkIn',
  path: ['checkOut'],
});

router.post('/reservations', requireAuth, validate({ body: reservationSchema }), async (req, res) => {
  const { roomId, checkIn, checkOut, guests, units, notes } = req.body;
  if (checkIn < new Date().toISOString().slice(0, 10)) {
    throw AppError.badRequest('checkIn cannot be in the past');
  }

  const reservation = await withTransaction(async (client) => {
    const roomResult = await client.query(
      'SELECT * FROM hotel_rooms WHERE id = $1 AND is_available FOR UPDATE',
      [roomId]
    );
    const room = roomResult.rows[0];
    if (!room) throw AppError.notFound('Room not found');
    if (guests > room.capacity * units) throw AppError.badRequest('Guest count exceeds room capacity');

    const overlap = await client.query(`
      SELECT COALESCE(SUM(units), 0) AS booked
      FROM accommodation_reservations
      WHERE room_id = $1
        AND status != 'cancelled'
        AND check_in < $3
        AND check_out > $2
    `, [roomId, checkIn, checkOut]);
    const alreadyBooked = Number(overlap.rows[0].booked);
    if (alreadyBooked + units > room.total_units) {
      throw AppError.conflict('Not enough rooms are available for those dates');
    }

    const nights = Math.ceil((new Date(checkOut) - new Date(checkIn)) / 86400000);
    const total = Math.round(nights * Number(room.price_per_night_tzs) * units * 100) / 100;
    const reference = `ZST-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
    const result = await client.query(`
      INSERT INTO accommodation_reservations
        (reference, user_id, room_id, check_in, check_out, guests, units, total_tzs, currency, notes)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      RETURNING *
    `, [reference, req.user.id, roomId, checkIn, checkOut, guests, units, total, room.currency, notes || null]);
    return result.rows[0];
  });

  res.status(201).json({ data: {
    id: reservation.id,
    reference: reservation.reference,
    checkIn: reservation.check_in,
    checkOut: reservation.check_out,
    guests: reservation.guests,
    units: reservation.units,
    totalTzs: Number(reservation.total_tzs),
    currency: reservation.currency,
    status: reservation.status,
    paymentStatus: reservation.payment_status,
  } });
});

router.post('/reservations/:id/cancel', requireAuth, async (req, res) => {
  const result = await withTransaction(async (client) => {
    const found = await client.query(
      'SELECT * FROM accommodation_reservations WHERE id = $1 AND user_id = $2 FOR UPDATE',
      [req.params.id, req.user.id]
    );
    const reservation = found.rows[0];
    if (!reservation) throw AppError.notFound('Reservation not found');
    if (reservation.status === 'cancelled') throw AppError.conflict('Reservation is already cancelled');
    if (reservation.status === 'completed') throw AppError.conflict('Completed reservations cannot be cancelled');
    const updated = await client.query(
      `UPDATE accommodation_reservations SET status = 'cancelled', updated_at = now()
       WHERE id = $1 RETURNING *`,
      [req.params.id]
    );
    return updated.rows[0];
  });
  res.json({ data: { id: result.id, status: result.status } });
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
