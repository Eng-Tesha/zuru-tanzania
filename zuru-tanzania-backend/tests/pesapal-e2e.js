// Pesapal E2E verification. Run with: DATABASE_URL=... node tests/pesapal-e2e.js
// Live order creation (needs PESAPAL_CONSUMER_KEY/SECRET from .env, sandbox) runs
// only when credentials are present; the offline IPN contract checks always run.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://postgres@127.0.0.1:5434/zuru_test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-0123456789abcdef';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-0123456789abcdef';
process.env.PAYMENT_PROVIDER = 'pesapal';
process.env.PAYMENT_WEBHOOK_SECRET = 'e2e-webhook-secret';

const http = require('http');
const app = require('../src/app');
const { query } = require('../src/config/db');

const PORT = 9918;
let failures = 0;
const ok = (cond, label) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}`); if (!cond) failures++; };

async function main() {
  const server = http.createServer(app);
  await new Promise((r) => server.listen(PORT, r));
  const base = `http://127.0.0.1:${PORT}/api`;
  const j = (res) => res.json();

  const hasCreds = !!(process.env.PESAPAL_CONSUMER_KEY && process.env.PESAPAL_CONSUMER_SECRET);
  console.log(hasCreds
    ? 'credentials found -> live checks enabled'
    : 'PESAPAL_CONSUMER_KEY/SECRET not set -> offline checks only (fill .env to enable live)');

  // -- Setup: user + booking ------------------------------------------------
  const email = `e2e-pesapal-${Date.now()}@zuru.test`;
  const reg = await fetch(`${base}/auth/register`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'E2E Bot', email, phone: '0712345678', password: 'Test12345!' }),
  });
  ok(reg.status === 201, `register user (${reg.status})`);
  const login = await j(await fetch(`${base}/auth/login`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'Test12345!' }),
  }));
  const token = login.data?.accessToken || login.accessToken;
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
  const bookRes = await fetch(`${base}/bookings`, {
    method: 'POST', headers: auth, body: JSON.stringify({ departureId: dep.id, seats: 1 }),
  });
  const bookBody = await j(bookRes);
  if (bookRes.status !== 201 && bookRes.status !== 200) {
    console.log('booking failed ->', bookRes.status, JSON.stringify(bookBody).slice(0, 400));
  }
  const booking = bookBody.data;
  ok(booking?.status === 'pending', `booking created (${booking?.reference})`);
  if (!booking) { await server.close(); process.exit(1); }

  // -- 1) Offline: IPN contract (docs: IPN carries only OrderTrackingId etc.) -
  const noId = await fetch(`${base}/payments/callback/pesapal`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ OrderNotificationType: 'IPNCHANGE' }),
  });
  ok(noId.status === 400, `IPN without OrderTrackingId rejected (${noId.status})`);

  const fakeId = 'e2e-no-such-order';
  const forged = await fetch(`${base}/payments/callback/pesapal`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ OrderNotificationType: 'IPNCHANGE', OrderTrackingId: fakeId, OrderMerchantReference: 'E2E' }),
  });
  if (hasCreds) {
    // Real status query for an unknown order: Pesapal answers INVALID/0 -> our
    // handler acks 200 without touching any payment (no status change possible).
    const body = await j(forged);
    ok(forged.status === 200 && body.status === 200 && body.orderTrackingId === fakeId,
      `unknown-order IPN acked 200 with status from Pesapal (${forged.status})`);
  } else {
    // No credentials -> handler cannot query status -> acks 500 so Pesapal retries.
    ok(forged.status === 500, `IPN without credentials acked 500 for retry (${forged.status})`);
  }

  // -- 2) Live: create a real sandbox order ---------------------------------
  if (hasCreds) {
    const res = await fetch(`${base}/payments`, {
      method: 'POST', headers: auth,
      body: JSON.stringify({ bookingId: booking.id, method: 'mpesa', phone: '0712345678' }),
    });
    const body = await j(res);
    console.log('live initiate ->', res.status, JSON.stringify(body).slice(0, 400));
    ok(res.status === 201 && body.data?.providerRef, `order created at Pesapal (providerRef=${body.data?.providerRef})`);
    ok(!!body.checkoutUrl, `checkoutUrl returned (${String(body.checkoutUrl).slice(0, 60)}...)`);
    if (body.checkoutUrl) console.log(`\n  Open to pay manually: ${body.checkoutUrl}\n`);

    if (body.data?.providerRef) {
      const ref = await fetch(`${base}/payments/${body.data.id}/refresh`, { method: 'POST', headers: auth });
      const refBody = await j(ref);
      // Unpaid order -> GetTransactionStatus is INVALID -> still pending (or already final).
      ok(ref.status === 200, `refresh queries GetTransactionStatus (${ref.status}: ${refBody.message || 'ok'})`);
    }
  }

  await server.close();
  console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(1); });
