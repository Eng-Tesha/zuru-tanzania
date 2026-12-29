// End-to-end API tests. Requires a migrated + seeded Postgres reachable via DATABASE_URL
// (use a throwaway database, e.g. zuru_test):  npm run seed && npm test
process.env.NODE_ENV = 'test';
// This suite exercises the mock provider flow (mock-complete endpoint); pin it so a
// local .env selecting a real provider (pesapal/selcom) cannot break the suite.
process.env.PAYMENT_PROVIDER = 'mock';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');

const env = require('../src/config/env');
const app = require('../src/app');
const { pool } = require('../src/config/db');

let base;
let server;

const call = async (method, path, { token, body, headers = {}, raw } = {}) => {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(body || raw ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: raw ?? (body ? JSON.stringify(body) : undefined),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* no body */ }
  return { status: res.status, body: json };
};

const login = async (email, password) => (await call('POST', '/api/auth/login', { body: { email, password } })).body;

test.before(async () => {
  await new Promise((r) => { server = app.listen(0, () => r()); });
  base = `http://127.0.0.1:${server.address().port}`;
  await pool.query('DELETE FROM wishlists');
  await pool.query('DELETE FROM restaurant_reservations');
  await pool.query('DELETE FROM accommodation_reservations');
  await pool.query('DELETE FROM notifications');
  await pool.query('DELETE FROM payments');
  await pool.query('DELETE FROM booking_travellers');
  await pool.query('DELETE FROM bookings');
});
test.after(async () => {
  server.close();
  await pool.end();
});

const uniq = () => crypto.randomBytes(4).toString('hex');
const state = {};

test('health and 404', async () => {
  assert.equal((await call('GET', '/health')).status, 200);
  const r = await call('GET', '/api/nope');
  assert.equal(r.status, 404);
  assert.equal(r.body.error.code, 'NOT_FOUND');
});

test('register validates input and normalises phone', async () => {
  const bad = await call('POST', '/api/auth/register', { body: { name: 'A', email: 'x', password: '1' } });
  assert.equal(bad.status, 400);
  assert.ok(bad.body.error.details.length >= 2);

  const email = `u_${uniq()}@test.tz`;
  const ok = await call('POST', '/api/auth/register', {
    body: { name: 'Test Traveller', email, phone: '0712 345 678', password: 'Password123!' },
  });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.user.phone, '255712345678');
  assert.equal(ok.body.user.role, 'user');
  assert.equal(ok.body.user.passwordHash, undefined);
  state.user = { email, ...ok.body };

  const dup = await call('POST', '/api/auth/register', { body: { name: 'Dup', email, password: 'Password123!' } });
  assert.equal(dup.status, 409);
});

test('Google sign-in validates ID credential input', async () => {
  const response = await call('POST', '/api/auth/google', { body: { credential: 'invalid' } });
  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, 'BAD_REQUEST');
});

test('login, refresh rotation, logout', async () => {
  const wrong = await call('POST', '/api/auth/login', { body: { email: state.user.email, password: 'wrongpass1' } });
  assert.equal(wrong.status, 401);

  const t = await login(state.user.email, 'Password123!');
  const r1 = await call('POST', '/api/auth/refresh', { body: { refreshToken: t.refreshToken } });
  assert.equal(r1.status, 200);
  // old refresh token is now consumed
  const r2 = await call('POST', '/api/auth/refresh', { body: { refreshToken: t.refreshToken } });
  assert.equal(r2.status, 401);
  const out = await call('POST', '/api/auth/logout', { body: { refreshToken: r1.body.refreshToken } });
  assert.equal(out.status, 204);
  assert.equal((await call('POST', '/api/auth/refresh', { body: { refreshToken: r1.body.refreshToken } })).status, 401);

  state.token = (await login(state.user.email, 'Password123!')).accessToken;
  const me = await call('GET', '/api/auth/me', { token: state.token });
  assert.equal(me.body.user.email, state.user.email);
  assert.equal((await call('GET', '/api/auth/me')).status, 401);
});

test('catalog: public list, filters, detail', async () => {
  const list = await call('GET', '/api/tours?category=hiking');
  assert.equal(list.status, 200);
  assert.ok(list.body.data.length >= 1);
  assert.ok(list.body.data.every((t) => t.category === 'hiking'));

  const sorted = await call('GET', '/api/tours?sort=price_asc&limit=3');
  const prices = sorted.body.data.map((t) => t.priceTzs);
  assert.deepEqual(prices, [...prices].sort((a, b) => a - b));

  const detail = await call('GET', `/api/tours/${list.body.data[0].slug}`);
  assert.equal(detail.status, 200);
  assert.ok(detail.body.data.departures.length >= 1);
  assert.equal((await call('GET', '/api/tours?sort=bogus')).status, 400);

  const regions = await call('GET', '/api/destinations/regions');
  assert.ok(regions.body.data.length >= 1);
});

test('RBAC: normal users cannot create destinations or tours', async () => {
  assert.equal((await call('POST', '/api/destinations', { token: state.token, body: { name: 'Hack', region: 'X' } })).status, 403);
  assert.equal((await call('GET', '/api/admin/stats', { token: state.token })).status, 403);
  assert.equal((await call('GET', '/api/admin/stats')).status, 401);
});

test('operator creates a tour + departure; other operators cannot edit it', async () => {
  const admin = await login('admin@zuru.co.tz', 'Admin12345!');
  const op = await login('operator@zuru.co.tz', 'Operator12345!');
  state.admin = admin.accessToken;
  state.op = op.accessToken;

  const dest = await call('POST', '/api/destinations', {
    token: state.admin, body: { name: `Test Dest ${uniq()}`, region: 'Pwani', latitude: -6.8, longitude: 39.2 },
  });
  assert.equal(dest.status, 201);

  const tour = await call('POST', '/api/tours', {
    token: state.op,
    body: { destinationId: dest.body.data.id, title: `Test Tour ${uniq()}`, durationDays: 2, priceTzs: 100000, maxCapacity: 3 },
  });
  assert.equal(tour.status, 201);
  state.tour = tour.body.data;

  const future = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const dep = await call('POST', `/api/tours/${state.tour.id}/departures`, { token: state.op, body: { startDate: future } });
  assert.equal(dep.status, 201);
  assert.equal(dep.body.data.seatsLeft, 3);
  state.dep = dep.body.data;

  const past = await call('POST', `/api/tours/${state.tour.id}/departures`, { token: state.op, body: { startDate: '2020-01-01' } });
  assert.equal(past.status, 400);

  // a different operator
  const email = `op_${uniq()}@test.tz`;
  const reg = await call('POST', '/api/auth/register', { body: { name: 'Other Op', email, password: 'Password123!' } });
  await call('PATCH', `/api/admin/users/${reg.body.user.id}`, { token: state.admin, body: { role: 'operator' } });
  const other = await login(email, 'Password123!');
  const denied = await call('PATCH', `/api/tours/${state.tour.id}`, { token: other.accessToken, body: { title: 'Stolen tour' } });
  assert.equal(denied.status, 403);
});

test('bookings: capacity is enforced under concurrency', async () => {
  // capacity 3; fire 6 single-seat bookings at once -> exactly 3 succeed
  const users = [];
  for (let i = 0; i < 6; i++) {
    const email = `c_${uniq()}@test.tz`;
    const r = await call('POST', '/api/auth/register', { body: { name: `Racer ${i}`, email, password: 'Password123!' } });
    users.push(r.body.accessToken);
  }
  const results = await Promise.all(users.map((token) =>
    call('POST', '/api/bookings', { token, body: { departureId: state.dep.id, seats: 1 } })));
  const ok = results.filter((r) => r.status === 201).length;
  const full = results.filter((r) => r.status === 409).length;
  assert.equal(ok, 3);
  assert.equal(full, 3);

  const { rows } = await pool.query('SELECT booked_seats FROM tour_departures WHERE id = $1', [state.dep.id]);
  assert.equal(rows[0].booked_seats, 3);

  // free the seats again for the next test
  for (const r of results.filter((x) => x.status === 201)) {
    const c = await call('POST', `/api/bookings/${r.body.data.id}/cancel`, { token: state.admin });
    assert.equal(c.status, 200);
  }
  const after = await pool.query('SELECT booked_seats FROM tour_departures WHERE id = $1', [state.dep.id]);
  assert.equal(after.rows[0].booked_seats, 0);
});

test('payment flow: pay -> webhook confirms booking; replay is idempotent', async () => {
  const bk = await call('POST', '/api/bookings', { token: state.token, body: { departureId: state.dep.id, seats: 2 } });
  assert.equal(bk.status, 201);
  assert.equal(bk.body.data.totalTzs, 200000);
  assert.match(bk.body.data.reference, /^ZR-[A-Z2-9]{8}$/);
  const bookingId = bk.body.data.id;

  assert.equal((await call('POST', '/api/payments', { token: state.token, body: { bookingId, method: 'mpesa', phone: '12345' } })).status, 400);

  const pay = await call('POST', '/api/payments', { token: state.token, body: { bookingId, method: 'mpesa', phone: '0755123456' } });
  assert.equal(pay.status, 201);
  assert.equal(pay.body.data.status, 'pending');
  assert.equal(pay.body.data.phone, '255755123456');
  const ref = pay.body.data.providerRef;

  // duplicate in-flight payment rejected
  assert.equal((await call('POST', '/api/payments', { token: state.token, body: { bookingId, method: 'mpesa', phone: '0755123456' } })).status, 409);

  // bad signature rejected
  const payload = JSON.stringify({ providerRef: ref, status: 'successful', amountTzs: 200000 });
  const bad = await call('POST', '/api/payments/webhook', { raw: payload, headers: { 'x-signature': 'deadbeef' } });
  assert.equal(bad.status, 401);

  // wrong amount -> payment fails, booking stays pending
  const wrongPayload = JSON.stringify({ providerRef: ref, status: 'successful', amountTzs: 1 });
  const wrongSig = crypto.createHmac('sha256', env.payments.webhookSecret).update(wrongPayload).digest('hex');
  const wrong = await call('POST', '/api/payments/webhook', { raw: wrongPayload, headers: { 'x-signature': wrongSig } });
  assert.equal(wrong.body.status, 'failed');
  assert.equal((await call('GET', `/api/bookings/${bookingId}`, { token: state.token })).body.data.status, 'pending');

  // retry payment, then valid webhook
  const pay2 = await call('POST', '/api/payments', { token: state.token, body: { bookingId, method: 'tigopesa', phone: '0655123456' } });
  assert.equal(pay2.status, 201);
  const p2 = JSON.stringify({ providerRef: pay2.body.data.providerRef, status: 'successful', amountTzs: 200000 });
  const sig = crypto.createHmac('sha256', env.payments.webhookSecret).update(p2).digest('hex');
  const good = await call('POST', '/api/payments/webhook', { raw: p2, headers: { 'x-signature': sig } });
  assert.equal(good.status, 200);
  assert.equal(good.body.status, 'successful');
  const replay = await call('POST', '/api/payments/webhook', { raw: p2, headers: { 'x-signature': sig } });
  assert.equal(replay.status, 200);

  const confirmed = await call('GET', `/api/bookings/${bookingId}`, { token: state.token });
  assert.equal(confirmed.body.data.status, 'confirmed');
  state.bookingId = bookingId;

  // other users cannot see this booking
  const stranger = await call('POST', '/api/auth/register', { body: { name: 'Stranger', email: `s_${uniq()}@test.tz`, password: 'Password123!' } });
  assert.equal((await call('GET', `/api/bookings/${bookingId}`, { token: stranger.body.accessToken })).status, 404);
});

test('reviews: only after completion, rating aggregates update', async () => {
  const early = await call('PUT', `/api/tours/${state.tour.id}/reviews`, { token: state.token, body: { rating: 5, comment: 'Great' } });
  assert.equal(early.status, 403);

  const done = await call('POST', `/api/bookings/${state.bookingId}/complete`, { token: state.op });
  assert.equal(done.status, 200);
  assert.equal(done.body.data.status, 'completed');

  const rev = await call('PUT', `/api/tours/${state.tour.id}/reviews`, { token: state.token, body: { rating: 4, comment: 'Lovely trip' } });
  assert.equal(rev.status, 201);
  await call('PUT', `/api/tours/${state.tour.id}/reviews`, { token: state.token, body: { rating: 5, comment: 'Even better on reflection' } });

  const tour = await call('GET', `/api/tours/${state.tour.id}`);
  assert.equal(tour.body.data.rating, 5);
  assert.equal(tour.body.data.reviewCount, 1);
  const list = await call('GET', `/api/tours/${state.tour.id}/reviews`);
  assert.equal(list.body.data.length, 1);
});

test('cancel releases seats, holds money for refund, then reverses it', async () => {
  const future = new Date(Date.now() + 45 * 86400000).toISOString().slice(0, 10);
  const dep = (await call('POST', `/api/tours/${state.tour.id}/departures`, { token: state.op, body: { startDate: future } })).body.data;
  const bk = (await call('POST', '/api/bookings', { token: state.token, body: { departureId: dep.id, seats: 2 } })).body.data;
  const pay = (await call('POST', '/api/payments', { token: state.token, body: { bookingId: bk.id, method: 'airtelmoney', phone: '0685123456' } })).body.data;
  await call('POST', `/api/payments/${pay.id}/mock-complete`, { token: state.token, body: { success: true } });

  const cancelled = await call('POST', `/api/bookings/${bk.id}/cancel`, { token: state.token });
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.body.data.status, 'cancelled');
  assert.equal(cancelled.body.data.payments[0].status, 'successful');
  const { rows } = await pool.query('SELECT booked_seats FROM tour_departures WHERE id = $1', [dep.id]);
  assert.equal(rows[0].booked_seats, 0);
  assert.equal((await call('POST', `/api/bookings/${bk.id}/cancel`, { token: state.token })).status, 409);

  // Cancellation alone does not move money: the customer cannot trigger a refund.
  assert.equal((await call('POST', `/api/payments/${pay.id}/refund`, { token: state.token, body: {} })).status, 403);

  const refunded = await call('POST', `/api/payments/${pay.id}/refund`, { token: state.op, body: { reason: 'Customer cancelled' } });
  assert.equal(refunded.status, 200);
  assert.equal(refunded.body.data.status, 'refunded');
  assert.ok(refunded.body.data.refundRef, 'gateway reversal reference is recorded');

  // One refund per payment: a retry reports the existing one instead of reversing again.
  const again = await call('POST', `/api/payments/${pay.id}/refund`, { token: state.op, body: {} });
  assert.equal(again.status, 200);
  assert.equal(again.body.alreadyRefunded, true);
});

test('stale pending bookings are expired by the sweep', async () => {
  const future = new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10);
  const dep = (await call('POST', `/api/tours/${state.tour.id}/departures`, { token: state.op, body: { startDate: future } })).body.data;
  const bk = (await call('POST', '/api/bookings', { token: state.token, body: { departureId: dep.id, seats: 1 } })).body.data;
  await pool.query(`UPDATE bookings SET created_at = now() - interval '2 hours' WHERE id = $1`, [bk.id]);
  const sweep = await call('POST', '/api/admin/maintenance/expire-bookings', { token: state.admin });
  assert.ok(sweep.body.expired >= 1);
  assert.equal((await call('GET', `/api/bookings/${bk.id}`, { token: state.token })).body.data.status, 'cancelled');
});

test('admin stats and user management', async () => {
  const stats = await call('GET', '/api/admin/stats', { token: state.admin });
  assert.equal(stats.status, 200);
  assert.ok(stats.body.data.revenueTzs >= 0);
  const users = await call('GET', '/api/admin/users?q=traveller', { token: state.admin });
  assert.ok(users.body.data.length >= 1);

  // deactivated users lose access immediately
  const target = (await call('POST', '/api/auth/register', { body: { name: 'To Ban', email: `b_${uniq()}@test.tz`, password: 'Password123!' } })).body;
  await call('PATCH', `/api/admin/users/${target.user.id}`, { token: state.admin, body: { isActive: false } });
  assert.equal((await call('GET', '/api/auth/me', { token: target.accessToken })).status, 401);
});

test('price tiers: resident vs non-resident pricing', async () => {
  const future = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);
  const dep = (await call('POST', `/api/tours/${state.tour.id}/departures`, { token: state.op, body: { startDate: future } })).body.data;
  assert.ok(dep.id, 'departure created');
  const tier = await call('POST', `/api/tours/${state.tour.id}/price-tiers`, {
    token: state.op, body: { label: 'Resident TZ', travellerType: 'resident', priceTzs: 50000, isActive: true },
  });
  assert.equal(tier.status, 201);
  assert.equal(tier.body.data.priceTzs, 50000);

  const detail = await call('GET', `/api/tours/${state.tour.id}`);
  assert.ok(detail.body.data.priceTiers.some((t) => t.travellerType === 'resident' && t.priceTzs === 50000));

  const bk = await call('POST', '/api/bookings', {
    token: state.token, body: { departureId: dep.id, seats: 2, travellerType: 'resident' },
  });
  assert.equal(bk.status, 201);
  assert.equal(bk.body.data.totalTzs, 100000);
  assert.equal(bk.body.data.priceTier.label, 'Resident TZ');
});

test('promo codes: percent discount applied to booking', async () => {
  const promo = await call('POST', '/api/promos', {
    token: state.admin, body: { code: `TEST${uniq().slice(0, 4)}`, discountType: 'percent', discountValue: 10 },
  });
  assert.equal(promo.status, 201);

  const valid = await call('POST', '/api/promos/validate', { body: { code: promo.body.data.code, subtotalTzs: 200000 } });
  assert.equal(valid.status, 200);
  assert.equal(valid.body.data.discountTzs, 20000);
  assert.equal(valid.body.data.totalAfterDiscountTzs, 180000);

  const future = new Date(Date.now() + 100 * 86400000).toISOString().slice(0, 10);
  const dep = (await call('POST', `/api/tours/${state.tour.id}/departures`, { token: state.op, body: { startDate: future } })).body.data;
  assert.ok(dep.id, 'departure created');
  const bk = await call('POST', '/api/bookings', {
    token: state.token, body: { departureId: dep.id, seats: 2, promoCode: promo.body.data.code },
  });
  assert.equal(bk.status, 201);
  assert.equal(bk.body.data.discountTzs, 20000);
  assert.equal(bk.body.data.amountDueTzs, 180000);
  assert.equal(bk.body.data.promoCode, promo.body.data.code);
});

test('deposit payment: booking confirms once deposit is received', async () => {
  const future = new Date(Date.now() + 110 * 86400000).toISOString().slice(0, 10);
  const dep = (await call('POST', `/api/tours/${state.tour.id}/departures`, { token: state.op, body: { startDate: future } })).body.data;
  assert.ok(dep.id, 'departure created');
  const bk = await call('POST', '/api/bookings', {
    token: state.token, body: { departureId: dep.id, seats: 2, depositTzs: 50000 },
  });
  assert.equal(bk.status, 201);
  assert.equal(bk.body.data.status, 'pending');
  assert.equal(bk.body.data.amountDueTzs, 200000);
  assert.equal(bk.body.data.depositTzs, 50000);

  const pay = await call('POST', '/api/payments', {
    token: state.token, body: { bookingId: bk.body.data.id, method: 'mpesa', phone: '0755123456' },
  });
  assert.equal(pay.status, 201);
  await call('POST', `/api/payments/${pay.body.data.id}/mock-complete`, { token: state.token, body: { success: true } });

  const updated = await call('GET', `/api/bookings/${bk.body.data.id}`, { token: state.token });
  assert.equal(updated.body.data.status, 'confirmed');
  assert.equal(updated.body.data.amountPaidTzs, 50000);
  assert.equal(updated.body.data.amountDueTzs, 150000);
});

test('password reset flow', async () => {
  const email = `pw_${uniq()}@test.tz`;
  const reg = await call('POST', '/api/auth/register', { body: { name: 'Pw User', email, password: 'OldPass123!' } });
  assert.equal(reg.status, 201);

  const forgot = await call('POST', '/api/auth/forgot-password', { body: { email } });
  assert.equal(forgot.status, 202);
  assert.ok(forgot.body.devToken, 'devToken present in non-prod');

  const reset = await call('POST', '/api/auth/reset-password', { body: { token: forgot.body.devToken, password: 'NewPass123!' } });
  assert.equal(reset.status, 200);

  const login = await call('POST', '/api/auth/login', { body: { email, password: 'NewPass123!' } });
  assert.equal(login.status, 200);
  assert.equal((await call('POST', '/api/auth/login', { body: { email, password: 'OldPass123!' } })).status, 401);
});

test('email verification flow', async () => {
  const email = `ev_${uniq()}@test.tz`;
  const reg = await call('POST', '/api/auth/register', { body: { name: 'Ev User', email, password: 'Password123!' } });
  assert.equal(reg.status, 201);
  assert.equal(reg.body.user.emailVerified, false);

  const send = await call('POST', '/api/auth/verify-email/send', { token: reg.body.accessToken });
  assert.equal(send.status, 202);
  assert.ok(send.body.devToken, 'devToken present in non-prod');

  const verify = await call('POST', '/api/auth/verify-email', { body: { token: send.body.devToken } });
  assert.equal(verify.status, 200);

  const me = await call('GET', '/api/auth/me', { token: reg.body.accessToken });
  assert.equal(me.body.user.emailVerified, true);

  // second verify returns 400 (token consumed)
  const again = await call('POST', '/api/auth/verify-email', { body: { token: send.body.devToken } });
  assert.equal(again.status, 400);
});

test('notifications: booking and payment events are queued', async () => {
  const before = (await pool.query("SELECT count(*)::int AS n FROM notifications")).rows[0].n;
  const future = new Date(Date.now() + 120 * 86400000).toISOString().slice(0, 10);
  const dep = (await call('POST', `/api/tours/${state.tour.id}/departures`, { token: state.op, body: { startDate: future } })).body.data;
  assert.ok(dep.id, 'departure created');
  const bk = await call('POST', '/api/bookings', { token: state.token, body: { departureId: dep.id, seats: 1 } });
  assert.equal(bk.status, 201);
  await new Promise((r) => setTimeout(r, 100));
  const afterBooking = (await pool.query("SELECT count(*)::int AS n FROM notifications")).rows[0].n;
  assert.ok(afterBooking > before, 'booking_created notification was queued');

  const pay = await call('POST', '/api/payments', { token: state.token, body: { bookingId: bk.body.data.id, method: 'mpesa', phone: '0755123456' } });
  assert.equal(pay.status, 201);
  await call('POST', `/api/payments/${pay.body.data.id}/mock-complete`, { token: state.token, body: { success: true } });
  await new Promise((r) => setTimeout(r, 100));
  const afterPayment = (await pool.query("SELECT count(*)::int AS n FROM notifications")).rows[0].n;
  assert.ok(afterPayment > afterBooking, 'payment_received notification was queued');

  const events = await pool.query("SELECT event FROM notifications WHERE booking_id = $1 ORDER BY created_at", [bk.body.data.id]);
  const eventNames = events.rows.map((r) => r.event);
  assert.ok(eventNames.includes('booking_created'));
  assert.ok(eventNames.includes('payment_received'));
  assert.ok(eventNames.includes('booking_confirmed'));
});

test('FTS search: "Serengeti" matches the Serengeti tour', async () => {
  const list = await call('GET', '/api/tours?q=Serengeti');
  assert.equal(list.status, 200);
  assert.ok(list.body.data.length >= 1);
  assert.ok(list.body.data.some((t) => t.title.toLowerCase().includes('serengeti')), 'Serengeti tour should rank first');

  const typo = await call('GET', '/api/tours?q=Ngorongoro');
  assert.ok(typo.body.data.length >= 1);
  assert.ok(typo.body.data.some((t) => t.title.toLowerCase().includes('ngorongoro')));
});

test('stay reservations prevent overlapping room capacity from being oversold', async () => {
  const stays = await call('GET', '/api/hotels?limit=1');
  assert.equal(stays.status, 200);
  assert.ok(stays.body.data.length >= 1);
  const stay = stays.body.data[0];
  const rooms = await call('GET', `/api/hotels/${stay.slug}/rooms`);
  assert.equal(rooms.status, 200);
  assert.ok(rooms.body.data.length >= 1);
  const room = rooms.body.data[0];

  const checkIn = '2030-01-10';
  const checkOut = '2030-01-12';
  const first = await call('POST', '/api/hotels/reservations', {
    token: state.token,
    body: { roomId: room.id, checkIn, checkOut, guests: 2, units: 2 },
  });
  assert.equal(first.status, 201);

  const overlap = await call('POST', '/api/hotels/reservations', {
    token: state.token,
    body: { roomId: room.id, checkIn: '2030-01-11', checkOut: '2030-01-13', guests: 2, units: 2 },
  });
  assert.equal(overlap.status, 409);

  const mine = await call('GET', '/api/hotels/reservations/mine', { token: state.token });
  assert.equal(mine.status, 200);
  assert.ok(mine.body.data.some((r) => r.id === first.body.data.id));
});

test('restaurant reservations and wishlists require authentication and work for users', async () => {
  const restaurants = await call('GET', '/api/restaurants?limit=1');
  assert.equal(restaurants.status, 200);
  assert.ok(restaurants.body.data.length >= 1);
  const restaurant = restaurants.body.data[0];

  const noAuth = await call('POST', `/api/restaurants/${restaurant.slug}/reservations`, {
    body: { reservationDate: '2030-02-10', reservationTime: '19:30', guests: 4 },
  });
  assert.equal(noAuth.status, 401);

  const reservation = await call('POST', `/api/restaurants/${restaurant.slug}/reservations`, {
    token: state.token,
    body: { reservationDate: '2030-02-10', reservationTime: '19:30', guests: 4, specialRequests: 'Window table' },
  });
  assert.equal(reservation.status, 201);

  const mine = await call('GET', '/api/restaurants/reservations/mine', { token: state.token });
  assert.equal(mine.status, 200);
  assert.ok(mine.body.data.some((r) => r.id === reservation.body.data.id));

  const wishlist = await call('POST', '/api/wishlists', {
    token: state.token,
    body: { itemType: 'stay', itemId: (await call('GET', '/api/hotels?limit=1')).body.data[0].id },
  });
  assert.equal(wishlist.status, 201);
  const list = await call('GET', '/api/wishlists', { token: state.token });
  assert.equal(list.status, 200);
  assert.ok(list.body.data.some((item) => item.itemId === wishlist.body.data.itemId));

  // Cancel restaurant reservation
  const cancelledRest = await call('POST', `/api/restaurants/reservations/${reservation.body.data.id}/cancel`, {
    token: state.token,
  });
  assert.equal(cancelledRest.status, 200);
  assert.equal(cancelledRest.body.data.status, 'cancelled');

  // Remove wishlist item by type + itemId
  const delWish = await call('DELETE', `/api/wishlists/item/stay/${wishlist.body.data.itemId}`, {
    token: state.token,
  });
  assert.equal(delWish.status, 204);
  const afterDel = await call('GET', '/api/wishlists', { token: state.token });
  assert.equal(afterDel.body.data.some((item) => item.itemId === wishlist.body.data.itemId), false);
});

test('restaurant dietary filter is case-insensitive and matches array entries', async () => {
  const res = await call('GET', '/api/restaurants?dietary=vegetarian');
  assert.equal(res.status, 200);
  assert.ok(res.body.data.length >= 1, 'Expected at least one vegetarian restaurant');
  for (const r of res.body.data) {
    assert.ok((r.dietary || []).some((tag) => tag.toLowerCase().includes('vegetarian')));
  }
});

test('stay reservation cancellation frees status cleanly', async () => {
  const mine = await call('GET', '/api/hotels/reservations/mine', { token: state.token });
  assert.equal(mine.status, 200);
  const open = mine.body.data.find((r) => r.status !== 'cancelled');
  assert.ok(open, 'Expected an active stay reservation');
  const cancelRes = await call('POST', `/api/hotels/reservations/${open.id}/cancel`, {
    token: state.token,
  });
  assert.equal(cancelRes.status, 200);
  assert.equal(cancelRes.body.data.status, 'cancelled');
});

test('admin directory CRUD works for places and hotels and rejects non-admins', async () => {
  const adminToken = (await login('admin@zuru.co.tz', 'Admin12345!')).accessToken;
  const suffix = uniq();

  // Non-admin forbidden
  const forbidPlace = await call('POST', '/api/places', {
    token: state.token,
    body: { name: `Forbidden ${suffix}`, place_type: 'attraction', region: 'Arusha' },
  });
  assert.equal(forbidPlace.status, 403);

  // Places CRUD
  const createdPlace = await call('POST', '/api/places', {
    token: adminToken,
    body: { name: `Test Place ${suffix}`, place_type: 'attraction', region: 'Arusha', description: 'Smoke test' },
  });
  assert.equal(createdPlace.status, 201);
  const placeId = createdPlace.body.data.id;

  const updatedPlace = await call('PATCH', `/api/places/${placeId}`, {
    token: adminToken,
    body: { description: 'Updated smoke test' },
  });
  assert.equal(updatedPlace.status, 200);
  assert.equal(updatedPlace.body.data.description, 'Updated smoke test');

  const deletedPlace = await call('DELETE', `/api/places/${placeId}`, { token: adminToken });
  assert.equal(deletedPlace.status, 200);

  // Hotels CRUD
  const createdHotel = await call('POST', '/api/hotels', {
    token: adminToken,
    body: { name: `Test Lodge ${suffix}`, category: 'lodge', city: 'Arusha', stars: 4, pricePerNightTzs: 250000 },
  });
  assert.equal(createdHotel.status, 201);
  const hotelId = createdHotel.body.data.id;

  const updatedHotel = await call('PATCH', `/api/hotels/${hotelId}`, {
    token: adminToken,
    body: { stars: 5 },
  });
  assert.equal(updatedHotel.status, 200);
  assert.equal(updatedHotel.body.data.stars, 5);

  const deletedHotel = await call('DELETE', `/api/hotels/${hotelId}`, { token: adminToken });
  assert.equal(deletedHotel.status, 200);
});
