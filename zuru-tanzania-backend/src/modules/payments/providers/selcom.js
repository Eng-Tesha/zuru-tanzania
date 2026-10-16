const crypto = require('crypto');
const env = require('../../../config/env');
const AppError = require('../../../utils/AppError');

// Selcom payment gateway adapter (Checkout API).
// Docs: https://developers.selcommobile.com/ - Authentication + Checkout API sections.
//
// initiate() flow:
//   1. POST /v1/checkout/create-order-minimal - wallet-only order for the booking amount
//   2. POST /v1/checkout/wallet-payment      - USSD push to the payer's phone
//   3. Selcom later POSTs a signed payload to /api/payments/callback/selcom
//      (verified by verifyCallback), which payments.routes.js maps to
//      { providerRef, status, amountTzs } for applyPaymentResult().
//
// query() backs POST /payments/:id/refresh: the Selcom webhook only fires on successful
// transactions, so failures/cancellations are picked up via GET /v1/checkout/order-status
// (docs also prescribe querying for INPROGRESS/AMBIGUOUS results).
//
// Request signing mirrors Selcom's official client (npm: selcom-apigw-client):
//   Authorization: SELCOM <base64(apiKey)>
//   Timestamp:      ISO 8601, used verbatim inside the signature
//   Digest:         base64(HMAC_SHA256("timestamp=<ts>&<key>=<value>...", apiSecret))
//   Signed-Fields:  payload keys in signing order (timestamp is always first)

const cfg = () => env.payments.selcom;

function requireCredentials() {
  const { apiKey, apiSecret, vendor } = cfg();
  if (!apiKey || !apiSecret || !vendor) {
    throw AppError.badGateway('Selcom is not configured (set SELCOM_API_KEY, SELCOM_API_SECRET, SELCOM_VENDOR)');
  }
}

// ISO 8601 with explicit offset (docs format: YYYY-MM-DDThh:mm:ssTZD).
function isoTimestamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}T${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}+00:00`;
}

function signingString(payload, ts) {
  return 'timestamp=' + ts + Object.keys(payload).map((k) => `&${k}=${payload[k] ?? ''}`).join('');
}

function requestHeaders(payload) {
  const ts = isoTimestamp();
  const fields = Object.keys(payload);
  return {
    'Content-type': 'application/json',
    Authorization: `SELCOM ${Buffer.from(cfg().apiKey, 'ascii').toString('base64')}`,
    'Digest-Method': 'HS256',
    Digest: crypto.createHmac('sha256', cfg().apiSecret).update(signingString(payload, ts)).digest('base64'),
    Timestamp: ts,
    'Signed-Fields': fields.join(','),
  };
}

// Calls the Selcom gateway. Only transport/parse failures throw here; resultcode
// interpretation is left to callers via expect().
async function request(method, path, payload = {}) {
  requireCredentials();
  const url = new URL(cfg().baseUrl.replace(/\/+$/, '') + path);
  if (method === 'GET') for (const [k, v] of Object.entries(payload)) url.searchParams.set(k, String(v));
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: requestHeaders(payload),
      body: method === 'GET' ? undefined : JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    });
  } catch (err) {
    throw AppError.badGateway(`Selcom gateway unreachable: ${err.message}`);
  }
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { /* reported below */ }
  if (!data || typeof data !== 'object') {
    throw AppError.badGateway(`Selcom gateway error (HTTP ${res.status})${text ? `: ${text.slice(0, 200)}` : ''}`);
  }
  return data;
}

// Enforces Selcom's result contract: 000 = SUCCESS, 111/927 = INPROGRESS, 999 = AMBIGUOUS.
function expect(data, okCodes) {
  if (!data || !okCodes.includes(String(data.resultcode))) {
    const detail = data?.message
      || (typeof data?.error === 'string' ? data.error : undefined)
      || data?.result
      || `resultcode ${data?.resultcode ?? 'n/a'}`;
    throw AppError.badGateway(`Selcom: ${detail}`);
  }
  return data;
}

// Selcom base64-encodes every URL in requests and responses ("All urls in the
// request and response are base64 encoded").
function decodeUrl(value) {
  if (!value) return undefined;
  const raw = String(value);
  if (raw.includes('://')) return raw;
  const decoded = Buffer.from(raw, 'base64').toString('utf8');
  return decoded.includes('://') ? decoded : raw;
}

async function initiate({ payment, booking, user }) {
  const { callbackUrl, returnUrl } = cfg();
  const orderId = payment.id.replace(/-/g, ''); // order_id/transid: alphanumeric
  const order = {
    vendor: cfg().vendor,
    order_id: orderId,
    buyer_email: user.email,
    buyer_name: user.name,
    buyer_phone: payment.phone,
    amount: Number(payment.amount_tzs),
    currency: 'TZS',
    no_of_items: booking.seats,
    buyer_remarks: `Booking ${booking.reference}`,
    merchant_remarks: `Zuru Tanzania ${booking.reference}`,
  };
  const apiBase = (callbackUrl || '').replace(/\/+$/, '');
  if (apiBase) order.webhook = Buffer.from(`${apiBase}/api/payments/callback/selcom`).toString('base64');
  if (returnUrl) {
    order.redirect_url = Buffer.from(returnUrl).toString('base64');
    order.cancel_url = Buffer.from(returnUrl).toString('base64');
  }

  const created = expect(await request('POST', '/v1/checkout/create-order-minimal', order), ['000']);
  const info = (Array.isArray(created.data) && created.data[0]) || {};
  const checkoutUrl = decodeUrl(info.payment_gateway_url);

  // Push the USSD prompt to the payer's phone. A failed push does not kill the
  // order - the customer can still complete it through the checkout URL.
  let push;
  try {
    push = expect(await request('POST', '/v1/checkout/wallet-payment', {
      transid: orderId,
      order_id: orderId,
      msisdn: payment.phone,
    }), ['000', '111', '927', '999']);
  } catch (err) {
    push = null;
    if (!checkoutUrl) {
      throw AppError.badGateway(`Order created but the wallet push failed and no checkout URL was returned: ${err.message}`);
    }
    return {
      providerRef: orderId,
      message: `Order created, but the payment prompt could not be sent (${err.message}). Complete the payment at the checkout link.`,
      checkoutUrl,
      paymentToken: info.payment_token,
      selcom: { order_id: orderId, pushed: false },
    };
  }

  return {
    providerRef: orderId,
    message: `USSD payment prompt sent to ${payment.phone}. Approve it on your phone to confirm the booking.`,
    checkoutUrl,
    paymentToken: info.payment_token,
    selcom: { order_id: orderId, pushed: true, push_resultcode: String(push.resultcode) },
  };
}

// Latest order status. Returns { status, amountTzs } once the payment resolved, else null.
async function query({ providerRef }) {
  const data = expect(await request('GET', '/v1/checkout/order-status', { order_id: providerRef }), ['000']);
  const order = (Array.isArray(data.data) && data.data[0]) || null;
  if (!order) return null;
  const status = String(order.payment_status || '').toUpperCase();
  if (status.startsWith('COMPLET')) {
    const amount = Number(order.amount);
    return { status: 'successful', amountTzs: Number.isFinite(amount) ? amount : undefined };
  }
  if (['CANCELLED', 'CANCELED', 'USERCANCELLED', 'USERCANCELED', 'REJECTED', 'FAILED'].includes(status)) {
    return { status: 'failed' };
  }
  return null; // PENDING / INPROGRESS - docs: re-query at ~3 minute intervals
}

// Verifies Selcom's inbound webhook signature:
//   Digest = base64(HMAC_SHA256("timestamp=<ts>&<f>=<v>...", apiSecret)) over the
//   fields listed in Signed-Fields, Timestamp within the accepted window.
// The Authorization header is intentionally NOT compared to our API key: Selcom's
// webhook sample carries Selcom's own token there.
function verifyCallback(headers, payload) {
  const secret = cfg().apiSecret;
  if (!secret) throw AppError.badGateway('Selcom is not configured (set SELCOM_API_SECRET)');
  if (!payload || typeof payload !== 'object') throw AppError.badRequest('Invalid Selcom callback payload');

  const h = (name) => headers[name] ?? headers[name.toLowerCase()];
  const method = String(h('Digest-Method') || '');
  const ts = String(h('Timestamp') || '');
  const digest = String(h('Digest') || '');
  const signedFields = String(h('Signed-Fields') || '')
    .split(',').map((s) => s.trim()).filter((s) => s && s !== 'timestamp');
  if (!/^HS256$/i.test(method) || !digest || !ts || !signedFields.length) {
    throw AppError.unauthorized('Missing or unsupported Selcom signature headers');
  }
  const at = Date.parse(ts);
  if (!Number.isFinite(at) || Math.abs(Date.now() - at) > 5 * 60 * 1000) {
    throw AppError.unauthorized('Selcom callback timestamp outside the accepted window');
  }
  const expected = crypto.createHmac('sha256', secret)
    .update('timestamp=' + ts + signedFields.map((f) => `&${f}=${payload[f] ?? ''}`).join(''))
    .digest('base64');
  const a = Buffer.from(digest);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw AppError.unauthorized('Invalid Selcom signature');
  }
  return payload;
}

module.exports = { name: 'selcom', initiate, query, verifyCallback };
