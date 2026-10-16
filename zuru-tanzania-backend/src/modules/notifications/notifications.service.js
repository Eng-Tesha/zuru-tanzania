const { query } = require('../../config/db');
const { send, linkBase } = require('../../utils/mailer');

// Notification outbox. Booking/payment events are INSERTed here inside the same
// transaction as the event, then delivered by `npm run notify` (or the in-process
// kick below). Two consequences that matter:
//
//   - A mail outage can never fail a booking: the row is queued regardless.
//   - UNIQUE (event, booking_id, payment_id) makes enqueueing idempotent, so a
//     retried webhook cannot produce a second "payment received" email.
//
// NOTIFICATIONS_INLINE=true delivers immediately after enqueue; otherwise the
// worker is the only sender. Either way delivery goes through the same rows.

const tzs = (n) => Number(n || 0).toLocaleString('en-TZ');

const TEMPLATES = {
  booking_created: {
    subject: 'Booking {reference} received - Zuru Tanzania',
    text: ({ booking }) => `Hi ${booking.customerName},

We have your booking for ${booking.tourTitle} on ${booking.startDate}.

  Reference:  ${booking.reference}
  Seats:      ${booking.seats}
  Total:      ${tzs(booking.totalTzs)} TZS${booking.discountTzs ? `
  Discount:  -${tzs(booking.discountTzs)} TZS (${booking.promoCode || 'promo'})` : ''}
  Amount due: ${tzs(booking.amountDueTzs)} TZS${booking.depositTzs ? ` (deposit of ${tzs(booking.depositTzs)} TZS settles the booking)` : ''}

Complete the payment to confirm your seats. Seats are held for 30 minutes.

View your booking: ${linkBase()}/bookings/${booking.id}`,
  },

  booking_confirmed: {
    subject: 'Booking {reference} confirmed - Zuru Tanzania',
    text: ({ booking }) => `Hi ${booking.customerName},

Your payment cleared and your seats on ${booking.tourTitle} (${booking.startDate}) are confirmed.

  Reference: ${booking.reference}
  Paid:     ${tzs(booking.amountPaidTzs)} TZS

Have a great trip.

View your booking: ${linkBase()}/bookings/${booking.id}`,
  },

  payment_received: {
    subject: 'Payment receipt for {reference} - Zuru Tanzania',
    text: ({ booking, payment }) => `Hi ${booking.customerName},

We received your payment of ${tzs(payment.amountTzs)} TZS by ${payment.methodLabel} for booking ${booking.reference}.

  Payment ref: ${payment.providerRef || payment.id}
  Still due:   ${tzs(booking.amountDueTzs)} TZS

Thank you for travelling with Zuru Tanzania.

View your booking: ${linkBase()}/bookings/${booking.id}`,
  },

  booking_cancelled: {
    subject: 'Booking {reference} cancelled - Zuru Tanzania',
    text: ({ booking, refund }) => `Hi ${booking.customerName},

Booking ${booking.reference} (${booking.tourTitle}) has been cancelled and your seats released.

${refund?.amountTzs
    ? `A refund of ${tzs(refund.amountTzs)} TZS has been requested${refund.pending
        ? ' and is awaiting provider processing. Funds normally return within a few business days.'
        : '.'}`
    : 'No payment had been taken for this booking.'}

Book another trip: ${linkBase()}/tours`,
  },

  booking_refunded: {
    subject: 'Refund processed for {reference} - Zuru Tanzania',
    text: ({ booking, refund }) => `Hi ${booking.customerName},

A refund of ${tzs(refund?.amountTzs)} TZS for booking ${booking.reference} has been sent back to your ${refund?.methodLabel || 'payment method'}.

Reference for the refund: ${refund?.refundRef || 'pending'}

It can take a few business days to appear on your statement depending on your provider.`,
  },

  operator_new_booking: {
    subject: 'New booking {reference} on {tourTitle}',
    text: ({ booking }) => `A new booking has been placed for your tour "${booking.tourTitle}".

  Reference:  ${booking.reference}
  Start date: ${booking.startDate}
  Seats:      ${booking.seats}
  Value:      ${tzs(booking.amountDueTzs)} TZS
  Status:     ${booking.status}

Travellers:
${(booking.travellers || []).map((t) => `  - ${t.fullName}${t.age ? ` (${t.age})` : ''}${t.nationality ? `, ${t.nationality}` : ''}`).join('\n') || '  (not supplied yet)'}

Open it: ${linkBase()}/operator/bookings/${booking.id}`,
  },
};

const METHOD_LABELS = {
  mpesa: 'M-Pesa', tigopesa: 'Tigo Pesa', airtelmoney: 'Airtel Money', halopesa: 'HaloPesa',
};

// Loads everything a template needs, straight from the DB, so callers only pass ids.
async function loadContext({ bookingId, paymentId }) {
  const { rows } = await query(
    `SELECT b.id, b.reference, b.status, b.seats, b.total_tzs, b.discount_tzs, b.deposit_tzs,
            b.amount_paid_tzs, b.promo_code_id, d.start_date, t.title AS tour_title, t.operator_id,
            u.id AS user_id, u.name AS customer_name, u.email AS customer_email
     FROM bookings b
     JOIN tour_departures d ON d.id = b.departure_id
     JOIN tours t ON t.id = d.tour_id
     JOIN users u ON u.id = b.user_id
     WHERE b.id = $1`,
    [bookingId]
  );
  const b = rows[0];
  if (!b) return null;

  const discountTzs = Number(b.discount_tzs || 0);
  const booking = {
    id: b.id,
    userId: b.user_id,
    reference: b.reference,
    status: b.status,
    seats: b.seats,
    startDate: b.start_date,
    tourTitle: b.tour_title,
    operatorId: b.operator_id,
    totalTzs: Number(b.total_tzs),
    discountTzs,
    depositTzs: b.deposit_tzs == null ? null : Number(b.deposit_tzs),
    amountPaidTzs: Number(b.amount_paid_tzs || 0),
    promoCode: b.promo_code_id ? (await query('SELECT code FROM promo_codes WHERE id = $1', [b.promo_code_id])).rows[0]?.code : null,
    customerName: (b.customer_name || '').split(' ')[0],
    customerEmail: b.customer_email,
    amountDueTzs: Math.max(0, Number(b.total_tzs) - discountTzs - Number(b.amount_paid_tzs || 0)),
    travellers: (await query(
      `SELECT full_name, age, nationality FROM booking_travellers
       WHERE booking_id = $1 ORDER BY is_lead DESC, created_at`, [bookingId]
    )).rows.map((t) => ({ fullName: t.full_name, age: t.age, nationality: t.nationality })),
  };

  let payment = null;
  if (paymentId) {
    const p = (await query('SELECT * FROM payments WHERE id = $1', [paymentId])).rows[0];
    if (p) {
      payment = {
        id: p.id,
        amountTzs: Number(p.amount_tzs),
        method: p.method,
        methodLabel: METHOD_LABELS[p.method] || p.method,
        status: p.status,
        providerRef: p.provider_ref,
        refundRef: p.refund_ref,
      };
    }
  }
  return { booking, payment };
}

// Queues a notification. Safe to call more than once for the same
// (event, booking, payment): the unique index makes the second insert a no-op.
async function enqueue(event, { bookingId, paymentId = null, channel = 'email', recipient, refund = null }) {
  const tpl = TEMPLATES[event];
  if (!tpl) throw new Error(`Unknown notification event: ${event}`);
  const ctx = await loadContext({ bookingId, paymentId });
  if (!ctx) return null;

  const { booking, payment } = ctx;
  const to = recipient || (channel === 'sms' ? null : booking.customerEmail);
  if (!to) return null;

  const data = {
    booking,
    payment,
    refund: refund && {
      amountTzs: Number(refund.amountTzs || 0),
      refundRef: refund.refundRef || null,
      methodLabel: refund.methodLabel || payment?.methodLabel || null,
      pending: !!refund.pending,
    },
  };
  const fill = (s) => s.replace(/\{(\w+)\}/g, (_m, k) => String(data.booking[k] ?? data[k] ?? ''));
  const subject = fill(tpl.subject);
  const body = fill(tpl.text(data));

  const { rows } = await query(
    `INSERT INTO notifications (user_id, event, booking_id, payment_id, channel, recipient, subject, body)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT (event, booking_id, payment_id) DO UPDATE SET recipient = EXCLUDED.recipient
     RETURNING *`,
    [booking.userId, event, bookingId, paymentId, channel, to, subject, body]
  );
  return rows[0];
}

// Delivers queued notifications. Returns counts; failures are recorded and retried
// (up to MAX_ATTEMPTS) rather than thrown, because a bad address must not wedge
// the queue.
const MAX_ATTEMPTS = 5;

async function drain(limit = 50) {
  const { rows } = await query(
    `UPDATE notifications SET status = 'queued', attempts = attempts + 1
     WHERE id IN (
       SELECT id FROM notifications
       WHERE status = 'queued' OR (status = 'failed' AND attempts < $2)
       ORDER BY created_at LIMIT $1 FOR UPDATE SKIP LOCKED
     )
     RETURNING *`,
    [limit, MAX_ATTEMPTS]
  );

  let sent = 0;
  let failed = 0;
  for (const n of rows) {
    const res = await send({ to: n.recipient, subject: n.subject, text: n.body });
    if (res.ok) {
      await query(`UPDATE notifications SET status = 'sent', sent_at = now(), last_error = NULL WHERE id = $1`, [n.id]);
      sent++;
    } else {
      await query(`UPDATE notifications SET status = 'failed', last_error = $2 WHERE id = $1`, [n.id, String(res.error).slice(0, 500)]);
      failed++;
    }
  }
  return { processed: rows.length, sent, failed };
}

module.exports = { enqueue, drain, loadContext, MAX_ATTEMPTS, METHOD_LABELS };