const AppError = require('../../utils/AppError');

const tokenCache = new Map();
const REQUEST_TIMEOUT_MS = 10000;

const getJson = async (fetchImpl, url, options) => {
  let response;
  try {
    response = await fetchImpl(url, {
      ...options,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw AppError.badGateway('Amadeus flight search is temporarily unavailable');
  }

  let body;
  try {
    body = await response.json();
  } catch {
    throw AppError.badGateway('Amadeus returned an invalid response');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw AppError.badGateway('Amadeus returned an invalid response');
  }
  if (!response.ok) {
    throw AppError.badGateway('Amadeus flight search failed; check provider credentials and search parameters');
  }
  return body;
};

async function getAccessToken(config, fetchImpl) {
  const cacheKey = `${config.baseUrl}:${config.clientId}`;
  const cached = tokenCache.get(cacheKey);
  if (cached?.accessToken && cached.expiresAt > Date.now() + 60000) return cached.accessToken;
  if (cached?.pending) return cached.pending;

  const pending = getJson(
    fetchImpl,
    `${config.baseUrl}/v1/security/oauth2/token`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: config.clientId,
        client_secret: config.clientSecret,
      }),
    }
  ).then((body) => {
    if (!body.access_token || !Number.isFinite(Number(body.expires_in))) {
      throw AppError.badGateway('Amadeus returned an invalid access token response');
    }
    tokenCache.set(cacheKey, {
      accessToken: body.access_token,
      expiresAt: Date.now() + Number(body.expires_in) * 1000,
    });
    return body.access_token;
  }).catch((error) => {
    tokenCache.delete(cacheKey);
    throw error;
  });

  tokenCache.set(cacheKey, { pending });
  return pending;
}

const durationText = (duration = '') => duration
  .replace(/^PT/, '')
  .replace(/H/, 'h ')
  .replace(/M$/, 'm')
  .trim();

function formatOffer(offer, dictionaries = {}) {
  const segments = offer.itineraries?.[0]?.segments || [];
  if (segments.length === 0) return null;

  const first = segments[0];
  const last = segments[segments.length - 1];
  if (!first.departure?.at || !last.arrival?.at) return null;
  const stops = Math.max(0, segments.length - 1);
  const fareDetails = offer.travelerPricings?.[0]?.fareDetailsBySegment?.[0];
  const cabin = (fareDetails?.cabin || 'ECONOMY').toLowerCase();
  const checkedBags = fareDetails?.includedCheckedBags?.quantity;
  const carrier = dictionaries.carriers?.[first.carrierCode] || first.carrierCode;

  return {
    id: String(offer.id),
    airline: carrier,
    flightNumber: `${first.carrierCode}${first.number}`,
    departure: {
      airport: first.departure.iataCode,
      city: first.departure.iataCode,
      date: first.departure.at.slice(0, 10),
      time: first.departure.at.slice(11, 16),
    },
    arrival: {
      airport: last.arrival.iataCode,
      city: last.arrival.iataCode,
      time: last.arrival.at.slice(11, 16),
    },
    duration: durationText(offer.itineraries[0].duration),
    stops,
    stopsText: stops === 0 ? 'Non-stop' : `${stops} ${stops === 1 ? 'stop' : 'stops'}`,
    cabin,
    price: Number(offer.price?.grandTotal),
    currency: offer.price?.currency,
    baggage: Number.isInteger(checkedBags)
      ? `${checkedBags} checked ${checkedBags === 1 ? 'bag' : 'bags'}`
      : '',
    available: true,
  };
}

async function searchAmadeusFlights(criteria, config, fetchImpl = globalThis.fetch) {
  if (!config.clientId || !config.clientSecret) {
    throw new AppError(503, 'Amadeus flight search is not configured', 'FLIGHT_PROVIDER_NOT_CONFIGURED');
  }

  const accessToken = await getAccessToken(config, fetchImpl);
  const params = new URLSearchParams({
    originLocationCode: criteria.origin,
    destinationLocationCode: criteria.destination,
    departureDate: criteria.departureDate,
    adults: '1',
    currencyCode: config.currency || 'TZS',
    max: '250',
  });
  if (criteria.cabin) {
    params.set('travelClass', criteria.cabin.toUpperCase());
  }
  if (criteria.maxPrice !== undefined) {
    params.set('maxPrice', String(criteria.maxPrice));
  }

  const body = await getJson(
    fetchImpl,
    `${config.baseUrl}/v2/shopping/flight-offers?${params}`,
    { headers: { authorization: `Bearer ${accessToken}` } }
  );
  return (body.data || [])
    .map((offer) => formatOffer(offer, body.dictionaries))
    .filter((offer) => offer && Number.isFinite(offer.price));
}

module.exports = { searchAmadeusFlights };
