const router = require('express').Router();
const { z } = require('zod');
const { query, withTransaction } = require('../../config/db');
const AppError = require('../../utils/AppError');
const validate = require('../../middleware/validate');
const { requireAuth, requireRole, optionalAuth } = require('../../middleware/auth');
const { paginationSchema, toOffset, pageMeta } = require('../../utils/pagination');
const { uniqueSlug } = require('../../utils/slug');

const CATEGORIES = ['safari', 'beach', 'culture', 'hiking', 'diving', 'wildlife', 'city'];
const DIFFICULTIES = ['easy', 'moderate', 'challenging'];

const createSchema = z.object({
  destinationId: z.uuid(),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(10000).default(''),
  category: z.enum(CATEGORIES).default('safari'),
  difficulty: z.enum(DIFFICULTIES).default('easy'),
  durationDays: z.number().int().min(1).max(60),
  priceTzs: z.number().min(0),
  maxCapacity: z.number().int().min(1).max(500).default(12),
  inclusions: z.array(z.string().trim().min(1).max(200)).max(30).default([]),
  coverImage: z.url().optional(),
  isPublished: z.boolean().default(true),
});
const updateSchema = createSchema.partial().omit({ destinationId: true })
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

const listSchema = z.object({
  ...paginationSchema,
  q: z.string().trim().max(100).optional(),
  destination: z.string().trim().optional(), // destination slug
  category: z.enum(CATEGORIES).optional(),
  difficulty: z.enum(DIFFICULTIES).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  maxDays: z.coerce.number().int().min(1).optional(),
  sort: z.enum(['price_asc', 'price_desc', 'rating', 'newest', 'duration']).default('newest'),
});

const SORTS = {
  price_asc: 't.price_tzs ASC',
  price_desc: 't.price_tzs DESC',
  rating: 't.avg_rating DESC, t.review_count DESC',
  newest: 't.created_at DESC',
  duration: 't.duration_days ASC',
};

const fmt = (t) => ({
  id: t.id, slug: t.slug, title: t.title, description: t.description,
  category: t.category, difficulty: t.difficulty, durationDays: t.duration_days,
  priceTzs: Number(t.price_tzs), maxCapacity: t.max_capacity, inclusions: t.inclusions,
  coverImage: t.cover_image, isPublished: t.is_published,
  rating: Number(t.avg_rating), reviewCount: t.review_count,
  destination: t.destination_name
    ? { id: t.destination_id, name: t.destination_name, slug: t.destination_slug, region: t.destination_region }
    : { id: t.destination_id },
  operatorId: t.operator_id, createdAt: t.created_at,
});

const BASE_SELECT = `
  SELECT t.*, d.name AS destination_name, d.slug AS destination_slug, d.region AS destination_region
  FROM tours t JOIN destinations d ON d.id = t.destination_id`;

const isStaff = (u) => u && ['admin', 'operator'].includes(u.role);

async function loadTourForWrite(req) {
  const { rows } = await query('SELECT id, operator_id FROM tours WHERE id = $1', [req.params.id]);
  const t = rows[0];
  if (!t) throw AppError.notFound('Tour not found');
  if (req.user.role !== 'admin' && t.operator_id !== req.user.id) {
    throw AppError.forbidden('You can only manage your own tours');
  }
  return t;
}

router.get('/', optionalAuth, validate({ query: listSchema }), async (req, res) => {
  const f = req.query;
  const params = [];
  const where = [];
  // Pushed first when present, so the search term is always $1 and the ORDER BY
  // relevance expression can reference it without renumbering.
  const add = (sql, v) => { params.push(v); where.push(sql.replace('?', `$${params.length}`)); };

  if (!isStaff(req.user)) where.push('t.is_published = TRUE AND d.is_published = TRUE');

  // Full-text search, cheapest tier first:
  //   websearch_to_tsquery tolerates arbitrary user input (a stray quote is not a syntax error)
  //   similarity() catches typos ("Serengeta" -> "Serengeti")
  //   ILIKE is the last resort for substrings ("Ngorongoro Crater Day" mid-word)
  // OR'd together so each tier adds rows the previous ones missed.
  if (f.q) {
    params.push(f.q);
    where.push(`(
      t.search_vector @@ websearch_to_tsquery('english', $1)
      OR d.search_vector @@ websearch_to_tsquery('english', $1)
      OR similarity(t.title, $1) > 0.3
      OR similarity(d.name, $1) > 0.3
      OR t.title ILIKE $1
      OR d.name ILIKE $1
    )`);
  }
  if (f.destination) add('d.slug = ?', f.destination);
  if (f.category) add('t.category = ?', f.category);
  if (f.difficulty) add('t.difficulty = ?', f.difficulty);
  if (f.minPrice !== undefined) add('t.price_tzs >= ?', f.minPrice);
  if (f.maxPrice !== undefined) add('t.price_tzs <= ?', f.maxPrice);
  if (f.maxDays !== undefined) add('t.duration_days <= ?', f.maxDays);
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const { limit, offset } = toOffset(f);
  const total = Number((await query(
    `SELECT COUNT(*) FROM tours t JOIN destinations d ON d.id = t.destination_id ${whereSql}`, params
  )).rows[0].count);

  // Rank by relevance while searching (title weight A > destination B), unless the
  // caller explicitly asked to sort by something else.
  const relevance = `GREATEST(
      ts_rank(t.search_vector, websearch_to_tsquery('english', $1)),
      ts_rank(d.search_vector, websearch_to_tsquery('english', $1)) * 0.5,
      similarity(t.title, $1)
    ) DESC, `;
  const orderSql = !f.q ? SORTS[f.sort]
    : f.sort === 'newest' ? `${relevance}t.created_at DESC`
    : SORTS[f.sort];

  const { rows } = await query(
    `${BASE_SELECT} ${whereSql} ORDER BY ${orderSql} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );
  res.json({ data: rows.map(fmt), meta: pageMeta(f, total) });
});

router.get('/:idOrSlug', optionalAuth, async (req, res) => {
  const { idOrSlug } = req.params;
  const isUuid = /^[0-9a-f-]{36}$/i.test(idOrSlug);
  const { rows } = await query(`${BASE_SELECT} WHERE ${isUuid ? 't.id' : 't.slug'} = $1`, [idOrSlug]);
  const t = rows[0];
  if (!t || (!t.is_published && !isStaff(req.user))) throw AppError.notFound('Tour not found');

  const [images, departures, tiers] = await Promise.all([
    query(`SELECT id, url FROM images WHERE owner_type = 'tour' AND owner_id = $1 ORDER BY created_at`, [t.id]),
    query(
      `SELECT id, start_date, capacity, booked_seats, price_override FROM tour_departures
       WHERE tour_id = $1 AND start_date >= CURRENT_DATE ORDER BY start_date`, [t.id]
    ),
    query(
      `SELECT id, label, traveller_type, price_tzs, min_age, max_age FROM tour_price_tiers
       WHERE tour_id = $1 AND is_active ORDER BY price_tzs`, [t.id]
    ),
  ]);
  res.json({
    data: {
      ...fmt(t),
      images: images.rows,
      priceTiers: tiers.rows.map(fmtTier),
      departures: departures.rows.map((d) => ({
        id: d.id,
        startDate: d.start_date,
        capacity: d.capacity,
        seatsLeft: d.capacity - d.booked_seats,
        priceTzs: Number(d.price_override ?? t.price_tzs),
      })),
    },
  });
});

router.post('/', requireAuth, requireRole('admin', 'operator'), validate({ body: createSchema }), async (req, res) => {
  const b = req.body;
  const dest = await query('SELECT 1 FROM destinations WHERE id = $1', [b.destinationId]);
  if (!dest.rowCount) throw AppError.badRequest('Destination does not exist');
  const slug = await uniqueSlug(b.title, async (s) =>
    (await query('SELECT 1 FROM tours WHERE slug = $1', [s])).rowCount > 0);
  const { rows } = await query(
    `INSERT INTO tours (destination_id, operator_id, title, slug, description, category, difficulty,
       duration_days, price_tzs, max_capacity, inclusions, cover_image, is_published)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
    [b.destinationId, req.user.id, b.title, slug, b.description, b.category, b.difficulty,
      b.durationDays, b.priceTzs, b.maxCapacity, JSON.stringify(b.inclusions), b.coverImage ?? null, b.isPublished]
  );
  res.status(201).json({ data: fmt(rows[0]) });
});

router.patch('/:id', requireAuth, requireRole('admin', 'operator'), validate({ body: updateSchema }), async (req, res) => {
  await loadTourForWrite(req);
  const b = req.body;
  const { rows } = await query(
    `UPDATE tours SET
       title = COALESCE($2, title), description = COALESCE($3, description), category = COALESCE($4, category),
       difficulty = COALESCE($5, difficulty), duration_days = COALESCE($6, duration_days),
       price_tzs = COALESCE($7, price_tzs), max_capacity = COALESCE($8, max_capacity),
       inclusions = COALESCE($9, inclusions), cover_image = COALESCE($10, cover_image),
       is_published = COALESCE($11, is_published), updated_at = now()
     WHERE id = $1 RETURNING *`,
    [req.params.id, b.title ?? null, b.description ?? null, b.category ?? null, b.difficulty ?? null,
      b.durationDays ?? null, b.priceTzs ?? null, b.maxCapacity ?? null,
      b.inclusions ? JSON.stringify(b.inclusions) : null, b.coverImage ?? null, b.isPublished ?? null]
  );
  res.json({ data: fmt(rows[0]) });
});

router.delete('/:id', requireAuth, requireRole('admin', 'operator'), async (req, res) => {
  await loadTourForWrite(req);
  const active = await query(
    `SELECT 1 FROM bookings b JOIN tour_departures d ON d.id = b.departure_id
     WHERE d.tour_id = $1 AND b.status IN ('pending','confirmed') LIMIT 1`, [req.params.id]
  );
  if (active.rowCount) throw AppError.conflict('Tour has active bookings; unpublish it instead');
  try {
    await query('DELETE FROM tours WHERE id = $1', [req.params.id]);
  } catch (e) {
    if (e.code === '23503') throw AppError.conflict('Tour has booking history; unpublish it instead');
    throw e;
  }
  res.status(204).end();
});

// ---- Departures ----
const departureSchema = z.object({
  startDate: z.iso.date(),
  capacity: z.number().int().min(1).max(500).optional(),
  priceOverride: z.number().min(0).optional(),
});

router.post('/:id/departures', requireAuth, requireRole('admin', 'operator'), validate({ body: departureSchema }), async (req, res) => {
  await loadTourForWrite(req);
  const { startDate, capacity, priceOverride } = req.body;
  if (new Date(startDate) < new Date(new Date().toISOString().slice(0, 10))) {
    throw AppError.badRequest('Departure date must not be in the past');
  }
  const { rows } = await query(
    `INSERT INTO tour_departures (tour_id, start_date, capacity, price_override)
     VALUES ($1, $2, COALESCE($3, (SELECT max_capacity FROM tours WHERE id = $1)), $4)
     RETURNING id, start_date, capacity, booked_seats, price_override`,
    [req.params.id, startDate, capacity ?? null, priceOverride ?? null]
  );
  const d = rows[0];
  res.status(201).json({
    data: { id: d.id, startDate: d.start_date, capacity: d.capacity, seatsLeft: d.capacity - d.booked_seats,
      priceOverride: d.price_override === null ? null : Number(d.price_override) },
  });
});

router.delete('/:id/departures/:departureId', requireAuth, requireRole('admin', 'operator'), async (req, res) => {
  await loadTourForWrite(req);
  const dep = await query('SELECT booked_seats FROM tour_departures WHERE id = $1 AND tour_id = $2',
    [req.params.departureId, req.params.id]);
  if (!dep.rows[0]) throw AppError.notFound('Departure not found');
  const active = await query(
    `SELECT 1 FROM bookings WHERE departure_id = $1 AND status IN ('pending','confirmed') LIMIT 1`,
    [req.params.departureId]
  );
  if (active.rowCount) throw AppError.conflict('Departure has active bookings');
  await withTransaction(async (c) => {
    await c.query('DELETE FROM tour_departures WHERE id = $1', [req.params.departureId]);
  }).catch((e) => {
    if (e.code === '23503') throw AppError.conflict('Departure has booking history');
    throw e;
  });
  res.status(204).end();
});

// ---- Price tiers ----
// Tanzanian safari operators quote park fees differently for residents and
// non-residents, so a tour can carry several rates instead of one headline price.
const tierSchema = z.object({
  label: z.string().trim().min(1).max(80),
  travellerType: z.enum(['adult', 'child', 'resident', 'non_resident']).default('adult'),
  priceTzs: z.number().min(0),
  minAge: z.number().int().min(0).max(129).optional(),
  maxAge: z.number().int().min(1).max(129).optional(),
  isActive: z.boolean().default(true),
}).refine((v) => v.minAge == null || v.maxAge == null || v.maxAge > v.minAge, {
  message: 'maxAge must be greater than minAge', path: ['maxAge'],
});

const fmtTier = (t) => ({
  id: t.id, label: t.label, travellerType: t.traveller_type,
  priceTzs: Number(t.price_tzs),
  minAge: t.min_age, maxAge: t.max_age, isActive: t.is_active,
});

// Public: a customer picks their rate before booking.
router.get('/:id/price-tiers', async (req, res) => {
  const { rows } = await query(
    'SELECT * FROM tour_price_tiers WHERE tour_id = $1 AND is_active ORDER BY price_tzs',
    [req.params.id]
  );
  res.json({ data: rows.map(fmtTier) });
});

router.post('/:id/price-tiers', requireAuth, requireRole('admin', 'operator'),
  validate({ body: tierSchema }), async (req, res) => {
    await loadTourForWrite(req);
    const b = req.body;
    const { rows } = await query(
      `INSERT INTO tour_price_tiers (tour_id, label, traveller_type, price_tzs, min_age, max_age, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [req.params.id, b.label, b.travellerType, b.priceTzs, b.minAge ?? null, b.maxAge ?? null, b.isActive]
    );
    res.status(201).json({ data: fmtTier(rows[0]) });
  });

// Retiring a tier (rather than deleting) keeps old bookings resolvable: the row
// is still referenced by the price_tier_id it priced.
router.delete('/:id/price-tiers/:tierId', requireAuth, requireRole('admin', 'operator'), async (req, res) => {
  await loadTourForWrite(req);
  const { rows } = await query(
    `UPDATE tour_price_tiers SET is_active = FALSE WHERE id = $1 AND tour_id = $2 RETURNING id`,
    [req.params.tierId, req.params.id]
  );
  if (!rows[0]) throw AppError.notFound('Price tier not found');
  res.status(204).end();
});

module.exports = router;
