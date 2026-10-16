const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../../config/db');
const AppError = require('../../utils/AppError');
const validate = require('../../middleware/validate');
const { optionalAuth } = require('../../middleware/auth');
const { paginationSchema, toOffset, pageMeta } = require('../../utils/pagination');

// Public transport directory (dala-dala, BRT, ferries, trains, shuttles).
// Read-only public. Reads public_transport_routes (migration 010).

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

module.exports = router;
