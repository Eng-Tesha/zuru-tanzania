const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../../config/db');
const AppError = require('../../utils/AppError');
const validate = require('../../middleware/validate');
const { requireAuth, requireRole } = require('../../middleware/auth');
const { paginationSchema, toOffset, pageMeta } = require('../../utils/pagination');
const { createBooking, cancelBooking, replaceTravellers } = require('./bookings.service');

const fmtTraveller = (t) => ({
  id: t.id,
  fullName: t.full_name,
  age: t.age,
  nationality: t.nationality,
  passportNumber: t.passport_number,
  isLead: t.is_lead,
});

const travellerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  age: z.number().int().min(1).max(129).optional(),
  nationality: z.string().trim().max(80).optional(),
  passportNumber: z.string().trim().max(40).optional(),
});

const createSchema = z.object({
  departureId: z.uuid(),
  seats: z.number().int().min(1).max(20),
  notes: z.string().trim().max(1000).optional(),
  // Resident vs non-resident pricing (Tanzanian park fees differ).
  travellerType: z.enum(['adult', 'child', 'resident', 'non_resident']).optional(),
  priceTierId: z.uuid().optional(),
  promoCode: z.string().trim().min(2).max(40).optional(),
  // Pay this much now; the booking confirms and the rest is settled later.
  depositTzs: z.number().positive().optional(),
  ages: z.array(z.number().int().min(1).max(129)).max(20).optional(),
  travellers: z.array(travellerSchema).max(20).optional(),
}).refine((v) => !v.travellers || v.travellers.length <= v.seats, {
  message: 'travellers cannot exceed seats',
  path: ['travellers'],
});

const listSchema = z.object({
  ...paginationSchema,
  status: z.enum(['pending', 'confirmed', 'cancelled', 'completed']).optional(),
});

const SELECT = `
  SELECT b.*, d.start_date, t.id AS tour_id, t.title AS tour_title, t.slug AS tour_slug, t.operator_id,
         u.name AS user_name, u.email AS user_email,
         COALESCE(pc.code, '') AS promo_code,
         (SELECT json_agg(json_build_object('id', pt.id, 'label', pt.label) ORDER BY pt.is_active DESC, pt.price_tzs)
            FROM tour_price_tiers pt WHERE pt.id = b.price_tier_id) AS price_tier,
         COALESCE((SELECT json_agg(json_build_object('id', tv.id, 'fullName', tv.full_name, 'age', tv.age,
                    'nationality', tv.nationality, 'passportNumber', tv.passport_number, 'isLead', tv.is_lead)
                    ORDER BY tv.is_lead DESC, tv.created_at)
                   FROM booking_travellers tv WHERE tv.booking_id = b.id), '[]'::json) AS travellers,
         COALESCE((SELECT json_agg(json_build_object('id', p.id, 'method', p.method, 'status', p.status,
                    'amountTzs', p.amount_tzs::float8, 'refundRef', p.refund_ref, 'createdAt', p.created_at)
                    ORDER BY p.created_at)
                   FROM payments p WHERE p.booking_id = b.id), '[]'::json) AS payments
  FROM bookings b
  JOIN tour_departures d ON d.id = b.departure_id
  JOIN tours t ON t.id = d.tour_id
  JOIN users u ON u.id = b.user_id
  LEFT JOIN promo_codes pc ON pc.id = b.promo_code_id`;

const amountDue = (b) => Math.max(
  0,
  Math.round((Number(b.total_tzs) - Number(b.discount_tzs || 0) - Number(b.amount_paid_tzs || 0)) * 100) / 100
);

const fmt = (b) => ({
  id: b.id, reference: b.reference, status: b.status, seats: b.seats,
  totalTzs: Number(b.total_tzs),
  discountTzs: Number(b.discount_tzs || 0),
  amountPaidTzs: Number(b.amount_paid_tzs || 0),
  amountDueTzs: amountDue(b),
  depositTzs: b.deposit_tzs == null ? null : Number(b.deposit_tzs),
  promoCode: b.promo_code || null,
  priceTier: b.price_tier?.[0] ?? null,
  notes: b.notes, startDate: b.start_date, createdAt: b.created_at,
  tour: { id: b.tour_id, title: b.tour_title, slug: b.tour_slug },
  customer: { id: b.user_id, name: b.user_name, email: b.user_email },
  travellers: b.travellers,
  payments: b.payments,
});

// Replaces the traveller manifest (names, ages, passport numbers). Refused once
// payment has been taken: the operator has priced and paid for a specific
// manifest, so changing it needs a booking amendment, not a silent overwrite.
router.put('/:id/travellers', requireAuth, validate({
  body: z.object({ travellers: z.array(travellerSchema).max(20) }),
}), async (req, res) => {
  const b = await loadBooking(req.params.id);
  if (!canView(req.user, b)) throw AppError.notFound('Booking not found');
  if (req.body.travellers.length > b.seats) {
    throw AppError.badRequest(`This booking has ${b.seats} seat(s) but ${req.body.travellers.length} traveller(s) were supplied`);
  }
  if (Number(b.amount_paid_tzs) > 0) {
    throw AppError.conflict('Travellers cannot be changed after payment; contact support to amend this booking');
  }
  const travellers = await replaceTravellers(b.id, req.body.travellers);
  res.json({ data: travellers.map(fmtTraveller) });
});

// Owner, admin, or the operator who owns the tour.
function canView(user, b) {
  return user.role === 'admin' || b.user_id === user.id || (user.role === 'operator' && b.operator_id === user.id);
}

async function loadBooking(id) {
  const { rows } = await query(`${SELECT} WHERE b.id = $1`, [id]);
  if (!rows[0]) throw AppError.notFound('Booking not found');
  return rows[0];
}

router.post('/', requireAuth, validate({ body: createSchema }), async (req, res) => {
  const booking = await createBooking({ userId: req.user.id, ...req.body });
  res.status(201).json({ data: fmt(await loadBooking(booking.id)) });
});

// My bookings
router.get('/mine', requireAuth, validate({ query: listSchema }), async (req, res) => {
  const params = [req.user.id];
  let where = 'WHERE b.user_id = $1';
  if (req.query.status) { params.push(req.query.status); where += ` AND b.status = $${params.length}`; }
  const { limit, offset } = toOffset(req.query);
  const total = Number((await query(`SELECT COUNT(*) FROM bookings b ${where}`, params)).rows[0].count);
  const { rows } = await query(
    `${SELECT} ${where} ORDER BY b.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );
  res.json({ data: rows.map(fmt), meta: pageMeta(req.query, total) });
});

// Bookings on tours I operate (operators) or all bookings (admin)
router.get('/managed', requireAuth, requireRole('admin', 'operator'), validate({ query: listSchema }), async (req, res) => {
  const params = [];
  const where = [];
  if (req.user.role === 'operator') { params.push(req.user.id); where.push(`t.operator_id = $${params.length}`); }
  if (req.query.status) { params.push(req.query.status); where.push(`b.status = $${params.length}`); }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const { limit, offset } = toOffset(req.query);
  const total = Number((await query(
    `SELECT COUNT(*) FROM bookings b JOIN tour_departures d ON d.id = b.departure_id
     JOIN tours t ON t.id = d.tour_id ${whereSql}`, params)).rows[0].count);
  const { rows } = await query(
    `${SELECT} ${whereSql} ORDER BY b.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );
  res.json({ data: rows.map(fmt), meta: pageMeta(req.query, total) });
});

router.get('/:id', requireAuth, async (req, res) => {
  const b = await loadBooking(req.params.id);
  if (!canView(req.user, b)) throw AppError.notFound('Booking not found');
  res.json({ data: fmt(b) });
});

router.post('/:id/cancel', requireAuth, async (req, res) => {
  const b = await loadBooking(req.params.id);
  if (!canView(req.user, b)) throw AppError.notFound('Booking not found');
  if (b.status === 'cancelled') throw AppError.conflict('Booking is already cancelled');
  if (b.status === 'completed') throw AppError.conflict('Completed bookings cannot be cancelled');
  if (new Date(b.start_date) <= new Date(new Date().toISOString().slice(0, 10)) && req.user.role === 'user') {
    throw AppError.badRequest('Cannot cancel on or after the departure date; contact support');
  }
  await cancelBooking(b.id, { reason: `Cancelled by ${req.user.role}` });

  // PAYMENT_REFUND_MODE=auto pushes the money back through the provider the moment
  // the booking is cancelled. Left on 'manual', cancellation only releases the seats
  // and ops pays out from the ledger - the safe default, because an automatic
  // reversal is hard to un-send.
  let refunds = null;
  if (process.env.PAYMENT_REFUND_MODE === 'auto') {
    const { refundBookingPayments } = require('../payments/payments.service');
    refunds = await refundBookingPayments(b.id, {
      reason: `Booking ${b.reference} cancelled`,
      requestedBy: req.user,
    });
    if (refunds.refunded.length) {
      require('../notifications/notifications.service')
        .enqueue('booking_refunded', { bookingId: b.id, refund: refunds.refunded[0] })
        .catch((err) => console.error('refund notification failed', err));
    }
  }

  const out = fmt(await loadBooking(b.id));
  res.json({
    data: out,
    ...(refunds
      ? {
        refunds: {
          refunded: refunds.refunded,
          // Surfaced rather than swallowed: these need manual attention.
          needsManualRefund: refunds.failed,
        },
      }
      : {}),
  });
});

// Operators/admins mark a trip as completed (enables reviews).
router.post('/:id/complete', requireAuth, requireRole('admin', 'operator'), async (req, res) => {
  const b = await loadBooking(req.params.id);
  if (!canView(req.user, b)) throw AppError.notFound('Booking not found');
  if (b.status !== 'confirmed') throw AppError.conflict('Only confirmed bookings can be completed');
  await query(`UPDATE bookings SET status = 'completed', updated_at = now() WHERE id = $1`, [b.id]);
  res.json({ data: fmt(await loadBooking(b.id)) });
});

module.exports = router;
