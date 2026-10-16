const { withTransaction, query } = require('../../config/db');
const AppError = require('../../utils/AppError');
const { getProvider } = require('./providers');
const { enqueue } = require('../notifications/notifications.service');

const num = (n) => Number(n || 0);

// Applies a provider result to a payment exactly once. Safe to call repeatedly (webhook retries).
// `meta` is merged into payments.raw (e.g. provider receipt/transid). Returns { payment, changed }.
async function applyPaymentResult({ providerRef, status, amountTzs, meta }) {
  const metaJson = JSON.stringify(meta && Object.keys(meta).length ? meta : {});
  const out = await withTransaction(async (c) => {
    const { rows } = await c.query('SELECT * FROM payments WHERE provider_ref = $1 FOR UPDATE', [providerRef]);
    const p = rows[0];
    if (!p) return { payment: null, changed: false };
    if (p.status !== 'pending') return { payment: p, changed: false };

    if (status === 'failed') {
      const r = await c.query(
        `UPDATE payments SET status = 'failed', updated_at = now(),
           raw = COALESCE(raw, '{}'::jsonb) || $2::jsonb
         WHERE id = $1 RETURNING *`, [p.id, metaJson]);
      return { payment: r.rows[0], bookingId: p.booking_id, changed: true };
    }

    // Success path: amount must match what we asked for.
    if (amountTzs !== undefined && Number(amountTzs) !== Number(p.amount_tzs)) {
      const r = await c.query(
        `UPDATE payments SET status = 'failed', updated_at = now(),
           raw = COALESCE(raw, '{}'::jsonb) || jsonb_build_object('error', 'amount_mismatch', 'received', $2::numeric) || $3::jsonb
         WHERE id = $1 RETURNING *`, [p.id, amountTzs, metaJson]);
      return { payment: r.rows[0], bookingId: p.booking_id, changed: true };
    }

    const b = (await c.query('SELECT * FROM bookings WHERE id = $1 FOR UPDATE', [p.booking_id])).rows[0];
    if (b.status === 'pending' || b.status === 'confirmed') {
      // Deposit/partial payments: credit this payment, then confirm only once the
      // booking is actually covered (deposit_tzs when set, else the full due amount).
      const r = await c.query(
        `UPDATE payments SET status = 'successful', updated_at = now(),
           raw = COALESCE(raw, '{}'::jsonb) || $2::jsonb
         WHERE id = $1 RETURNING *`, [p.id, metaJson]);
      const paid = await c.query(
        `UPDATE bookings
         SET amount_paid_tzs = amount_paid_tzs + $2,
             status = CASE WHEN amount_paid_tzs + $2 >= COALESCE(deposit_tzs, total_tzs - discount_tzs)
                           THEN 'confirmed' ELSE status END,
             updated_at = now()
         WHERE id = $1 RETURNING *`, [b.id, p.amount_tzs]);
      const operator = (await c.query(
        `SELECT u.email FROM tour_departures d
         JOIN tours t ON t.id = d.tour_id LEFT JOIN users u ON u.id = t.operator_id
         WHERE d.id = $1`, [b.departure_id]
      )).rows[0];
      return {
        payment: r.rows[0],
        booking: paid.rows[0],
        bookingId: b.id,
        operatorEmail: operator?.email || null,
        changed: true,
      };
    }
    // Paid after the booking was cancelled/expired: money is in, seats are gone -> flag for refund.
    const r = await c.query(
      `UPDATE payments SET status = 'refunded', updated_at = now(), refunded_at = now(),
         raw = COALESCE(raw, '{}'::jsonb) || jsonb_build_object('note', 'paid after booking ' || $2::text) || $3::jsonb
       WHERE id = $1 RETURNING *`, [p.id, b.status, metaJson]);
    return { payment: r.rows[0], bookingId: p.booking_id, changed: true };
  });

  // Notifications are queued AFTER the transaction commits. Queueing inside would
  // read uncommitted rows on a different pool connection, and a mail failure must
  // never roll back a payment that already went through.
  if (out.changed && out.payment?.status === 'successful' && out.bookingId) {
    try {
      await enqueue('payment_received', { bookingId: out.bookingId, paymentId: out.payment.id });
      if (out.booking?.status === 'confirmed') {
        await enqueue('booking_confirmed', { bookingId: out.bookingId });
        if (out.operatorEmail) {
          await enqueue('operator_new_booking', { bookingId: out.bookingId, recipient: out.operatorEmail });
        }
      }
    } catch (err) {
      // Swallowed on purpose: a notification problem must not turn a successful
      // payment into a non-2xx webhook response and trigger a provider retry storm.
      console.error('failed to queue payment notifications', err);
    }
  }
  return out;
}

// ---- Refunds ----
//
// Moves real money back to the customer through the provider. The guard below is
// mandatory, not defensive: Pesapal permits exactly ONE refund per payment, so a
// second request would be rejected by the gateway and our ledger would disagree
// with theirs. Returning the existing refund instead keeps retries idempotent.

async function refundPayment(paymentId, { reason, requestedBy, mode = 'manual' } = {}) {
  const { rows } = await query(
    `SELECT p.*, b.reference AS booking_reference, u.name AS user_name, u.email AS user_email
     FROM payments p
     JOIN bookings b ON b.id = p.booking_id
     JOIN users u ON u.id = b.user_id
     WHERE p.id = $1`, [paymentId]
  );
  const p = rows[0];
  if (!p) throw AppError.notFound('Payment not found');
  if (p.status === 'refunded' || p.refund_ref) {
    return { payment: p, alreadyRefunded: true, message: 'This payment has already been refunded' };
  }
  if (p.status !== 'successful') {
    throw AppError.conflict(`Only a successful payment can be refunded (this one is ${p.status})`);
  }

  const provider = getProvider(p.provider);
  if (typeof provider.refund !== 'function') {
    // Not something the gateway can do: leave the ledger untouched and tell ops to pay out.
    throw AppError.badRequest(
      `${p.provider} does not support automated refunds; this payment stays flagged for a manual refund`
    );
  }

  let result;
  try {
    result = await provider.refund({
      payment: p,
      user: { name: p.user_name, email: p.user_email },
      reason: reason || `Booking ${p.booking_reference} cancelled`,
      requestedBy,
    });
  } catch (err) {
    // Record the failure but keep status='successful': the money is still ours and
    // the booking is already cancelled, so this one needs a human either way.
    await query(
      'UPDATE payments SET refund_error = $2, updated_at = now() WHERE id = $1',
      [p.id, String(err.message).slice(0, 500)]
    );
    throw err;
  }

  const updated = await query(
    `UPDATE payments
     SET status = 'refunded', refund_ref = $2, refunded_at = now(),
         refund_mode = $3, refund_error = NULL, updated_at = now(),
         raw = COALESCE(raw, '{}'::jsonb) || jsonb_build_object('refund', $4::jsonb)
     WHERE id = $1 AND status = 'successful' RETURNING *`,
    [p.id, result.providerRef || null, mode, JSON.stringify(result.raw || { message: result.message })]
  );
  return { payment: updated.rows[0], alreadyRefunded: false, message: result.message };
}

// Refunds every successful payment on a cancelled booking. Failures are collected
// rather than thrown: one bad gateway response must not strand the other refunds.
async function refundBookingPayments(bookingId, { reason, requestedBy } = {}) {
  const { rows } = await query(
    `SELECT id FROM payments WHERE booking_id = $1 AND status = 'successful' ORDER BY created_at`,
    [bookingId]
  );
  const refunded = [];
  const failed = [];
  for (const r of rows) {
    try {
      // 'auto': this ran off the back of a cancellation, not a human clicking refund.
      const out = await refundPayment(r.id, { reason, requestedBy, mode: 'auto' });
      refunded.push({
        id: out.payment.id,
        refundRef: out.payment.refund_ref,
        amountTzs: num(out.payment.amount_tzs),
        method: out.payment.method,
        already: !!out.alreadyRefunded,
      });
    } catch (err) {
      failed.push({ id: r.id, error: err.message });
    }
  }
  return { refunded, failed };
}

module.exports = { applyPaymentResult, refundPayment, refundBookingPayments };