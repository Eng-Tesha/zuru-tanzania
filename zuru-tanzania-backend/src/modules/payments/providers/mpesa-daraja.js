const crypto = require('crypto');
const AppError = require('../../../utils/AppError');
const { getDarajaToken } = require('../daraja-token');

// M-Pesa Daraja (Safaricom) adapter — Lipa na M-Pesa Online / STK Push.
//
// Contract (same as every provider in this folder):
//   initiate({ payment, booking, user }) -> { providerRef, message }
// The provider must later POST to our webhook (payments.routes.js) with an HMAC-SHA256
// signature carrying { providerRef, status, amountTzs }.
//
// Here `providerRef` is Daraja's CheckoutRequestID ("ws_CO_..."), which is also what
// the callback and the STK status query both return, so it is our stable join key.
// The asynchronous result arrives on MPESA_CALLBACK_URL, is mapped to the webhook
// format, and is forwarded internally with the same HMAC signature contract.
//
// Env vars (all required to initiate):
//   MPESA_CONSUMER_KEY / MPESA_CONSUMER_SECRET  Daraja app credentials
//   MPESA_SHORTCODE                             Paybill (CustomerPayBillOnline)
//   MPESA_PASSKEY                               Lipa na M-Pesa Online passkey
//   MPESA_ENV                                   sandbox | production
//   MPESA_CALLBACK_URL                          public https:// URL (no query string)

const BASE_URLS = {
  sandbox: 'https://sandbox.safaricom.co.ke',
  production: 'https://api.safaricom.co.ke',
};

// TZ numbers are normalised to 255XXXXXXXXX; Safaricom (M-Pesa) lines are 7xx local.
const SAFARICOM_TZ_PREFIX = '2557';

// Daraja STK Push amounts are whole numbers (no cents).
const toWholeAmount = (n) => Math.round(Number(n));

// M-Pesa Tanzania numbers are 255-67x/255-68x (6x/7x local). Daraja only delivers
// prompts to Safaricom lines (255-7xx in TZ format); other prefixes are rejected
// with "Invalid PartyA/PhoneNumber". Surface a clear error instead of a cryptic API one.
function toDarajaMsisdn(tzPhone) {
  if (typeof tzPhone !== 'string' || !/^255[67]\d{8}$/.test(tzPhone)) {
    throw AppError.badRequest('Invalid phone number for M-Pesa push');
  }
  if (!tzPhone.startsWith(SAFARICOM_TZ_PREFIX)) {
    throw AppError.badRequest(
      'This number is not on Safaricom M-Pesa. Choose another payment method.'
    );
  }
  return tzPhone;
}

function assertConfigured(cfg) {
  const missing = Object.entries(cfg)
    .filter(([, v]) => !v)
    .map(([k]) => k);
  if (missing.length) {
    throw AppError.badRequest(
      `M-Pesa Daraja is not configured (missing: ${missing.join(', ')})`
    );
  }
}

function check(res, body, what) {
  if (!res.ok) {
    const detail = body && (body.errorMessage || body.ResponseDescription || body.error);
    throw AppError.badGateway(
      `Daraja ${what} failed: HTTP ${res.status}${detail ? ` - ${detail}` : ''}`
    );
  }
}

function truncate(s, n) {
  s = String(s);
  return s.length <= n ? s : `${s.slice(0, n - 1)}…`;
}

module.exports = {
  name: 'mpesa-daraja',

  async initiate({ payment, booking, user }) {
    const cfg = require('../../../config/env').payments.mpesa;
    assertConfigured(cfg);

    const baseUrl = BASE_URLS[cfg.env];
    if (!baseUrl) throw AppError.badRequest(`Invalid MPESA_ENV: ${cfg.env}`);

    const phone = toDarajaMsisdn(payment.phone);
    const amount = toWholeAmount(payment.amount_tzs);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw AppError.badRequest('Invalid payment amount');
    }

    // AccountReference is free text shown on the prompt and in M-Pesa statements
    // (max ~12 chars rendered). Prefer the booking reference; fall back to the
    // payment id so the push is always traceable.
    const accountRef = truncate(
      (booking && booking.reference) || payment.id, 12
    );
    const desc = truncate(
      `Zuru tour ${booking && booking.reference ? booking.reference : payment.id}`, 13
    );

    const token = await getDarajaToken(baseUrl, cfg.consumerKey, cfg.consumerSecret);

    // Timestamp must be identical in the Password and the Timestamp field.
    const timestamp = new Date()
      .toISOString()
      .replace(/[-:TZ.]/g, '')
      .slice(0, 14); // yyyyMMddHHmmss, UTC

    const password = Buffer.from(`${cfg.shortcode}${cfg.passkey}${timestamp}`).toString('base64');

    const res = await fetch(`${baseUrl}/mpesa/stkpush/v1/processrequest`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        BusinessShortCode: cfg.shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: 'CustomerPayBillOnline',
        Amount: amount,
        PartyA: phone,
        PartyB: cfg.shortcode,
        PhoneNumber: phone,
        CallBackURL: `${cfg.callbackUrl}/mpesa`,
        AccountReference: accountRef,
        TransactionDesc: desc,
      }),
    });
    const body = await res.json().catch(() => ({}));
    check(res, body, 'STK push');

    // ResponseCode "0" means "prompt accepted", NOT "paid". Money is only real
    // when the callback (or status query) reports ResultCode 0 with a receipt.
    if (String(body.ResponseCode) !== '0') {
      throw AppError.badGateway(
        `Daraja STK push rejected: ${body.ResponseDescription || body.errorMessage || 'unknown error'}`
      );
    }
    if (!body.CheckoutRequestID) {
      throw AppError.badGateway('Daraja STK push returned no CheckoutRequestID');
    }

    return {
      providerRef: body.CheckoutRequestID,
      message: body.CustomerMessage || 'Enter your M-Pesa PIN on your phone to complete payment.',
      // Raw synchronous response for the payments.raw JSONB audit trail.
      raw: body,
    };
  },

  // Maps Daraja's stkCallback to our internal webhook payload. Used by the
  // callback route in payments.routes.js.
  mapCallback(body) {
    const cb = body && body.Body && body.Body.stkCallback;
    if (!cb || !cb.CheckoutRequestID) return null;

    const ok = Number(cb.ResultCode) === 0;
    const items = {};
    if (ok && cb.CallbackMetadata && Array.isArray(cb.CallbackMetadata.Item)) {
      for (const it of cb.CallbackMetadata.Item) {
        items[it.Name] = it.Value;
      }
    }

    return {
      providerRef: cb.CheckoutRequestID,
      status: ok ? 'successful' : 'failed',
      amountTzs: ok && items.Amount != null ? toWholeAmount(items.Amount) : undefined,
      _mpesaReceipt: items.MpesaReceiptNumber,
      _resultDesc: cb.ResultDesc,
    };
  },

  // Optional reconciliation: ask Daraja for the status of a still-pending push.
  // Returns { status: 'successful'|'failed'|'pending', amountTzs?, raw }.
  async queryStatus(providerRef) {
    const cfg = require('../../../config/env').payments.mpesa;
    assertConfigured(cfg);
    const baseUrl = BASE_URLS[cfg.env];

    const timestamp = new Date()
      .toISOString()
      .replace(/[-:TZ.]/g, '')
      .slice(0, 14);
    const password = Buffer.from(`${cfg.shortcode}${cfg.passkey}${timestamp}`).toString('base64');

    const token = await getDarajaToken(baseUrl, cfg.consumerKey, cfg.consumerSecret);
    const res = await fetch(`${baseUrl}/mpesa/stkpushquery/v1/query`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        BusinessShortCode: cfg.shortcode,
        Password: password,
        Timestamp: timestamp,
        CheckoutRequestID: providerRef,
      }),
    });
    const body = await res.json().catch(() => ({}));

    // 500 with errorCode 500.001.1001 = "still processing" -> genuinely pending.
    // Any other 4xx (e.g. invalid CheckoutRequestID) is treated as failed.
    if (res.status === 500 && body.errorCode === '500.001.1001') {
      return { status: 'pending', raw: body };
    }
    check(res, body, 'STK query');

    const code = Number(body.ResultCode);
    if (Number.isNaN(code)) {
      throw AppError.badGateway(
        `Daraja query returned no ResultCode: ${body.ResponseDescription || body.errorMessage || 'unknown'}`
      );
    }
    return { status: code === 0 ? 'successful' : 'failed', raw: body };
  },
};
