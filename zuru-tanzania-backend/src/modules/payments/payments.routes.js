const router = require('express').Router();
const crypto = require('crypto');
const { z } = require('zod');
const env = require('../../config/env');
const { query } = require('../../config/db');
const AppError = require('../../utils/AppError');
const validate = require('../../middleware/validate');
const { requireAuth, requireRole } = require('../../middleware/auth');
const { normalizeTzPhone } = require('../../utils/phone');
const { applyPaymentResult, refundPayment } = require('./payments.service');
const { providers, getProvider } = require('./providers');

const initiateSchema = z.object({
  bookingId: z.uuid(),
  method: z.enum(['mpesa', 'tigopesa', 'airtelmoney', 'halopesa']),
  phone: z.string().transform((v, ctx) => {
    const n = normalizeTzPhone(v);
    if (!n) ctx.addIssue({ code: 'custom', message: 'Invalid Tanzanian phone number' });
    return n;
  }),
});

const fmt = (p) => ({
  id: p.id, bookingId: p.booking_id, method: p.method, phone: p.phone,
  amountTzs: Number(p.amount_tzs), status: p.status, providerRef: p.provider_ref, createdAt: p.created_at,
  ...(p.refund_ref || p.refunded_at ? {
    refundRef: p.refund_ref,
    refundedAt: p.refunded_at,
    refundMode: p.refund_mode,
  } : {}),
  ...(p.refund_error ? { refundError: p.refund_error } : {}),
});

// Start a mobile-money payment for a pending booking.
router.post('/', requireAuth, validate({ body: initiateSchema }), async (req, res) => {
  const { bookingId, method, phone } = req.body;
  const b = (await query('SELECT * FROM bookings WHERE id = $1 AND user_id = $2', [bookingId, req.user.id])).rows[0];
  if (!b) throw AppError.notFound('Booking not found');
  if (b.status !== 'pending') throw AppError.conflict(`Booking is ${b.status}; payment not possible`);

  const open = await query(`SELECT 1 FROM payments WHERE booking_id = $1 AND status = 'pending'`, [bookingId]);
  if (open.rowCount) throw AppError.conflict('A payment is already awaiting confirmation for this booking');

  const provider = getProvider();
  const amountToPay = b.deposit_tzs != null ? Number(b.deposit_tzs) : Number(b.total_tzs);
  const ins = await query(
    `INSERT INTO payments (booking_id, provider, method, phone, amount_tzs) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [bookingId, provider.name, method, phone, amountToPay]
  );
  let payment = ins.rows[0];
  try {
    const result = await provider.initiate({ payment, booking: b, user: req.user });
    payment = (await query(
      `UPDATE payments SET provider_ref = $2, raw = $3, updated_at = now() WHERE id = $1 RETURNING *`,
      [payment.id, result.providerRef, JSON.stringify({ initiate: result })]
    )).rows[0];
    res.status(201).json({
      data: fmt(payment),
      message: result.message,
      // Present for selcom: hosted checkout page the customer must open to pay.
      ...(result.checkoutUrl ? { checkoutUrl: result.checkoutUrl } : {}),
    });
  } catch (err) {
    await query(`UPDATE payments SET status = 'failed', updated_at = now() WHERE id = $1`, [payment.id]);
    throw err;
  }
});

router.get('/booking/:bookingId', requireAuth, async (req, res) => {
  const { rows } = await query(
    `SELECT p.* FROM payments p JOIN bookings b ON b.id = p.booking_id
     WHERE p.booking_id = $1 AND (b.user_id = $2 OR $3 = 'admin') ORDER BY p.created_at DESC`,
    [req.params.bookingId, req.user.id, req.user.role]
  );
  res.json({ data: rows.map(fmt) });
});

// M-Pesa Daraja posts its stkCallback here (CallBackURL is registered as
// <PUBLIC_BASE_URL>/api/payments/callback/mpesa). It is NOT HMAC-signed, so the
// route is protected by a high-entropy secret in the URL path. The payload is
// mapped to the standard webhook format and replayed through the same
// applyPaymentResult path, so all idempotency/amount checks are shared.
router.post('/callback/mpesa/:token', async (req, res) => {
  if (!env.payments.mpesa.callbackSecret) throw AppError.notFound('Route not found');
  const a = Buffer.from(String(req.params.token));
  const b = Buffer.from(env.payments.mpesa.callbackSecret);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw AppError.notFound('Route not found');

  const mapped = require('./providers/mpesa-daraja').mapCallback(req.body);
  if (!mapped) return res.json({ ResultCode: 0, ResultDesc: 'Accepted' }); // not an stkCallback: accept, do nothing
  await applyPaymentResult({
    providerRef: mapped.providerRef,
    status: mapped.status,
    amountTzs: mapped.amountTzs,
  });
  // Always 200 quickly: non-2xx makes Safaricom retry, which we don't need since
  // applyPaymentResult is idempotent and the STK query endpoint is the fallback.
  return res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
});

// Pesapal IPN (API 3.0). The IPN carries NO payment status and NO signature -
// only OrderTrackingId / OrderMerchantReference / OrderNotificationType, as a POST
// body or query string (docs: SubmitOrderRequest, "IPN Details"). Authenticity is
// therefore established by querying Pesapal's own GetTransactionStatus with our
// credentials: a forged IPN can at worst trigger a status lookup for an order we
// created, never a status change. Response must be JSON with status 200 (ok) or
// 500 (received but not processed -> Pesapal retries).
router.post('/callback/pesapal', async (req, res) => {
  const params = { ...req.query, ...(req.body && typeof req.body === 'object' ? req.body : {}) };
  const trackingId = String(params.OrderTrackingId || params.orderTrackingId || '');
  const notifType = params.OrderNotificationType || params.orderNotificationType || 'IPNCHANGE';
  const merchantRef = params.OrderMerchantReference || params.orderMerchantReference || null;
  if (!trackingId) throw AppError.badRequest('Missing OrderTrackingId');

  const ack = (status) => ({
    orderNotificationType: notifType,
    orderTrackingId: trackingId,
    orderMerchantReference: merchantRef,
    status,
  });

  let result;
  try {
    result = await providers.pesapal.query({ providerRef: trackingId });
  } catch (err) {
    // Transient (gateway/auth/network): tell Pesapal to retry instead of dropping it.
    return res.status(500).json(ack(500));
  }
  if (result) {
    await applyPaymentResult({
      providerRef: trackingId,
      status: result.status,
      amountTzs: result.amountTzs,
      meta: { pesapal: result.raw },
    });
  }
  // Unknown order or still unpaid: ack anyway (retrying would add nothing;
  // POST /payments/:id/refresh is the reconciliation path).
  return res.json(ack(200));
});

// Generic provider callback. The body must be signed: x-signature = hex HMAC-SHA256(rawBody, PAYMENT_WEBHOOK_SECRET).
const webhookSchema = z.object({
  providerRef: z.string().min(3),
  status: z.enum(['successful', 'failed']),
  amountTzs: z.number().optional(),
});

router.post('/webhook', async (req, res) => {
  const sig = String(req.headers['x-signature'] || '');
  const expected = crypto.createHmac('sha256', env.payments.webhookSecret).update(req.rawBody || '').digest('hex');
  const a = Buffer.from(sig);
  const e = Buffer.from(expected);
  if (a.length !== e.length || !crypto.timingSafeEqual(a, e)) throw AppError.unauthorized('Invalid signature');

  const parsed = webhookSchema.safeParse(req.body);
  if (!parsed.success) throw AppError.badRequest('Invalid webhook payload');
  const { payment } = await applyPaymentResult(parsed.data);
  if (!payment) throw AppError.notFound('Unknown payment reference');
  res.json({ received: true, status: payment.status });
});

// Selcom checkout callback. Selcom signs the payload itself (see
// providers/selcom.js verifyCallback): Digest = base64(HMAC-SHA256(
// "timestamp=<ts>&<field>=<value>...", SELCOM_API_SECRET)) over Signed-Fields.
// Note: Selcom's webhook only fires on successful transactions - failures and
// cancellations surface through POST /payments/:id/refresh instead.
const selcomCallbackSchema = z.object({
  order_id: z.string().min(3),
  payment_status: z.string().min(1),
  result: z.string().optional(),
  resultcode: z.string().optional(),
  reference: z.string().optional(),
  transid: z.string().optional(),
  channel: z.string().optional(),
  amount: z.union([z.string(), z.number()]).optional(),
  phone: z.string().optional(),
});

router.post('/callback/selcom', async (req, res) => {
  const payload = providers.selcom.verifyCallback(req.headers, req.body);
  const parsed = selcomCallbackSchema.safeParse(payload);
  if (!parsed.success) throw AppError.badRequest('Invalid Selcom callback payload');
  const d = parsed.data;

  const state = String(d.payment_status).toUpperCase();
  const amount = d.amount !== undefined ? Number(d.amount) : NaN;
  let status;
  if (state.startsWith('COMPLET') && String(d.result).toUpperCase() !== 'FAIL') status = 'successful';
  else if (d.result === 'FAIL' || /CANCEL|REJECT|FAIL/.test(state)) status = 'failed';
  else return res.json({ received: true, status: 'pending' }); // PENDING/INPROGRESS: ack, no-op

  const { payment } = await applyPaymentResult({
    providerRef: d.order_id,
    status,
    amountTzs: Number.isFinite(amount) ? amount : undefined,
  });
  if (!payment) throw AppError.notFound('Unknown payment reference');

  // Keep Selcom's identifiers for reconciliation (idempotent on webhook replays).
  await query(
    `UPDATE payments SET raw = COALESCE(raw, '{}'::jsonb) || $2::jsonb WHERE id = $1`,
    [payment.id, JSON.stringify({
      selcom_transid: d.transid ?? null,
      selcom_reference: d.reference ?? null,
      selcom_channel: d.channel ?? null,
      selcom_payment_status: d.payment_status,
    })]
  );
  res.json({ received: true, status: payment.status });
});

// Reconciliation endpoint: if the async callback was lost (deploy, network blip),
// ask the provider directly for the status of a still-pending payment. Owner or admin only.
router.post('/:id/refresh', requireAuth, async (req, res) => {
  const p = (await query(
    `SELECT p.* FROM payments p JOIN bookings b ON b.id = p.booking_id
     WHERE p.id = $1 AND (b.user_id = $2 OR $3 = 'admin')`, [req.params.id, req.user.id, req.user.role]
  )).rows[0];
  if (!p) throw AppError.notFound('Payment not found');
  const provider = providers[p.provider];
  // Providers expose either queryStatus(ref) (mpesa-daraja) or query({providerRef}) (selcom).
  const hasQuery = provider && (typeof provider.queryStatus === 'function' || typeof provider.query === 'function');
  if (!hasQuery) throw AppError.badRequest('Refresh is not available for this payment provider');
  if (p.status !== 'pending') return res.json({ data: fmt(p), message: 'Payment already final' });
  if (!p.provider_ref) throw AppError.conflict('Payment has no provider reference to query');

  const result = typeof provider.queryStatus === 'function'
    ? await provider.queryStatus(p.provider_ref)
    : await provider.query({ providerRef: p.provider_ref });
  // null (selcom: still pending) or status: 'pending' both mean "no news".
  if (!result || result.status === 'pending') return res.json({ data: fmt(p), message: 'Still pending with the provider' });

  const { payment } = await applyPaymentResult({
    providerRef: p.provider_ref,
    status: result.status,
    amountTzs: result.amountTzs,
    meta: result.raw ? { query: result.raw } : undefined,
  });
  if (!payment) throw AppError.notFound('Unknown payment reference');
  res.json({ data: fmt(payment) });
});

// Refunds a settled payment back to the customer through the provider.
// Admin, or the operator whose tour this payment belongs to. Idempotent: a second
// call reports the existing refund instead of sending a second reversal (Pesapal
// allows only one per payment).
router.post('/:id/refund', requireAuth, requireRole('admin', 'operator'), validate({
  body: z.object({ reason: z.string().trim().max(200).optional() }),
}), async (req, res) => {
  const p = (await query(
    `SELECT p.*, t.operator_id
     FROM payments p
     JOIN bookings b ON b.id = p.booking_id
     JOIN tour_departures d ON d.id = b.departure_id
     JOIN tours t ON t.id = d.tour_id
     WHERE p.id = $1`, [req.params.id]
  )).rows[0];
  if (!p) throw AppError.notFound('Payment not found');
  if (req.user.role === 'operator' && p.operator_id !== req.user.id) {
    throw AppError.notFound('Payment not found');
  }

  const out = await refundPayment(p.id, { reason: req.body.reason, requestedBy: req.user });
  res.json({
    data: fmt(out.payment),
    message: out.message,
    ...(out.alreadyRefunded ? { alreadyRefunded: true } : {}),
  });
});

// Dev-only helper to simulate the provider confirming a payment.
router.post('/:id/mock-complete', requireAuth, validate({
  body: z.object({ success: z.boolean().default(true) }),
}), async (req, res) => {
  if (env.isProd || env.payments.provider !== 'mock') throw AppError.notFound('Route not found');
  const p = (await query(
    `SELECT p.* FROM payments p JOIN bookings b ON b.id = p.booking_id
     WHERE p.id = $1 AND (b.user_id = $2 OR $3 = 'admin')`, [req.params.id, req.user.id, req.user.role]
  )).rows[0];
  if (!p) throw AppError.notFound('Payment not found');
  const { payment } = await applyPaymentResult({
    providerRef: p.provider_ref,
    status: req.body.success ? 'successful' : 'failed',
    amountTzs: Number(p.amount_tzs),
  });
  res.json({ data: fmt(payment) });
});

module.exports = router;
