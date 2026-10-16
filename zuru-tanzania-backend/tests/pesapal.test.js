// Unit tests for the Pesapal API 3.0 provider. Network is stubbed at global.fetch;
// request shapes, token caching, status mapping and error handling are asserted
// against the contracts documented at developer.pesapal.com.
process.env.NODE_ENV = 'test';
process.env.PESAPAL_CONSUMER_KEY = 'ck-test';
process.env.PESAPAL_CONSUMER_SECRET = 'cs-test';
process.env.PESAPAL_ENV = 'sandbox';
process.env.PESAPAL_CALLBACK_URL = 'https://api.example.test';
process.env.PESAPAL_RETURN_URL = 'https://shop.example.test/return';

const test = require('node:test');
const assert = require('node:assert/strict');

const pesapal = require('../src/modules/payments/providers/pesapal');

let calls = [];
let handler = null;
const realFetch = global.fetch;
global.fetch = async (url, opts = {}) => {
  const u = String(url);
  calls.push({ url: u, method: opts.method || 'GET', body: opts.body ? JSON.parse(opts.body) : null, headers: opts.headers || {} });
  return handler(u, opts);
};
test.after(() => { global.fetch = realFetch; });

const json = (obj, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  text: async () => JSON.stringify(obj),
});

const payment = {
  id: '11111111-2222-3333-4444-555555555555',
  amount_tzs: 25000,
  phone: '255712345678',
};
const booking = { reference: 'ZR-TEST01' };
const user = { email: 'a@b.test', name: 'Amina Juma' };

test('initiate: token requested, IPN registered once, order body matches docs', async () => {
  handler = (u) => {
    if (u.includes('/Auth/RequestToken')) {
      return json({ token: 'tok-1', expiryDate: new Date(Date.now() + 5 * 60000).toISOString(), status: '200' });
    }
    if (u.includes('/URLSetup/RegisterIPN')) return json({ ipn_id: 'ipn-1', status: '200' });
    if (u.includes('/Transactions/SubmitOrderRequest')) {
      return json({ order_tracking_id: 'track-1', merchant_reference: 'x', redirect_url: 'https://cybqa.pesapal.com/pay/1', status: '200' });
    }
    throw new Error(`unexpected url: ${u}`);
  };

  const res = await pesapal.initiate({ payment, booking, user });
  assert.equal(res.providerRef, 'track-1');
  assert.equal(res.checkoutUrl, 'https://cybqa.pesapal.com/pay/1');

  const token = calls.find((c) => c.url.includes('/Auth/RequestToken'));
  assert.deepEqual(token.body, { consumer_key: 'ck-test', consumer_secret: 'cs-test' });

  const ipn = calls.find((c) => c.url.includes('/URLSetup/RegisterIPN'));
  assert.deepEqual(ipn.body, { url: 'https://api.example.test/api/payments/callback/pesapal', ipn_notification_type: 'POST' });

  const order = calls.find((c) => c.url.includes('/Transactions/SubmitOrderRequest'));
  assert.equal(order.url.startsWith('https://cybqa.pesapal.com/pesapalv3/api/'), true, 'sandbox base URL');
  assert.equal(order.body.id, '11111111222233334444555555555555', 'merchant ref = payment id, alphanumeric, <=50');
  assert.equal(order.body.currency, 'TZS');
  assert.equal(order.body.amount, 25000);
  assert.equal(order.body.callback_url, 'https://shop.example.test/return');
  assert.equal(order.body.notification_id, 'ipn-1');
  assert.equal(order.body.billing_address.phone_number, '255712345678');
  assert.equal(order.body.billing_address.email_address, 'a@b.test');
  assert.equal(order.body.billing_address.country_code, 'TZ');
});

test('initiate: reuses cached token and IPN id on the second order', async () => {
  const before = calls.filter((c) => c.url.includes('/Auth/RequestToken')).length;
  const beforeIpn = calls.filter((c) => c.url.includes('/URLSetup/RegisterIPN')).length;
  await pesapal.initiate({ payment: { ...payment, id: '21111111-2222-3333-4444-555555555555' }, booking, user });
  assert.equal(calls.filter((c) => c.url.includes('/Auth/RequestToken')).length, before, 'token cached (5-min validity)');
  assert.equal(calls.filter((c) => c.url.includes('/URLSetup/RegisterIPN')).length, beforeIpn, 'IPN id cached');
});

test('query: maps GetTransactionStatus status_code per docs (1/2/3/0)', async () => {
  const cases = [
    [1, 'successful'],
    [2, 'failed'],
    [3, 'failed'],
    [0, null], // INVALID: unpaid/not found -> no news
    [99, null], // unknown: conservative
  ];
  for (const [code, expected] of cases) {
    handler = () => json({
      status_code: code,
      amount: 25000,
      currency: 'TZS',
      payment_status_description: 'x',
      confirmation_code: 'conf-1',
      payment_method: 'M-PESA',
      status: '200',
    });
    const r = await pesapal.query({ providerRef: 'track-1' });
    if (expected === null) {
      assert.equal(r, null, `status_code ${code} -> null`);
    } else {
      assert.equal(r.status, expected, `status_code ${code} -> ${expected}`);
      if (code === 1) assert.equal(r.amountTzs, 25000, 'completed payment carries the paid amount');
      assert.equal(r.raw.status_code, code, 'raw status kept for payments.raw audit trail');
    }
  }
  const statusCall = calls.filter((c) => c.url.includes('/Transactions/GetTransactionStatus')).pop();
  assert.equal(statusCall.url.includes('orderTrackingId=track-1'), true, 'tracking id sent as query param');
  assert.equal(statusCall.headers.Accept, 'application/json', 'docs require Accept: application/json');
  assert.match(statusCall.headers.Authorization || '', /^Bearer /, 'authenticated with bearer token');
});

test('query: retries once with a forced token refresh on 401', async () => {
  let statusHits = 0;
  handler = (u) => {
    if (u.includes('/Auth/RequestToken')) {
      return json({ token: `tok-${++tokenHits}`, expiryDate: new Date(Date.now() + 5 * 60000).toISOString(), status: '200' });
    }
    if (u.includes('/Transactions/GetTransactionStatus')) {
      statusHits += 1;
      return statusHits === 1 ? json({}, 401) : json({ status_code: 2, amount: 25000, status: '200' });
    }
    throw new Error(`unexpected url: ${u}`);
  };
  let tokenHits = 0;
  const r = await pesapal.query({ providerRef: 'track-1' });
  assert.equal(r.status, 'failed');
  assert.equal(statusHits, 2, 'status queried again after refresh');
  assert.equal(tokenHits, 1, 'exactly one forced token refresh');
});

test('initiate: gateway auth errors surface as AppError 502 with the Pesapal message', async () => {
  handler = () => json({ error: { error_type: 'api_error', code: 'invalid_consumer_key_or_secret_provided', message: 'Invalid Access Credentials provided' }, status: '500' });
  await assert.rejects(
    () => pesapal.initiate({ payment, booking, user }),
    (err) => err.status === 502 && /Invalid Access Credentials/.test(err.message)
  );
});
