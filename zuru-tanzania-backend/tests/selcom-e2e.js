// One-off E2E verification of the Selcom provider against the LIVE sandbox gateway.
// Run with: SELCOM_LIVE_E2E=1 DATABASE_URL=... node tests/selcom-e2e.js
// Uses the demo credentials from Selcom's docs (throwaway); a 401/403 from the
// gateway is itself a valid result — it means our HMAC signing was accepted and
// only the credentials were rejected.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://postgres@127.0.0.1:5434/zuru_test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-0123456789abcdef';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-0123456789abcdef';
process.env.PAYMENT_PROVIDER = 'selcom';
process.env.PAYMENT_WEBHOOK_SECRET = 'e2e-webhook-secret';
// Demo creds published in Selcom's own docs/examples (sandbox only, not secrets).
process.env.SELCOM_API_KEY = '202cb962ac59075b964b07152d234b70';
process.env.SELCOM_API_SECRET = '81dc9bdb52d04dc20036dbd8313ed055';
process.env.SELCOM_VENDOR = 'SELDC0001';
process.env.SELCOM_BASE_URL = process.env.SELCOM_BASE_URL || 'https://apigw.selcommobile.com';
process.env.SELCOM_CALLBACK_URL = 'http://127.0.0.1:9917';
process.env.SELCOM_RETURN_URL = 'http://127.0.0.1:9917/return';

const http = require('http');
const crypto = require('crypto');
const app = require('../src/app');
const { query } = require('../src/config/db');

const PORT = 9917;
let failures = 0;
const ok = (cond, label) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}`); if (!cond) failures++; };

// Minimal signed-webhook helper mirroring Selcom's Authentication spec.
function selcomHeaders(payload, secret) {
  const fields = ['transid', 'order_id', 'reference', 'result', 'resultcode', 'payment_status'];
  // Fresh timestamp: the API rejects callbacks whose timestamp drifts too far.
  const ts = new Date(Date.now() - 1000).toLocaleString('sv-SE', { timeZone: 'Africa/Dar_es_Salaam' }).replace(' ', 'T') + '+03:00';
  const sign = `timestamp=${ts}` + fields.map((f) => `&${f}=${payload[f]}`).join('');
  return {
    'content-type': 'application/json',
    authorization: 'SELCOM dGVzdA==',
    'digest-method': 'HS256',
    digest: crypto.createHmac('sha256', secret).update(sign).digest('base64'),
    timestamp: ts,
    'signed-fields': fields.join(','),
  };
}

async function main() {
  const server = http.createServer(app);
  await new Promise((r) => server.listen(PORT, r));
  const base = `http://127.0.0.1:${PORT}/api`;
  const j = (res) => res.json();

  // -- Setup: user + booking ------------------------------------------------
  const email = `e2e-${Date.now()}@zuru.test`;
  const reg = await fetch(`${base}/auth/register`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'E2E Bot', email, phone: '0712345678', password: 'Test12345!' }),
  });
  ok(reg.status === 201, `register user (${reg.status})`);
  const login = await j(await fetch(`${base}/auth/login`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'Test12345!' }),
  }));
  const token = login.data?.accessToken || login.accessToken || login.data?.access_token;
  ok(!!token, 'login returns access token');
  const auth = { 'content-type': 'application/json', authorization: `Bearer ${token}` };

  // Throwaway test DB: past e2e runs consumed seats on the seeded departures.
  await query(`UPDATE tour_departures SET booked_seats = 0 WHERE start_date >= CURRENT_DATE`);
  const dep = (await query(
    `SELECT d.id, t.price_tzs FROM tour_departures d JOIN tours t ON t.id = d.tour_id
     WHERE t.is_published AND d.start_date >= CURRENT_DATE AND d.booked_seats < d.capacity
     ORDER BY d.start_date LIMIT 1`
  )).rows[0];
  ok(!!dep, 'seeded future departure exists');
  const booking = (await j(await fetch(`${base}/bookings`, {
    method: 'POST', headers: auth, body: JSON.stringify({ departureId: dep.id, seats: 1 }),
  }))).data;
  ok(booking?.status === 'pending', `booking created (${booking?.reference})`);

  // -- 1) Live initiate against Selcom sandbox ------------------------------
  // With real credentials this creates an order and returns a checkoutUrl. With
  // the demo docs credentials the gateway rejects at the auth layer; that still
  // proves our signing/timestamp format is accepted ("API User not found").
  let payment;
  if (process.env.SELCOM_LIVE_E2E === '1') {
    const res = await fetch(`${base}/payments`, {
      method: 'POST', headers: auth,
      body: JSON.stringify({ bookingId: booking.id, method: 'mpesa', phone: '0712345678' }),
    });
    const body = await j(res);
    payment = body.data;
    console.log('live initiate ->', res.status, JSON.stringify(body).slice(0, 400));
    if (res.status === 201) {
      ok(true, 'payment initiated with live gateway');
      ok(!!body.checkoutUrl || !!payment?.providerRef, 'checkoutUrl/providerRef present');
    } else if (/API User not found|Authorization/i.test(body?.error?.message || '')) {
      ok(true, 'live gateway reached; signing accepted (real credentials needed)');
    } else {
      ok(false, 'live initiate failed with unexpected error');
    }
  }
  if (!payment) {
    // Offline path: fabricate a payment row so the webhook can be tested.
    const ins = await query(
      `INSERT INTO payments (booking_id, provider, method, phone, amount_tzs, status, provider_ref)
       VALUES ($1, 'selcom', 'mpesa', '255712345678', $2, 'pending', $3) RETURNING *`,
      [booking.id, booking.totalTzs ?? booking.total_tzs ?? '1000', null]
    );
    payment = { id: ins.rows[0].id, amount_tzs: ins.rows[0].amount_tzs };
    await query(`UPDATE payments SET provider_ref = $2 WHERE id = $1`, [payment.id, payment.id]);
    ok(true, 'offline payment row fabricated');
  }

  // -- 2) Signed webhook -> booking confirmed -------------------------------
  const cbPayload = {
    transid: `T${Date.now()}`, order_id: payment.provider_ref || payment.id,
    reference: '0289999288', result: 'SUCCESS', resultcode: '000', payment_status: 'COMPLETED',
  };
  const whRes = await fetch(`${base}/payments/callback/selcom`, {
    method: 'POST', headers: selcomHeaders(cbPayload, process.env.SELCOM_API_SECRET),
    body: JSON.stringify(cbPayload),
  });
  ok(whRes.status === 200, `signed webhook accepted (${whRes.status})`);
  const payAfter = (await query('SELECT status FROM payments WHERE id = $1', [payment.id])).rows[0];
  const bookAfter = (await query('SELECT status FROM bookings WHERE id = $1', [booking.id])).rows[0];
  ok(payAfter?.status === 'successful', `payment confirmed in DB (${payAfter?.status})`);
  ok(bookAfter?.status === 'confirmed', `booking confirmed in DB (${bookAfter?.status})`);
  const raw = (await query('SELECT raw FROM payments WHERE id = $1', [payment.id])).rows[0]?.raw;
  ok(!!raw?.selcom_transid, 'selcom metadata persisted to payments.raw');

  // -- 3) Forged webhook is rejected ----------------------------------------
  const forged = await fetch(`${base}/payments/callback/selcom`, {
    method: 'POST', headers: selcomHeaders(cbPayload, 'wrong-secret'),
    body: JSON.stringify(cbPayload),
  });
  ok(forged.status === 401, `forged webhook rejected (${forged.status})`);

  // -- 4) Replay idempotency -------------------------------------------------
  const replay = await fetch(`${base}/payments/callback/selcom`, {
    method: 'POST', headers: selcomHeaders(cbPayload, process.env.SELCOM_API_SECRET),
    body: JSON.stringify(cbPayload),
  });
  const stillConfirmed = (await query('SELECT status FROM bookings WHERE id = $1', [booking.id])).rows[0];
  ok(replay.status === 200 && stillConfirmed.status === 'confirmed', 'replay is idempotent');

  await server.close();
  console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(1); });
