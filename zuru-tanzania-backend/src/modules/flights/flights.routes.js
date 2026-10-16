const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../../config/db');
const AppError = require('../../utils/AppError');
const validate = require('../../middleware/validate');
const { optionalAuth } = require('../../middleware/auth');
const { paginationSchema, toOffset, pageMeta } = require('../../utils/pagination');

// Flight offers live in flights_searches (migration 010). In production an
// OTA/airline connector refreshes that table; the API just reads it, so search
// behaves identically whether rows came from the demo seed or a live provider.

const searchSchema = z.object({
  ...paginationSchema,
  origin: z.string().trim().max(10).optional(),
  destination: z.string().trim().max(10).optional(),
  departureDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD').optional(),
  cabin: z.enum(['economy', 'business', 'first']).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
});

const fmt = (f) => ({
  id: f.id,
  airline: f.airline,
  flightNumber: f.flight_number,
  departure: {
    airport: f.origin,
    city: f.origin_city,
    date: f.departure_date,
    time: f.departure_time,
  },
  arrival: {
    airport: f.destination,
    city: f.destination_city,
    time: f.arrival_time,
  },
  duration: f.duration,
  stops: f.stops,
  stopsText: f.stops_text,
  cabin: f.cabin_class,
  price: Number(f.price),
  currency: f.currency,
  baggage: f.baggage,
  available: f.is_available,
});

router.get('/', optionalAuth, validate({ query: searchSchema }), async (req, res) => {
  const { origin, destination, departureDate, cabin, maxPrice } = req.query;
  const params = [];
  const where = ['is_published = TRUE', 'is_available = TRUE'];
  if (origin) { params.push(`%${origin}%`); where.push(`(origin ILIKE $${params.length} OR origin_city ILIKE $${params.length})`); }
  if (destination) { params.push(`%${destination}%`); where.push(`(destination ILIKE $${params.length} OR destination_city ILIKE $${params.length})`); }
  if (cabin) { params.push(cabin); where.push(`cabin_class = $${params.length}`); }
  if (maxPrice !== undefined) { params.push(maxPrice); where.push(`price <= $${params.length}`); }
  if (departureDate) { params.push(departureDate); where.push(`departure_date = $${params.length}::date`); }
  const whereSql = `WHERE ${where.join(' AND ')}`;

  const { limit, offset } = toOffset(req.query);
  const total = Number((await query(`SELECT COUNT(*) FROM flights_searches ${whereSql}`, params)).rows[0].count);
  const { rows } = await query(
    `SELECT * FROM flights_searches ${whereSql}
     ORDER BY departure_date ASC, price ASC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );
  res.json({ data: rows.map(fmt), meta: pageMeta(req.query, total) });
});

router.get('/:id', optionalAuth, async (req, res) => {
  const { rows } = await query('SELECT * FROM flights_searches WHERE id = $1', [req.params.id]);
  const f = rows[0];
  if (!f) throw AppError.notFound('Flight not found');
  res.json({ data: fmt(f) });
});

module.exports = router;
