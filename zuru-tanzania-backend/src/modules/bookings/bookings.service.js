const crypto = require('crypto');
const { withTransaction, query } = require('../../config/db');
const AppError = require('../../utils/AppError');
const { resolveUnitPrice, resolvePromo, computeTotals } = require('./pricing.service');
const { enqueue } = require('../notifications/notifications.service');

const PENDING_TTL_MINUTES = 30;

function makeReference() {
  // 8 chars from an unambiguous alphabet, e.g. ZR-7K4PQ2XM
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(8);
  let out = '';
  for (let i = 0; i < 8; i++) out += alphabet[bytes[i] % alphabet.length];
  return `ZR-${out}`;
}

// Atomically reserves seats. The conditional UPDATE is the concurrency guard:
// two simultaneous requests cannot both pass the capacity check.
async function createBooking({
  userId, departureId, seats, notes,
  travellerType, ages, priceTierId, promoCode, depositTzs, travellers,
}) {
  const created = await withTransaction(async (c) => {
    const dep = await c.query(
      `UPDATE tour_departures d SET booked_seats = d.booked_seats + $2
       FROM tours t
       WHERE d.id = $1 AND t.id = d.tour_id AND t.is_published
         AND d.start_date >= CURRENT_DATE AND d.booked_seats + $2 <= d.capacity
       RETURNING d.id, d.price_override, t.id AS tour_id, t.price_tzs`,
      [departureId, seats]
    );
    if (!dep.rows[0]) {
      const why = await c.query(
        `SELECT d.start_date, d.capacity, d.booked_seats, t.is_published
         FROM tour_departures d JOIN tours t ON t.id = d.tour_id WHERE d.id = $1`, [departureId]
      );
      const r = why.rows[0];
      if (!r || !r.is_published) throw AppError.notFound('Departure not found');
      if (new Date(r.start_date) < new Date(new Date().toISOString().slice(0, 10))) {
        throw AppError.badRequest('This departure has already started');
      }
      throw AppError.conflict(`Only ${r.capacity - r.booked_seats} seat(s) left on this departure`);
    }
    const departure = dep.rows[0];

    const tierRows = await c.query(
      'SELECT * FROM tour_price_tiers WHERE tour_id = $1 AND is_active',
      [departure.tour_id]
    );
    const travellerAges = ages ?? (travellers || []).map((t) => t.age ?? null);
    const { unitTzs, tierId } = resolveUnitPrice({
      departure, tiers: tierRows.rows, priceTierId, travellerType, ages: travellerAges,
    });

    const { subtotal } = computeTotals({ unitTzs, seats });
    const { promo, discountTzs } = await resolvePromo(c, { code: promoCode, subtotal });
    const totals = computeTotals({ unitTzs, seats, discountTzs, depositTzs });

    for (let attempt = 0; ; attempt++) {
      try {
        // Savepoint so a reference collision doesn't abort the whole transaction.
        await c.query('SAVEPOINT ins');
        const { rows } = await c.query(
          `INSERT INTO bookings (reference, user_id, departure_id, seats, total_tzs, notes,
             price_tier_id, promo_code_id, discount_tzs, deposit_tzs)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
          [makeReference(), userId, departureId, seats, totals.subtotal, notes ?? null,
            tierId, promo?.id ?? null, totals.discountTzs, depositTzs ?? null]
        );
        const booking = rows[0];

        if (travellers && travellers.length) {
          // Mark the manifest exactly once at insert time; the constraint
          // trigger checks the count against seats at COMMIT.
          await c.query(
            `INSERT INTO booking_travellers (booking_id, full_name, age, nationality, passport_number, is_lead)
             SELECT $1, x.full_name, x.age, x.nationality, x.passport_number,
                    COALESCE(x.is_lead, t.ord = 1)
             FROM jsonb_to_recordset($2::jsonb)
                  AS t(ord int, full_name text, age int, nationality text, passport_number text, is_lead boolean)
             ORDER BY t.ord`,
            [booking.id, JSON.stringify(travellers.map((t, i) => ({ ord: i + 1, ...t })))]
          );
        }
        if (promo) {
          await c.query('UPDATE promo_codes SET redemptions = redemptions + 1 WHERE id = $1', [promo.id]);
        }
        return { ...booking, ...totals };
      } catch (e) {
        await c.query('ROLLBACK TO SAVEPOINT ins');
        if (e.code === '23505' && attempt < 3) continue;
        throw e;
      }
    }
  });

  // Queued after commit so a mail failure cannot fail the booking, and so the
  // outbox row can only exist for a booking that really exists.
  enqueue('booking_created', { bookingId: created.id })
    .catch((err) => console.error('booking_created notification failed', err));
  return created;
}

// Cancels a booking and releases its seats. Idempotent: only acts on pending/confirmed bookings.
//
// Note what it does NOT do: successful payments are left alone. Marking them
// 'refunded' here would assert the money has moved when it has not, and would
// make refundPayment() treat them as already settled. Only the gateway can settle
// them, so they stay 'successful' and stay visible to ops as awaiting a refund.
async function cancelBooking(bookingId, { reason } = {}) {
  const b = await withTransaction(async (c) => {
    const { rows } = await c.query(
      `UPDATE bookings SET status = 'cancelled', updated_at = now(),
         notes = CASE WHEN $2::text IS NULL THEN notes ELSE COALESCE(notes || E'\\n', '') || $2 END
       WHERE id = $1 AND status IN ('pending','confirmed') RETURNING *`,
      [bookingId, reason ?? null]
    );
    const b = rows[0];
    if (!b) return null;
    await c.query('UPDATE tour_departures SET booked_seats = booked_seats - $2 WHERE id = $1', [b.departure_id, b.seats]);
    // Abandoned attempts are dead, not paid: safe to close them out here.
    await c.query(`UPDATE payments SET status = 'failed', updated_at = now()
                   WHERE booking_id = $1 AND status = 'pending'`, [b.id]);
    return b;
  });

  // After the commit, so the outbox row cannot resurrect a rolled-back booking.
  if (b) {
    enqueue('booking_cancelled', { bookingId }).catch((err) => console.error('cancel notification failed', err));
  }
  return b;
}

// Frees seats held by unpaid bookings older than the TTL.
//
// Bookings with a successful payment are deliberately excluded: a deposit means
// real money has been taken, so they must be settled by an operator (or refunded
// deliberately), never silently dropped by a timer.
async function expireStaleBookings() {
  const { rows } = await query(
    `SELECT b.id FROM bookings b
     WHERE b.status = 'pending'
       AND b.created_at < now() - ($1 || ' minutes')::interval
       AND NOT EXISTS (SELECT 1 FROM payments p WHERE p.booking_id = b.id AND p.status = 'successful')`,
    [String(PENDING_TTL_MINUTES)]
  );
  let n = 0;
  for (const r of rows) {
    if (await cancelBooking(r.id, { reason: 'Expired: payment not completed in time' })) n++;
  }
  return n;
}

// ---- Traveller manifest ----

async function listTravellers(bookingId) {
  const { rows } = await query(
    `SELECT id, full_name, age, nationality, passport_number, is_lead, created_at
     FROM booking_travellers WHERE booking_id = $1 ORDER BY is_lead DESC, created_at`,
    [bookingId]
  );
  return rows;
}

// Replaces the whole manifest. The DEFERRABLE constraint trigger rejects a
// manifest larger than the seat count when the transaction commits, so the
// delete+insert stays consistent without a second round trip.
async function replaceTravellers(bookingId, travellers) {
  return withTransaction(async (c) => {
    const { rows: b } = await c.query('SELECT seats FROM bookings WHERE id = $1', [bookingId]);
    if (!b[0]) throw AppError.notFound('Booking not found');
    await c.query('DELETE FROM booking_travellers WHERE booking_id = $1', [bookingId]);
    if (travellers.length) {
      await c.query(
        `INSERT INTO booking_travellers (booking_id, full_name, age, nationality, passport_number, is_lead)
         SELECT $1, x.full_name, x.age, x.nationality, x.passport_number, COALESCE(x.is_lead, t.ord = 1)
         FROM jsonb_to_recordset($2::jsonb)
              AS t(ord int, full_name text, age int, nationality text, passport_number text, is_lead boolean)
         ORDER BY t.ord`,
        [bookingId, JSON.stringify(travellers.map((t, i) => ({ ord: i + 1, ...t })))]
      );
    }
    return listTravellers(bookingId);
  });
}

// What the customer still owes: the discounted total, minus what is already paid.
function amountDue(booking) {
  const due = Number(booking.total_tzs) - Number(booking.discount_tzs || 0);
  return Math.max(0, Math.round((due - Number(booking.amount_paid_tzs || 0)) * 100) / 100);
}

module.exports = {
  createBooking, cancelBooking, expireStaleBookings,
  listTravellers, replaceTravellers, amountDue,
  PENDING_TTL_MINUTES,
};
