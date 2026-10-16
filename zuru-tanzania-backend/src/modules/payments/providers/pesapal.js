const AppError = require('../../../utils/AppError');
const env = require('../../../config/env');

// Pesapal API 3.0 adapter. Docs: https://developer.pesapal.com (E-commerce / API 3.0 - JSON)
// All endpoint paths, field names and status codes below are taken from those docs.
//
// initiate() flow:
//   1. POST /Auth/RequestToken            -> bearer token (valid 5 min, cached)
//   2. POST /URLSetup/RegisterIPN         -> ipn_id (once; required as notification_id)
//   3. POST /Transactions/SubmitOrderRequest -> { order_tracking_id, redirect_url }
//   The customer pays on redirect_url; Pesapal then fires an IPN (no payment status,
//   no signature - only OrderTrackingId) to /api/payments/callback/pesapal, which
//   replies by querying GET /Transactions/GetTransactionStatus for the authoritative
//   status and feeding it through applyPaymentResult().
//
// query() backs POST /payments/:id/refresh (and the IPN handler) using
// GetTransactionStatus status_code: 1=COMPLETED, 2=FAILED, 3=REVERSED, 0=INVALID.
// Anything other than 1/2/3 (e.g. still-invalid unpaid orders) is treated as
// "no news" -> null, same contract as selcom.query().

// Sandbox/Demo vs Production URLs (docs: Authentication article).
const BASE_URLS = {
  sandbox: 'https://cybqa.pesapal.com/pesapalv3/api',
  live: 'https://pay.pesapal.com/v3/api',
};

const cfg = () => env.payments.pesapal;

function requireCredentials() {
  const { consumerKey, consumerSecret } = cfg();
  if (!consumerKey || !consumerSecret) {
    throw AppError.badGateway('Pesapal is not configured (set PESAPAL_CONSUMER_KEY, PESAPAL_CONSUMER_SECRET)');
  }
}

function baseUrl() {
  const override = cfg().baseUrl;
  if (override) return override.replace(/\/+$/, '');
  const base = BASE_URLS[cfg().env];
  if (!base) throw AppError.badRequest(`Invalid PESAPAL_ENV: ${cfg().env} (use sandbox | live)`);
  return base;
}

// Public base URL of this API -> the IPN endpoint Pesapal posts to.
function ipnUrl() {
  const base = (cfg().callbackUrl || '').replace(/\/+$/, '');
  if (!base) throw AppError.badGateway('Pesapal is not configured (set PESAPAL_CALLBACK_URL to the public base URL of this API)');
  return `${base}/api/payments/callback/pesapal`;
}

// Where Pesapal sends the customer after payment/cancellation (frontend page).
function returnUrl() {
  const url = cfg().returnUrl || cfg().callbackUrl;
  if (!url) throw AppError.badGateway('Pesapal is not configured (set PESAPAL_RETURN_URL)');
  return url;
}

// ---- Auth: bearer token, valid 5 minutes (docs: Authentication article) ----
let tokenCache = { token: null, expiresAt: 0 };

async function getToken(force) {
  const now = Date.now();
  if (!force && tokenCache.token && now < tokenCache.expiresAt) return tokenCache.token;
  const data = await raw('POST', '/Auth/RequestToken', {
    body: { consumer_key: cfg().consumerKey, consumer_secret: cfg().consumerSecret },
    auth: false,
  });
  if (!data || !data.token) {
    throw AppError.badGateway(`Pesapal auth failed: ${data?.message || data?.error?.message || `status ${data?.status}`}`);
  }
  // expiryDate is UTC ISO; refresh 15s early. Fallback: docs say 5 min validity.
  const exp = Date.parse(data.expiryDate);
  tokenCache = {
    token: data.token,
    expiresAt: (Number.isFinite(exp) ? exp : now + 5 * 60 * 1000) - 15000,
  };
  return tokenCache.token;
}

// Low-level fetch. Returns parsed JSON (Pesapal may send HTTP 200 with an error
// body, so callers check `status`/`error` themselves). Retries once on 401 with
// a forced token refresh.
async function raw(method, path, { body, query, auth = true } = {}) {
  const url = new URL(baseUrl() + path);
  if (query) for (const [k, v] of Object.entries(query)) if (v != null) url.searchParams.set(k, String(v));

  const attempt = async (token) => {
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    return fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15000),
    });
  };

  let res;
  try {
    res = await attempt(auth ? await getToken() : undefined);
    if (res.status === 401 && auth) res = await attempt(await getToken(true)); // token expired early
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw AppError.badGateway(`Pesapal gateway unreachable: ${err.message}`);
  }
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { /* reported below */ }
  if (!res.ok && (data === null || data === undefined)) {
    throw AppError.badGateway(`Pesapal gateway error (HTTP ${res.status})${text ? `: ${text.slice(0, 200)}` : ''}`);
  }
  return data;
}

// ---- IPN registration: notification_id is mandatory on every order ----
let ipnCache = { id: null, url: null };

async function ensureIpnId() {
  const explicit = cfg().ipnId;
  if (explicit) return explicit;
  const url = ipnUrl();
  if (ipnCache.id && ipnCache.url === url) return ipnCache.id;
  const data = await raw('POST', '/URLSetup/RegisterIPN', {
    body: { url, ipn_notification_type: 'POST' },
  });
  if (!data || !data.ipn_id) {
    throw AppError.badGateway(`Pesapal IPN registration failed: ${data?.message || data?.error?.message || `status ${data?.status}`}`);
  }
  ipnCache = { id: data.ipn_id, url };
  return ipnCache.id;
}

// ---- Provider contract ----

async function initiate({ payment, booking, user }) {
  requireCredentials();
  const merchantRef = payment.id.replace(/-/g, ''); // id: unique, alphanumeric/dash/underscore/dot/colon, max 50
  const notificationId = await ensureIpnId();

  const name = String(user.name || '').trim().split(/\s+/);
  const data = await raw('POST', '/Transactions/SubmitOrderRequest', {
    body: {
      id: merchantRef,
      currency: cfg().currency,
      amount: Number(payment.amount_tzs),
      description: `Zuru Tanzania booking ${booking.reference}`.slice(0, 100),
      callback_url: returnUrl(),
      cancellation_url: returnUrl(),
      notification_id: notificationId,
      billing_address: {
        phone_number: payment.phone,
        email_address: user.email,
        first_name: name[0] || 'Guest',
        last_name: name.slice(1).join(' ') || '',
        country_code: 'TZ',
      },
    },
  });

  if (String(data?.status) !== '200' || !data?.order_tracking_id) {
    const detail = data?.error?.message || data?.message || (data?.error != null ? String(data.error) : `status ${data?.status}`);
    throw AppError.badGateway(`Pesapal: ${detail}`);
  }

  return {
    providerRef: data.order_tracking_id,
    message: 'Open the Pesapal checkout link to choose a payment method and complete the payment.',
    checkoutUrl: data.redirect_url,
    pesapal: { merchant_reference: data.merchant_reference || merchantRef, ipn_id: notificationId },
  };
}

// Latest order status via GetTransactionStatus. Returns { status, amountTzs, raw }
// for a resolved payment, or null when there is nothing new (unpaid/INVALID).
async function query({ providerRef }) {
  requireCredentials();
  const data = await raw('GET', '/Transactions/GetTransactionStatus', {
    query: { orderTrackingId: providerRef },
  });
  const rawInfo = {
    status_code: data?.status_code,
    payment_status_description: data?.payment_status_description,
    confirmation_code: data?.confirmation_code ?? null,
    payment_method: data?.payment_method ?? null,
    currency: data?.currency ?? null,
  };
  const code = Number(data?.status_code);
  if (code === 1) {
    const amount = Number(data.amount);
    return {
      status: 'successful',
      amountTzs: Number.isFinite(amount) ? amount : undefined,
      raw: rawInfo,
    };
  }
  if (code === 2 || code === 3) return { status: 'failed', raw: rawInfo }; // FAILED / REVERSED
  return null; // 0 INVALID / unknown - unpaid or not found; re-query later
}

// Refunds a settled charge (docs: "RefundRequest", developer.pesapal.com).
//   POST /Transactions/GetTransactionStatus -> confirmation_code (required by RefundRequest)
//   POST /Transactions/RefundRequest        -> { confirmation_code, amount, username, remarks }
//
// Documented constraints this adapter deliberately respects:
//   - only COMPLETED payments can be refunded
//   - ONE refund per payment, so callers must guard on payments.refund_ref/status
//   - mobile money can only be refunded in full, never partially
// Status 200 means Pesapal accepted the request and finance will process it,
// NOT that the money has already moved back.
async function refund({ payment, user, reason }) {
  requireCredentials();
  const orderRef = payment.provider_ref;
  if (!orderRef) throw AppError.badGateway('Payment has no Pesapal order reference to refund');

  const status = await raw('GET', '/Transactions/GetTransactionStatus', {
    query: { orderTrackingId: orderRef },
  });
  if (Number(status?.status_code) !== 1) {
    // 2=FAILED 3=REVERSED 0=INVALID - only a COMPLETED charge can be refunded.
    throw AppError.conflict(
      `Pesapal order is not refundable (status_code ${status?.status_code}, ` +
      `${status?.payment_status_description || 'unknown'})`
    );
  }
  const confirmationCode = status.confirmation_code;
  if (!confirmationCode) throw AppError.badGateway('Pesapal returned no confirmation_code for this payment');

  const collected = Number(status.amount);
  const amount = Number(payment.amount_tzs);
  if (!Number.isFinite(collected) || collected < amount) {
    throw AppError.conflict(`Refusing to refund ${amount} TZS: Pesapal collected ${collected} TZS`);
  }

  const data = await raw('POST', '/Transactions/RefundRequest', {
    body: {
      confirmation_code: confirmationCode,
      amount: amount.toFixed(2),
      username: String(user?.name || user?.email || 'Zuru Tanzania support').slice(0, 100),
      remarks: String(reason || 'Booking cancelled').slice(0, 200),
    },
  });

  if (String(data?.status) !== '200') {
    throw AppError.badGateway(`Pesapal refund rejected: ${data?.message || data?.error?.message || `status ${data?.status}`}`);
  }

  return {
    providerRef: confirmationCode,
    message: data?.message || 'Refund request accepted by Pesapal and pending processing',
    raw: {
      refund_status: data?.status,
      refund_message: data?.message ?? null,
      confirmation_code: confirmationCode,
      refunded_amount: amount,
    },
  };
}

module.exports = { name: 'pesapal', initiate, query, refund, _internal: { raw, getToken } };
