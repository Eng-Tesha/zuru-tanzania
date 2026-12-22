const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../../config/db');
const AppError = require('../../utils/AppError');
const validate = require('../../middleware/validate');
const { requireAuth, requireRole, optionalAuth } = require('../../middleware/auth');
const { paginationSchema, toOffset, pageMeta } = require('../../utils/pagination');

// Public transport directory (dala-dala, BRT, ferries, trains, shuttles).
// Reads public_transport_routes (migration 010).

const listSchema = z.object({
  ...paginationSchema,
  from: z.string().trim().max(120).optional(),
  to: z.string().trim().max(120).optional(),
  transitType: z.enum(['bus', 'daladala', 'bodaboda', 'ferry', 'train', 'minibus', 'shuttle']).optional(),
  q: z.string().trim().max(120).optional(),
});

const fmt = (t) => ({
  id: t.id,
  route: t.route,
  origin: t.origin,
  destination: t.destination,
  transitType: t.transit_type,
  operator: t.operator,
  frequency: t.frequency,
  pricePerPerson: Number(t.price_per_person),
  currency: t.currency,
  stops: t.stops,
  headquarter: t.headquarter,
  depot: t.depot,
  schedule: t.schedule,
});

router.get('/', optionalAuth, validate({ query: listSchema }), async (req, res) => {
  const { from, to, transitType, q } = req.query;
  const params = [];
  const where = ['is_published = TRUE'];
  if (from) { params.push(`%${from}%`); where.push(`(origin ILIKE $${params.length} OR stops::text ILIKE $${params.length})`); }
  if (to) { params.push(`%${to}%`); where.push(`(destination ILIKE $${params.length} OR stops::text ILIKE $${params.length})`); }
  if (transitType) { params.push(transitType); where.push(`transit_type = $${params.length}`); }
  if (q) { params.push(`%${q}%`); where.push(`(route ILIKE $${params.length} OR operator ILIKE $${params.length} OR origin ILIKE $${params.length} OR destination ILIKE $${params.length})`); }
  const whereSql = `WHERE ${where.join(' AND ')}`;

  const { limit, offset } = toOffset(req.query);
  const total = Number((await query(`SELECT COUNT(*) FROM public_transport_routes ${whereSql}`, params)).rows[0].count);
  const { rows } = await query(
    `SELECT * FROM public_transport_routes ${whereSql}
     ORDER BY price_per_person ASC, route ASC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );
  res.json({ data: rows.map(fmt), meta: pageMeta(req.query, total) });
});

router.get('/:id', optionalAuth, async (req, res) => {
  const { rows } = await query('SELECT * FROM public_transport_routes WHERE id = $1 AND is_published', [req.params.id]);
  const t = rows[0];
  if (!t) throw AppError.notFound('Route not found');
  res.json({ data: fmt(t) });
});

// ===================== Admin CRUD: Create, Edit, Delete ===================

const transitTypes = ['bus', 'daladala', 'bodaboda', 'ferry', 'train', 'minibus', 'shuttle'];

const adminTransportSchema = z.object({
  route: z.string().trim().min(2).max(120),
  origin: z.string().trim().min(2).max(120),
  destination: z.string().trim().min(2).max(120),
  transitType: z.enum(transitTypes),
  operator: z.string().trim().max(120).optional(),
  frequency: z.string().trim().max(120).optional(),
  pricePerPerson: z.coerce.number().min(0),
  currency: z.string().trim().max(10).optional(),
  stops: z.array(z.string().trim()).optional(),
  headquarter: z.string().trim().max(120).optional(),
  depot: z.string().trim().max(120).optional(),
  schedule: z.string().trim().max(300).optional(),
});
const adminTransportPatchSchema = adminTransportSchema.partial();

const transportFields = [
  ['route', 'route'], ['origin', 'origin'], ['destination', 'destination'],
  ['transitType', 'transit_type'], ['operator', 'operator'], ['frequency', 'frequency'],
  ['pricePerPerson', 'price_per_person'], ['currency', 'currency'], ['stops', 'stops'],
  ['headquarter', 'headquarter'], ['depot', 'depot'], ['schedule', 'schedule'],
];

router.post('/', requireAuth, requireRole('admin'), validate({ body: adminTransportSchema }), async (req, res) => {
  const { route, origin, destination, transitType, operator, frequency, pricePerPerson, currency, stops, headquarter, depot, schedule } = req.body;
  const { rows } = await query(
    `INSERT INTO public_transport_routes (route, origin, destination, transit_type, operator, frequency, price_per_person, currency, stops, headquarter, depot, schedule, is_published, created_at, updated_at)
     VALUES ($1, $2, $3, $4, COALESCE($5, ''), COALESCE($6, ''), $7, COALESCE($8, 'TZS'), $9, $10, $11, COALESCE($12, ''), TRUE, NOW(), NOW())
     RETURNING *`,
    [route, origin, destination, transitType, operator, frequency, pricePerPerson, currency, stops ?? [], headquarter, depot, schedule]
  );
  res.status(201).json({ data: { ...fmt(rows[0]), ok: true } });
});

router.patch('/:id', requireAuth, requireRole('admin'), validate({ body: adminTransportPatchSchema }), async (req, res) => {
  const { id } = req.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw AppError.notFound('Route not found');
  const updateFields = [];
  const params = [];
  for (const [key, column] of transportFields) {
    if (req.body[key] !== undefined) {
      params.push(req.body[key]);
      updateFields.push(`${column} = $${params.length}`);
    }
  }
  if (!updateFields.length) throw AppError.badRequest('No fields to update');
  params.push(id);
  const { rows } = await query(
    `UPDATE public_transport_routes SET ${updateFields.join(', ')}, updated_at = NOW() WHERE id = $${params.length} RETURNING *`,
    params
  );
  if (rows.length === 0) throw AppError.notFound('Route not found');
  res.json({ data: { ...fmt(rows[0]), ok: true } });
});

router.delete('/:id', requireAuth, requireRole('admin'), async (req, res) => {
  const { id } = req.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw AppError.notFound('Route not found');
  const { rowCount } = await query('DELETE FROM public_transport_routes WHERE id = $1', [id]);
  if (rowCount === 0) throw AppError.notFound('Route not found');
  res.json({ data: { ok: true } });
});

module.exports = router;
