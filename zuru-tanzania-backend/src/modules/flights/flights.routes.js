const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../../config/db');
const AppError = require('../../utils/AppError');
const validate = require('../../middleware/validate');
const { requireAuth, requireRole, optionalAuth } = require('../../middleware/auth');
const { paginationSchema, toOffset, pageMeta } = require('../../utils/pagination');
const { searchAmadeusFlights } = require('./amadeus.service');
const env = require('../../config/env');

// Incomplete searches continue to use the published catalog. A full route/date
// search uses Amadeus when credentials are configured.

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
  if (env.flights.amadeus.configured && origin && destination && departureDate) {
    const liveOrigin = origin.toUpperCase();
    const liveDestination = destination.toUpperCase();
    if (!/^[A-Z]{3}$/.test(liveOrigin) || !/^[A-Z]{3}$/.test(liveDestination)) {
      throw AppError.badRequest('Live flight search requires three-letter IATA airport codes');
    }
    const flights = await searchAmadeusFlights({
      origin: liveOrigin,
      destination: liveDestination,
      departureDate,
      cabin,
      maxPrice,
    }, env.flights.amadeus);
    const { limit, offset } = toOffset(req.query);
    const data = flights.slice(offset, offset + limit);
    res.json({
      data,
      meta: pageMeta(req.query, flights.length),
      source: 'amadeus',
    });
    return;
  }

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
  res.json({ data: rows.map(fmt), meta: pageMeta(req.query, total), source: 'catalog' });
});

router.get('/:id', optionalAuth, async (req, res) => {
  const { rows } = await query('SELECT * FROM flights_searches WHERE id = $1', [req.params.id]);
  const f = rows[0];
  if (!f) throw AppError.notFound('Flight not found');
  res.json({ data: fmt(f) });
});

// ===================== Admin CRUD: Create, Edit, Delete ===================

const adminFlightSchema = z.object({
  airline: z.string().trim().min(2).max(80),
  flightNumber: z.string().trim().min(1).max(20),
  origin: z.string().trim().min(2).max(10),
  originCity: z.string().trim().min(2).max(50),
  destination: z.string().trim().min(2).max(10),
  destinationCity: z.string().trim().min(2).max(50),
  departureDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD'),
  departureTime: z.string().trim().min(1).max(10),
  arrivalTime: z.string().trim().min(1).max(10),
  duration: z.string().trim().max(40).optional(),
  stops: z.coerce.number().int().min(0).max(10).optional(),
  stopsText: z.string().trim().max(80).optional(),
  cabinClass: z.enum(['economy', 'business', 'first']).optional(),
  price: z.coerce.number().min(0),
  currency: z.string().trim().max(3).optional(),
  baggage: z.string().trim().max(120).optional(),
  isAvailable: z.boolean().optional(),
});
const adminFlightPatchSchema = adminFlightSchema.partial();

const flightFields = [
  ['airline', 'airline'], ['flightNumber', 'flight_number'],
  ['origin', 'origin'], ['originCity', 'origin_city'],
  ['destination', 'destination'], ['destinationCity', 'destination_city'],
  ['departureDate', 'departure_date'], ['departureTime', 'departure_time'],
  ['arrivalTime', 'arrival_time'], ['duration', 'duration'],
  ['stops', 'stops'], ['stopsText', 'stops_text'],
  ['cabinClass', 'cabin_class'], ['price', 'price'],
  ['currency', 'currency'], ['baggage', 'baggage'],
  ['isAvailable', 'is_available'],
];

router.post('/', requireAuth, requireRole('admin'), validate({ body: adminFlightSchema }), async (req, res) => {
  const { airline, flightNumber, origin, originCity, destination, destinationCity, departureDate, departureTime, arrivalTime, duration, stops, stopsText, cabinClass, price, currency, baggage, isAvailable } = req.body;
  const { rows } = await query(
    `INSERT INTO flights_searches (airline, flight_number, origin, origin_city, destination, destination_city, departure_date, departure_time, arrival_time, duration, stops, stops_text, cabin_class, price, currency, baggage, is_available, is_published)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, COALESCE($10, ''), COALESCE($11, 0), COALESCE($12, 'Non-stop'), COALESCE($13, 'economy'), $14, COALESCE($15, 'TZS'), COALESCE($16, '23kg checked'), COALESCE($17, TRUE), TRUE)
     RETURNING *`,
    [airline, flightNumber, origin, originCity, destination, destinationCity, departureDate, departureTime, arrivalTime, duration, stops, stopsText, cabinClass, price, currency, baggage, isAvailable]
  );
  res.status(201).json({ data: { ...fmt(rows[0]), ok: true } });
});

router.patch('/:id', requireAuth, requireRole('admin'), validate({ body: adminFlightPatchSchema }), async (req, res) => {
  const { id } = req.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw AppError.notFound('Flight not found');
  const updateFields = [];
  const params = [];
  for (const [key, column] of flightFields) {
    if (req.body[key] !== undefined) {
      params.push(req.body[key]);
      updateFields.push(`${column} = $${params.length}`);
    }
  }
  if (!updateFields.length) throw AppError.badRequest('No fields to update');
  params.push(id);
  const { rows } = await query(
    `UPDATE flights_searches SET ${updateFields.join(', ')} WHERE id = $${params.length} RETURNING *`,
    params
  );
  if (rows.length === 0) throw AppError.notFound('Flight not found');
  res.json({ data: { ...fmt(rows[0]), ok: true } });
});

router.delete('/:id', requireAuth, requireRole('admin'), async (req, res) => {
  const { id } = req.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw AppError.notFound('Flight not found');
  const { rowCount } = await query('DELETE FROM flights_searches WHERE id = $1', [id]);
  if (rowCount === 0) throw AppError.notFound('Flight not found');
  res.json({ data: { ok: true } });
});

module.exports = router;
