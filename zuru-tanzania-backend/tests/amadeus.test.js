const test = require('node:test');
const assert = require('node:assert/strict');
const { searchAmadeusFlights } = require('../src/modules/flights/amadeus.service');

const config = {
  clientId: 'amadeus-test-client',
  clientSecret: 'amadeus-test-secret',
  baseUrl: 'https://test.api.amadeus.com',
  currency: 'TZS',
};

const offer = {
  id: 'offer-1',
  itineraries: [{
    duration: 'PT1H20M',
    segments: [{
      id: 'segment-1',
      carrierCode: 'PW',
      number: '721',
      departure: { iataCode: 'DAR', at: '2027-01-15T08:30:00' },
      arrival: { iataCode: 'ZNZ', at: '2027-01-15T09:50:00' },
    }],
  }],
  price: { grandTotal: '125000.00', currency: 'TZS' },
  travelerPricings: [{
    fareDetailsBySegment: [{
      segmentId: 'segment-1',
      cabin: 'ECONOMY',
      includedCheckedBags: { quantity: 1 },
    }],
  }],
};

const jsonResponse = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

test('searchAmadeusFlights authenticates and maps live offers', async () => {
  const requests = [];
  const fetchImpl = async (url, options) => {
    requests.push({ url: String(url), options });
    if (String(url).endsWith('/v1/security/oauth2/token')) {
      return jsonResponse({ access_token: 'test-token', expires_in: 3600 });
    }
    return jsonResponse({
      data: [offer],
      dictionaries: { carriers: { PW: 'Precision Air' } },
    });
  };

  const results = await searchAmadeusFlights({
    origin: 'DAR',
    destination: 'ZNZ',
    departureDate: '2027-01-15',
    cabin: 'economy',
  }, config, fetchImpl);

  assert.equal(requests.length, 2);
  assert.equal(requests[0].options.method, 'POST');
  assert.match(requests[0].options.body.toString(), /grant_type=client_credentials/);
  assert.match(requests[1].url, /originLocationCode=DAR/);
  assert.match(requests[1].url, /currencyCode=TZS/);
  assert.equal(requests[1].options.headers.authorization, 'Bearer test-token');
  assert.deepEqual(results[0], {
    id: 'offer-1',
    airline: 'Precision Air',
    flightNumber: 'PW721',
    departure: { airport: 'DAR', city: 'DAR', date: '2027-01-15', time: '08:30' },
    arrival: { airport: 'ZNZ', city: 'ZNZ', time: '09:50' },
    duration: '1h 20m',
    stops: 0,
    stopsText: 'Non-stop',
    cabin: 'economy',
    price: 125000,
    currency: 'TZS',
    baggage: '1 checked bag',
    available: true,
  });
});

test('searchAmadeusFlights reuses a valid access token', async () => {
  const cacheConfig = { ...config, clientId: 'amadeus-cache-test-client' };
  let tokenRequests = 0;
  const fetchImpl = async (url) => {
    if (String(url).endsWith('/v1/security/oauth2/token')) {
      tokenRequests += 1;
      return jsonResponse({ access_token: 'cached-test-token', expires_in: 3600 });
    }
    return jsonResponse({ data: [] });
  };
  const search = {
    origin: 'DAR',
    destination: 'ZNZ',
    departureDate: '2027-01-15',
  };

  await searchAmadeusFlights(search, cacheConfig, fetchImpl);
  await searchAmadeusFlights(search, cacheConfig, fetchImpl);
  assert.equal(tokenRequests, 1);
});

test('searchAmadeusFlights surfaces provider errors without returning demo data', async () => {
  const fetchImpl = async (url) => (
    String(url).endsWith('/v1/security/oauth2/token')
      ? jsonResponse({ access_token: 'failure-test-token', expires_in: 3600 })
      : jsonResponse({ errors: [{ code: 38190 }] }, 401)
  );
  await assert.rejects(
    searchAmadeusFlights({
      origin: 'DAR',
      destination: 'ZNZ',
      departureDate: '2027-01-15',
    }, { ...config, clientId: 'amadeus-failure-test-client' }, fetchImpl),
    (error) => error.status === 502 && error.code === 'BAD_GATEWAY'
  );
});
