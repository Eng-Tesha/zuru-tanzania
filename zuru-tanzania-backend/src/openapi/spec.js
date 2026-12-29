const env = require('../config/env');

const uuid = { type: 'string', format: 'uuid' };
const tz = { type: 'number', format: 'double', description: 'Amount in Tanzanian shillings (TZS)' };

const err = (description) => ({
  description,
  content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
});

const ref = (name) => ({ $ref: `#/components/schemas/${name}` });

const schemas = {
  Error: {
    type: 'object',
    properties: {
      error: {
        type: 'object',
        required: ['code', 'message'],
        properties: {
          code: { type: 'string' },
          message: { type: 'string' },
          details: { type: 'array', items: { type: 'object', properties: { path: { type: 'string' }, message: { type: 'string' } } } },
        },
      },
    },
  },
  PageMeta: {
    type: 'object',
    properties: {
      page: { type: 'integer' }, limit: { type: 'integer' },
      total: { type: 'integer' }, totalPages: { type: 'integer' },
    },
  },
  User: {
    type: 'object',
    properties: {
      id: uuid, name: { type: 'string' }, email: { type: 'string', format: 'email' },
      phone: { type: ['string', 'null'] },
      role: { type: 'string', enum: ['user', 'operator', 'admin'] },
      avatarUrl: { type: ['string', 'null'] },
      emailVerified: { type: 'boolean' },
    },
  },
  Destination: {
    type: 'object',
    properties: {
      id: uuid, name: { type: 'string' }, slug: { type: 'string' },
      region: { type: 'string' }, description: { type: 'string' },
      latitude: { type: ['number', 'null'] }, longitude: { type: ['number', 'null'] },
      coverImage: { type: ['string', 'null'] }, isPublished: { type: 'boolean' },
    },
  },
  Place: {
    type: 'object',
    properties: {
      id: uuid, name: { type: 'string' }, slug: { type: 'string' },
      placeType: { type: 'string', enum: ['national_park', 'historic_site', 'beach', 'attraction', 'museum'] },
      region: { type: 'string' }, description: { type: 'string' },
      latitude: { type: ['number', 'null'] }, longitude: { type: ['number', 'null'] },
      coverImage: { type: ['string', 'null'] }, offerings: { type: 'array', items: { type: 'string' } },
      isPublished: { type: 'boolean' }, publishedAt: { type: ['string', 'null'] },
    },
  },
  PriceTier: {
    type: 'object',
    properties: {
      id: uuid, label: { type: 'string' },
      travellerType: { type: 'string', enum: ['adult', 'child', 'resident', 'non_resident'] },
      priceTzs: tz, minAge: { type: ['integer', 'null'] }, maxAge: { type: ['integer', 'null'] },
      isActive: { type: 'boolean' },
    },
  },
  Departure: {
    type: 'object',
    properties: {
      id: uuid, startDate: { type: 'string', format: 'date' },
      capacity: { type: 'integer' }, seatsLeft: { type: 'integer' }, priceTzs: tz,
    },
  },
  Tour: {
    type: 'object',
    properties: {
      id: uuid, slug: { type: 'string' }, title: { type: 'string' },
      description: { type: 'string' },
      category: { type: 'string', enum: ['safari', 'beach', 'culture', 'hiking', 'diving', 'wildlife', 'city'] },
      difficulty: { type: 'string', enum: ['easy', 'moderate', 'challenging'] },
      durationDays: { type: 'integer' }, priceTzs: tz, maxCapacity: { type: 'integer' },
      inclusions: { type: 'array', items: { type: 'string' } },
      coverImage: { type: ['string', 'null'] },
      rating: { type: 'number' }, reviewCount: { type: 'integer' },
      destination: ref('Destination'),
      priceTiers: { type: 'array', items: ref('PriceTier') },
      departures: { type: 'array', items: ref('Departure') },
    },
  },
  Traveller: {
    type: 'object',
    properties: {
      id: uuid, fullName: { type: 'string' },
      age: { type: ['integer', 'null'] }, nationality: { type: ['string', 'null'] },
      passportNumber: { type: ['string', 'null'] }, isLead: { type: 'boolean' },
    },
  },
  Payment: {
    type: 'object',
    properties: {
      id: uuid, bookingId: uuid,
      method: { type: 'string', enum: ['mpesa', 'tigopesa', 'airtelmoney', 'halopesa'] },
      phone: { type: 'string' }, amountTzs: tz,
      status: { type: 'string', enum: ['pending', 'successful', 'failed', 'refunded'] },
      providerRef: { type: ['string', 'null'] },
      refundRef: { type: ['string', 'null'] },
      refundedAt: { type: ['string', 'null'], format: 'date-time' },
      refundError: { type: ['string', 'null'] },
      createdAt: { type: 'string', format: 'date-time' },
    },
  },
  Booking: {
    type: 'object',
    properties: {
      id: uuid, reference: { type: 'string' },
      status: { type: 'string', enum: ['pending', 'confirmed', 'cancelled', 'completed'] },
      seats: { type: 'integer' }, totalTzs: tz, discountTzs: tz,
      amountPaidTzs: tz, amountDueTzs: tz,
      depositTzs: { ...tz, description: 'When set, paying this much confirms the booking' },
      promoCode: { type: ['string', 'null'] },
      priceTier: { oneOf: [ref('PriceTier'), { type: 'null' }] },
      startDate: { type: 'string', format: 'date' },
      notes: { type: ['string', 'null'] },
      tour: ref('Tour'), customer: ref('User'),
      travellers: { type: 'array', items: ref('Traveller') },
      payments: { type: 'array', items: ref('Payment') },
      createdAt: { type: 'string', format: 'date-time' },
    },
  },
  Review: {
    type: 'object',
    properties: {
      id: uuid, tourId: uuid, rating: { type: 'integer', minimum: 1, maximum: 5 },
      comment: { type: 'string' }, userName: { type: 'string' },
      createdAt: { type: 'string', format: 'date-time' },
    },
  },
  PromoCode: {
    type: 'object',
    properties: {
      id: uuid, code: { type: 'string' }, description: { type: 'string' },
      discountType: { type: 'string', enum: ['percent', 'fixed'] },
      discountValue: { type: 'number' },
      minTotalTzs: { type: ['number', 'null'] },
      maxRedemptions: { type: ['integer', 'null'] }, redemptions: { type: 'integer' },
      startsAt: { type: ['string', 'null'], format: 'date' },
      expiresAt: { type: ['string', 'null'], format: 'date' },
      isActive: { type: 'boolean' },
    },
  },
};

function buildPaths() {
  const auth = { tags: ['Auth'], security: [] };
  const id = (n = 'id', d = 'Resource id') => ({
    name: n, in: 'path', required: true, description: d, schema: uuid,
  });
  const page = [
    { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
    { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 } },
  ];
  const listOf = (item) => ({
    type: 'object',
    properties: { data: { type: 'array', items: item }, meta: ref('PageMeta') },
  });

  const p = {};

  p['/health'] = { get: { tags: ['Admin'], security: [], summary: 'Liveness and database check', responses: { 200: { description: 'OK' }, 503: { description: 'Degraded' } } } };

  p['/api/config'] = { get: { tags: ['Config'], security: [], summary: 'Public runtime feature flags', description: 'Non-secret flags the frontend uses to decide which flows to render. `{ data: { payments: { provider, mockCheckoutEnabled }, ai: { enabled, configured }, google: { enabled, clientId }, uploads: { maxMb, publicBaseUrl } } }`.', responses: { 200: { description: 'Runtime config' } } } };

  p['/api/auth/register'] = { post: { ...auth, summary: 'Create an account (always a regular user)', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['name', 'email', 'password'], properties: { name: { type: 'string' }, email: { type: 'string', format: 'email' }, phone: { type: 'string' }, password: { type: 'string' } } } } } }, responses: { 201: { description: 'Tokens issued' }, 400: err('Validation failed or email taken'), 429: err('Rate limited') } } };
  p['/api/auth/login'] = { post: { ...auth, summary: 'Exchange credentials for tokens', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string', format: 'email' }, password: { type: 'string' } } } } } }, responses: { 200: { description: 'Tokens issued' }, 401: err('Invalid email or password'), 403: err('Account deactivated') } } };
  p['/api/auth/google'] = { post: { ...auth, summary: 'Sign in with a Google ID token', description: 'Verifies the Google Identity Services credential against Google tokeninfo, checks audience/issuer/email_verified/expiry, then finds or creates the user by email and issues tokens.', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['credential'], properties: { credential: { type: 'string' } } } } } }, responses: { 200: { description: 'Tokens issued' }, 401: err('Invalid Google token'), 403: err('Account deactivated'), 429: err('Rate limited'), 502: err('Google unreachable'), 503: err('Google sign-in not configured') } } };
  p['/api/auth/refresh'] = { post: { ...auth, summary: 'Rotate tokens', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['refreshToken'], properties: { refreshToken: { type: 'string' } } } } } }, responses: { 200: { description: 'New token pair' }, 401: err('Invalid or expired refresh token') } } };
  p['/api/auth/logout'] = { post: { ...auth, summary: 'Revoke one refresh token', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['refreshToken'], properties: { refreshToken: { type: 'string' } } } } } }, responses: { 204: { description: 'Revoked' } } } };
  p['/api/auth/logout-all'] = { post: { tags: ['Auth'], summary: 'Revoke every refresh token for the caller', responses: { 204: { description: 'Revoked' }, 401: err('Unauthenticated') } } };
  p['/api/auth/forgot-password'] = { post: { ...auth, summary: 'Email a single-use reset link', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['email'], properties: { email: { type: 'string', format: 'email' } } } } } }, responses: { 202: { description: 'Link sent if account exists' } } } };
  p['/api/auth/reset-password'] = { post: { ...auth, summary: 'Consume a reset token and set a new password', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['token', 'password'], properties: { token: { type: 'string' }, password: { type: 'string' } } } } } }, responses: { 200: { description: 'Password updated' }, 400: err('Invalid or expired reset link') } } };
  p['/api/auth/verify-email/send'] = { post: { tags: ['Auth'], summary: 'Send an email verification link', responses: { 202: { description: 'Link sent' }, 429: err('A link was already sent') } } };
  p['/api/auth/verify-email'] = { post: { ...auth, summary: 'Consume a verification token', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['token'], properties: { token: { type: 'string' } } } } } }, responses: { 200: { description: 'Email verified' }, 400: err('Invalid or expired link') } } };
  p['/api/auth/me'] = { get: { tags: ['Auth'], summary: 'The signed-in user', responses: { 200: { description: 'User object' }, 401: err('Unauthenticated') } }, patch: { tags: ['Auth'], summary: 'Update name, phone or avatar', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { name: { type: 'string' }, phone: { type: 'string' }, avatarUrl: { type: 'string', format: 'url' } } } } } }, responses: { 200: { description: 'Updated user' } } } };
  p['/api/auth/change-password'] = { post: { tags: ['Auth'], summary: 'Change password', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['currentPassword', 'newPassword'], properties: { currentPassword: { type: 'string' }, newPassword: { type: 'string' } } } } } }, responses: { 204: { description: 'Changed; all sessions revoked' }, 401: err('Current password is incorrect') } } };

  p['/api/destinations'] = { get: { tags: ['Destinations'], security: [], summary: 'List destinations', parameters: page, responses: { 200: { description: 'List' } } }, post: { tags: ['Destinations'], summary: 'Create a destination (admin)', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['name', 'region'], properties: { name: { type: 'string' }, region: { type: 'string' }, description: { type: 'string' }, latitude: { type: 'number' }, longitude: { type: 'number' }, coverImage: { type: 'string' } } } } } }, responses: { 201: { description: 'Created' }, 403: err('Admin only') } } };
  p['/api/destinations/regions'] = { get: { tags: ['Destinations'], security: [], summary: 'Distinct regions', responses: { 200: { description: 'Region list' } } } };
  p['/api/destinations/{idOrSlug}'] = { get: { tags: ['Destinations'], security: [], summary: 'Destination detail', parameters: [{ name: 'idOrSlug', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Detail' }, 404: err('Not found') } }, patch: { tags: ['Destinations'], summary: 'Update (admin)', parameters: [id()], responses: { 200: { description: 'Updated' } } }, delete: { tags: ['Destinations'], summary: 'Delete (admin)', parameters: [id()], responses: { 204: { description: 'Deleted' }, 409: err('Has tours') } } };

  p['/api/hotels'] = { get: { tags: ['Stays'], security: [], summary: 'Search accommodation', parameters: [ ...page, { name: 'city', in: 'query', schema: { type: 'string' } }, { name: 'category', in: 'query', schema: { type: 'string' } }, { name: 'q', in: 'query', schema: { type: 'string' } } ], responses: { 200: { description: 'Stay list' } } } };
  p['/api/hotels/{idOrSlug}'] = { get: { tags: ['Stays'], security: [], summary: 'Accommodation detail', parameters: [{ name: 'idOrSlug', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Stay detail' }, 404: err('Not found') } } };
  p['/api/hotels/{idOrSlug}/rooms'] = { get: { tags: ['Stays'], security: [], summary: 'Available room types', parameters: [{ name: 'idOrSlug', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Room inventory' } } } };
  p['/api/hotels/reservations'] = { post: { tags: ['Stays'], summary: 'Create an overlap-safe stay reservation', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['roomId', 'checkIn', 'checkOut', 'guests'], properties: { roomId: uuid, checkIn: { type: 'string', format: 'date' }, checkOut: { type: 'string', format: 'date' }, guests: { type: 'integer' }, units: { type: 'integer', default: 1 }, notes: { type: 'string' } } } } } }, responses: { 201: { description: 'Reservation created' }, 409: err('Not enough inventory') } } };
  p['/api/hotels/reservations/mine'] = { get: { tags: ['Stays'], summary: "The caller's stay reservations", responses: { 200: { description: 'Reservation list' } } } };

  p['/api/flights'] = { get: { tags: ['Flights'], security: [], summary: 'Search available flight inventory', description: 'Only demo/provider-fed rows are available. Live inventory requires an OTA or airline provider integration.', parameters: [ ...page, { name: 'origin', in: 'query', schema: { type: 'string' } }, { name: 'destination', in: 'query', schema: { type: 'string' } }, { name: 'departureDate', in: 'query', schema: { type: 'string', format: 'date' } }, { name: 'cabin', in: 'query', schema: { type: 'string', enum: ['economy', 'business', 'first'] } } ], responses: { 200: { description: 'Flight offer list' } } } };

  p['/api/restaurants'] = { get: { tags: ['Restaurants'], security: [], summary: 'Search restaurants', parameters: [ ...page, { name: 'city', in: 'query', schema: { type: 'string' } }, { name: 'cuisine', in: 'query', schema: { type: 'string' } }, { name: 'q', in: 'query', schema: { type: 'string' } } ], responses: { 200: { description: 'Restaurant list' } } } };
  p['/api/restaurants/{idOrSlug}/reservations'] = { post: { tags: ['Restaurants'], summary: 'Create a table reservation', parameters: [{ name: 'idOrSlug', in: 'path', required: true, schema: { type: 'string' } }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['reservationDate', 'reservationTime', 'guests'], properties: { reservationDate: { type: 'string', format: 'date' }, reservationTime: { type: 'string' }, guests: { type: 'integer' }, specialRequests: { type: 'string' } } } } } }, responses: { 201: { description: 'Reservation created' } } } };
  p['/api/restaurants/reservations/mine'] = { get: { tags: ['Restaurants'], summary: "The caller's restaurant reservations", responses: { 200: { description: 'Reservation list' } } } };

  p['/api/wishlists'] = { get: { tags: ['Wishlists'], summary: 'Saved travel items', responses: { 200: { description: 'Wishlist list' } } }, post: { tags: ['Wishlists'], summary: 'Save an item', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['itemType', 'itemId'], properties: { itemType: { type: 'string', enum: ['stay', 'restaurant', 'tour', 'destination', 'place', 'flight'] }, itemId: uuid } } } } }, responses: { 201: { description: 'Saved' } } } };
  p['/api/wishlists/{id}'] = { delete: { tags: ['Wishlists'], summary: 'Remove a saved item', parameters: [id()], responses: { 204: { description: 'Removed' }, 404: err('Wishlist item not found') } } };
  p['/api/wishlists/item/{itemType}/{itemId}'] = { delete: { tags: ['Wishlists'], summary: 'Remove a saved item by type and item ID', parameters: [{ name: 'itemType', in: 'path', required: true, schema: { type: 'string' } }, { name: 'itemId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { 204: { description: 'Removed' } } } };

  p['/api/tours'] = { get: { tags: ['Tours'], security: [], summary: 'Search and filter tours', description: 'Unpublished tours visible to operators/admins only. `q` uses Postgres full-text search with trigram typo tolerance.', parameters: [ ...page, { name: 'q', in: 'query', description: 'Full-text search', schema: { type: 'string' } }, { name: 'destination', in: 'query', schema: { type: 'string' } }, { name: 'category', in: 'query', schema: { type: 'string', enum: ['safari', 'beach', 'culture', 'hiking', 'diving', 'wildlife', 'city'] } }, { name: 'difficulty', in: 'query', schema: { type: 'string', enum: ['easy', 'moderate', 'challenging'] } }, { name: 'minPrice', in: 'query', schema: { type: 'number' } }, { name: 'maxPrice', in: 'query', schema: { type: 'number' } }, { name: 'maxDays', in: 'query', schema: { type: 'integer' } }, { name: 'sort', in: 'query', schema: { type: 'string', enum: ['price_asc', 'price_desc', 'rating', 'newest', 'duration'], default: 'newest' } } ], responses: { 200: { description: 'List' } } }, post: { tags: ['Tours'], summary: 'Create a tour (operator/admin)', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['destinationId', 'title', 'durationDays', 'priceTzs'], properties: { destinationId: uuid, title: { type: 'string' }, description: { type: 'string' }, category: { type: 'string' }, difficulty: { type: 'string' }, durationDays: { type: 'integer' }, priceTzs: tz, maxCapacity: { type: 'integer' }, inclusions: { type: 'array', items: { type: 'string' } }, coverImage: { type: 'string' }, isPublished: { type: 'boolean' } } } } } }, responses: { 201: { description: 'Created' } } } };
  p['/api/tours/{idOrSlug}'] = { get: { tags: ['Tours'], security: [], summary: 'Tour detail with departures, images and price tiers', parameters: [{ name: 'idOrSlug', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Detail' }, 404: err('Not found') } }, patch: { tags: ['Tours'], summary: 'Update your tour', parameters: [id()], responses: { 200: { description: 'Updated' }, 403: err('Not your tour') } }, delete: { tags: ['Tours'], summary: 'Delete your tour', parameters: [id()], responses: { 204: { description: 'Deleted' }, 409: err('Has booking history; unpublish instead') } } };
  p['/api/tours/{id}/departures'] = { post: { tags: ['Tours'], summary: 'Add a departure date', parameters: [id()], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['startDate'], properties: { startDate: { type: 'string', format: 'date' }, capacity: { type: 'integer' }, priceOverride: tz } } } } }, responses: { 201: { description: 'Created' }, 400: err('Date is in the past') } } };
  p['/api/tours/{id}/departures/{departureId}'] = { delete: { tags: ['Tours'], summary: 'Remove a departure', parameters: [id(), id('departureId')], responses: { 204: { description: 'Deleted' }, 409: err('Has active bookings') } } };
  p['/api/tours/{id}/price-tiers'] = { get: { tags: ['Tours'], security: [], summary: 'Active price tiers', parameters: [id()], responses: { 200: { description: 'Tier list' } } }, post: { tags: ['Tours'], summary: 'Add a price tier', parameters: [id()], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['label', 'priceTzs'], properties: { label: { type: 'string' }, travellerType: { type: 'string', enum: ['adult', 'child', 'resident', 'non_resident'] }, priceTzs: tz, minAge: { type: 'integer' }, maxAge: { type: 'integer' }, isActive: { type: 'boolean' } } } } } }, responses: { 201: { description: 'Created' } } } };
  p['/api/tours/{id}/price-tiers/{tierId}'] = { delete: { tags: ['Tours'], summary: 'Retire a price tier (sets is_active=false)', parameters: [id(), id('tierId')], responses: { 204: { description: 'Retired' } } } };

  p['/api/bookings'] = { post: { tags: ['Bookings'], summary: 'Reserve seats', description: 'Seats held for 30 minutes. Pricing: departure override > price tier > tour price. depositTzs confirms once paid.', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['departureId', 'seats'], properties: { departureId: uuid, seats: { type: 'integer', minimum: 1, maximum: 20 }, travellerType: { type: 'string', enum: ['adult', 'child', 'resident', 'non_resident'] }, priceTierId: uuid, promoCode: { type: 'string' }, depositTzs: tz, notes: { type: 'string' }, ages: { type: 'array', items: { type: 'integer' } }, travellers: { type: 'array', items: { type: 'object', required: ['fullName'], properties: { fullName: { type: 'string' }, age: { type: 'integer' }, nationality: { type: 'string' }, passportNumber: { type: 'string' } } } } } } } } }, responses: { 201: { description: 'Booking created' }, 400: err('Invalid promo, deposit or tier'), 409: err('Not enough seats') } } };
  p['/api/bookings/mine'] = { get: { tags: ['Bookings'], summary: 'Your bookings', parameters: [ ...page, { name: 'status', in: 'query', schema: { type: 'string', enum: ['pending', 'confirmed', 'cancelled', 'completed'] } } ], responses: { 200: { description: 'List' } } } };
  p['/api/bookings/managed'] = { get: { tags: ['Bookings'], summary: 'Bookings on tours you operate (operators) or all (admins)', parameters: [ ...page, { name: 'status', in: 'query', schema: { type: 'string' } } ], responses: { 200: { description: 'List' } } } };
  p['/api/bookings/{id}'] = { get: { tags: ['Bookings'], summary: 'Booking detail', parameters: [id()], responses: { 200: { description: 'Detail' }, 404: err('Not found or not yours') } } };
  p['/api/bookings/{id}/travellers'] = { put: { tags: ['Bookings'], summary: 'Replace traveller manifest', description: 'Refused once payment is taken.', parameters: [id()], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['travellers'], properties: { travellers: { type: 'array', items: { type: 'object', required: ['fullName'], properties: { fullName: { type: 'string' }, age: { type: 'integer' }, nationality: { type: 'string' }, passportNumber: { type: 'string' } } } } } } } } }, responses: { 200: { description: 'Updated manifest' }, 409: err('Payment already taken') } } };
  p['/api/bookings/{id}/cancel'] = { post: { tags: ['Bookings'], summary: 'Cancel a booking', description: 'Releases seats. Collected money is NOT moved; with PAYMENT_REFUND_MODE=auto the reversal is also attempted.', parameters: [id()], responses: { 200: { description: 'Cancelled' }, 400: err('Too late to cancel online'), 409: err('Already cancelled or completed') } } };
  p['/api/bookings/{id}/complete'] = { post: { tags: ['Bookings'], summary: 'Mark completed (operator/admin)', parameters: [id()], responses: { 200: { description: 'Marked completed' }, 409: err('Only confirmed bookings can be completed') } } };

  p['/api/payments'] = { post: { tags: ['Payments'], summary: 'Start a payment', description: 'Pesapal returns checkoutUrl; send the customer there.', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['bookingId', 'method', 'phone'], properties: { bookingId: uuid, method: { type: 'string', enum: ['mpesa', 'tigopesa', 'airtelmoney', 'halopesa'] }, phone: { type: 'string' } } } } } }, responses: { 201: { description: 'Payment created' }, 404: err('Booking not found'), 409: err('Booking not pending or payment already open') } } };
  p['/api/payments/booking/{bookingId}'] = { get: { tags: ['Payments'], summary: 'Payments for a booking', parameters: [id('bookingId')], responses: { 200: { description: 'List' } } } };
  p['/api/payments/{id}/refresh'] = { post: { tags: ['Payments'], summary: 'Ask provider for status (lost callback recovery)', parameters: [id()], responses: { 200: { description: 'Status from provider' } } } };
  p['/api/payments/{id}/refund'] = { post: { tags: ['Payments'], summary: 'Refund through provider (operator/admin)', description: 'Idempotent: a second call returns the existing refund.', parameters: [id()], requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { reason: { type: 'string' } } } } } }, responses: { 200: { description: 'Refunded' }, 400: err('Provider does not support refunds'), 403: err('Not your tour'), 409: err('Not refundable') } } };
  p['/api/payments/{id}/mock-complete'] = { post: { tags: ['Payments'], summary: 'Simulate payment (dev only)', parameters: [id()], responses: { 200: { description: 'Completed' }, 404: err('Not available in this environment') } } };
  p['/api/payments/webhook'] = { post: { tags: ['Payments'], security: [], summary: 'Generic signed webhook', description: 'Requires x-signature = hex HMAC-SHA256(rawBody, PAYMENT_WEBHOOK_SECRET).', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['providerRef', 'status'], properties: { providerRef: { type: 'string' }, status: { type: 'string', enum: ['successful', 'failed'] }, amountTzs: tz } } } } }, responses: { 200: { description: 'Accepted' }, 401: err('Invalid signature') } } };
  p['/api/payments/callback/pesapal'] = { post: { tags: ['Payments'], security: [], summary: 'Pesapal IPN receiver', description: 'IPN has no status; handler queries GetTransactionStatus. Returns 500 on transient errors to trigger Pesapal retry.', responses: { 200: { description: 'Ack' }, 500: { description: 'Retry' } } } };
  p['/api/payments/callback/selcom'] = { post: { tags: ['Payments'], security: [], summary: 'Selcom signed callback', responses: { 200: { description: 'Ack' }, 401: err('Invalid signature') } } };
  p['/api/payments/callback/mpesa/{token}'] = { post: { tags: ['Payments'], security: [], summary: 'M-Pesa Daraja callback (Kenya)', description: 'Daraja callbacks are unsigned; path carries a secret. Prompts only reach 254-7xx.', parameters: [{ name: 'token', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Ack' }, 404: err('Wrong token') } } };

  p['/api/promos'] = { get: { tags: ['Promos'], summary: 'List promo codes (admin)', responses: { 200: { description: 'List' } } }, post: { tags: ['Promos'], summary: 'Create a promo code (admin)', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['code', 'discountType', 'discountValue'], properties: { code: { type: 'string' }, description: { type: 'string' }, discountType: { type: 'string', enum: ['percent', 'fixed'] }, discountValue: { type: 'number' }, minTotalTzs: tz, maxRedemptions: { type: 'integer' }, startsAt: { type: 'string', format: 'date' }, expiresAt: { type: 'string', format: 'date' } } } } } }, responses: { 201: { description: 'Created' } } } };
  p['/api/promos/validate'] = { post: { tags: ['Promos'], security: [], summary: 'Check a code against a prospective total', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['code', 'subtotalTzs'], properties: { code: { type: 'string' }, subtotalTzs: tz } } } } }, responses: { 200: { description: 'Valid or not, with reason' } } } };
  p['/api/promos/{id}'] = { patch: { tags: ['Promos'], summary: 'Update or retire a promo (admin)', parameters: [id()], responses: { 200: { description: 'Updated' } } }, delete: { tags: ['Promos'], summary: 'Delete an unused promo (admin)', parameters: [id()], responses: { 204: { description: 'Deleted' }, 409: err('Already redeemed; deactivate instead') } } };

  p['/api/tours/{tourId}/reviews'] = { get: { tags: ['Reviews'], security: [], summary: 'Reviews for a tour', parameters: [id('tourId')], responses: { 200: { description: 'List' } } }, put: { tags: ['Reviews'], summary: 'Create or update your review', parameters: [id('tourId')], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['rating'], properties: { rating: { type: 'integer', minimum: 1, maximum: 5 }, comment: { type: 'string' } } } } } }, responses: { 201: { description: 'Created' }, 403: err('No completed booking for this tour') } } };
  p['/api/reviews/{id}'] = { delete: { tags: ['Reviews'], summary: 'Delete your review', parameters: [id()], responses: { 204: { description: 'Deleted' } } } };

  p['/api/uploads/{ownerType}/{ownerId}'] = { post: { tags: ['Uploads'], summary: 'Upload images (multipart field `images`, max 5)', description: 'Magic-byte sniffed; a declared/actual MIME mismatch is rejected. Stored URLs are absolute (`PUBLIC_BASE_URL/uploads/<file>`). Authorization: destination and place = admin; tour = owning operator or admin; user = self or admin.', parameters: [{ name: 'ownerType', in: 'path', required: true, schema: { type: 'string', enum: ['destination', 'tour', 'user', 'place'] } }, { name: 'ownerId', in: 'path', required: true, description: 'Owner UUID (or slug for destination/tour/place)', schema: { type: 'string' } }], requestBody: { required: true, content: { 'multipart/form-data': { schema: { type: 'object', properties: { images: { type: 'array', items: { type: 'string', format: 'binary' } } } } } } }, responses: { 201: { description: 'Uploaded: `{ data: [{ id, ownerType, ownerId, url, filename, createdAt }] }`' }, 400: err('Not a JPEG/PNG/WebP image or validation failed'), 401: err('Unauthenticated'), 403: err('Not allowed to upload for this owner'), 404: err('Owner not found') } } };
  p['/api/uploads/{imageId}'] = { delete: { tags: ['Uploads'], summary: 'Delete an image', description: 'Allowed for the uploader, an admin, or an operator (non-user images). Also removes the stored file.', parameters: [id('imageId')], responses: { 204: { description: 'Deleted' }, 401: err('Unauthenticated'), 403: err('Not allowed'), 404: err('Not found') } } };

  p['/api/admin/stats'] = { get: { tags: ['Admin'], summary: 'Dashboard totals', responses: { 200: { description: 'Stats' }, 403: err('Admin only') } } };
  p['/api/admin/users'] = { get: { tags: ['Admin'], summary: 'List users', parameters: [ ...page, { name: 'role', in: 'query', schema: { type: 'string' } } ], responses: { 200: { description: 'List' } } } };
  p['/api/admin/users/{id}'] = { patch: { tags: ['Admin'], summary: 'Change role or deactivate', parameters: [id()], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { role: { type: 'string', enum: ['user', 'operator', 'admin'] }, isActive: { type: 'boolean' } } } } } }, responses: { 200: { description: 'Updated' } } } };
  p['/api/admin/payments'] = { get: { tags: ['Admin'], summary: 'All payments', parameters: [ ...page, { name: 'status', in: 'query', schema: { type: 'string' } } ], responses: { 200: { description: 'List' } } } };
  p['/api/admin/maintenance/expire-bookings'] = { post: { tags: ['Admin'], summary: 'Run the stale-booking sweep now', responses: { 200: { description: 'Done' } } } };

  // AI travel assistant surface (planner, translations, preferences).
  p['/api/ai/health'] = { get: { tags: ['AI'], security: [], summary: 'AI availability check', responses: { 200: { description: '`{ data: { enabled, configured, model } }`' } } } };
  p['/api/ai/phrases'] = {
    get: {
      tags: ['AI'],
      security: [],
      summary: 'Translation strings grouped by locale',
      description: 'With no filters returns every locale: `{ data: { en: { key: value }, ... } }`.',
      parameters: [{ name: 'key', in: 'query', schema: { type: 'string' } }, { name: 'locale', in: 'query', schema: { type: 'string' } }],
      responses: { 200: { description: 'Locale map' } },
    },
    post: {
      tags: ['AI'],
      summary: 'Create or update a translation string (admin)',
      requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['key', 'locale', 'value'], properties: { key: { type: 'string' }, locale: { type: 'string' }, value: { type: 'string' } } } } } },
      responses: { 201: { description: 'Saved: `{ data: { key, locale, value } }`' }, 400: err('Validation failed'), 401: err('Unauthenticated'), 403: err('Admin only') },
    },
  };
  p['/api/ai/preferences'] = {
    get: { tags: ['AI'], summary: "User's planner + language prefs", description: 'Returns defaults (en, TZS, empty fields) when the user has not saved any yet.', responses: { 200: { description: 'Prefs' }, 401: err('Unauthenticated') } },
    patch: { tags: ['AI'], summary: 'Merge planner + language prefs', requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { languageCode: { type: 'string' }, currencyCode: { type: 'string' }, homeRegion: { type: 'string' }, travelStyle: { type: 'string' }, budgetTier: { type: 'string' }, interests: { type: 'string' } } } } } }, responses: { 200: { description: 'Merged prefs' }, 401: err('Unauthenticated') } },
  };
  p['/api/ai/plans'] = { get: { tags: ['AI'], summary: 'Saved planner outputs', responses: { 200: { description: 'Planner list' }, 401: err('Unauthenticated') } } };
  p['/api/ai/plan'] = {
    post: {
      tags: ['AI'],
      summary: 'Ask the AI for a day-by-day trip plan',
      description: 'Calls OPENAI_API_KEY when configured; otherwise returns a deterministic fallback plan. Persists the plan for later viewing.',
      requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { destination: { type: 'string' }, startDate: { type: 'string' }, endDate: { type: 'string' }, travellers: { type: 'string' }, budgetBrief: { type: 'string' }, notes: { type: 'string' } } } } } },
      responses: { 201: { description: 'Plan created' }, 401: err('Unauthenticated'), 503: err('AI unavailable') },
    },
  };

  // Places directory (national parks, historic sites, beaches, museums).
  p['/api/places'] = {
    get: {
      tags: ['Places'],
      security: [],
      summary: 'List places',
      parameters: [
        ...page,
        { name: 'place_type', in: 'query', schema: { type: 'string', enum: ['national_park', 'historic_site', 'beach', 'attraction', 'museum'] } },
        { name: 'region', in: 'query', schema: { type: 'string' } },
        { name: 'q', in: 'query', schema: { type: 'string' } },
      ],
      responses: { 200: { description: 'List', content: { 'application/json': { schema: listOf(ref('Place')) } } } },
    },
  };
  p['/api/places/regions'] = { get: { tags: ['Places'], security: [], summary: 'Place counts by region and type', responses: { 200: { description: 'List' } } } };
  p['/api/places/seed'] = { post: { tags: ['Places'], summary: 'Re-run the demo place seed (admin, idempotent)', responses: { 201: { description: 'Seeded' }, 403: err('Admin only') } } };
  p['/api/places/{idOrSlug}'] = { get: { tags: ['Places'], security: [], summary: 'Place detail', parameters: [{ name: 'idOrSlug', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Detail' }, 404: err('Not found') } } };
  p['/api/places/{idOrSlug}/images'] = { get: { tags: ['Places'], security: [], summary: 'Gallery images for a place', parameters: [{ name: 'idOrSlug', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Array of `{ id, url }`' }, 404: err('Not found') } } };

  // AI travel assistant chat.
  p['/api/chat'] = {
    post: {
      tags: ['Chat'],
      security: [],
      summary: 'Send a message to the AI travel assistant',
      description: 'Auth optional (Bearer attaches the conversation to the user). Anonymous conversations have user_id NULL and are claimed by a signed-in caller; a conversation owned by someone else returns 404. Returns 503 without storing anything when OPENAI_API_KEY is not configured.',
      requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['message'], properties: { conversationId: uuid, message: { type: 'string' }, messages: { type: 'array', items: { type: 'object', required: ['role', 'content'], properties: { role: { type: 'string', enum: ['user', 'assistant'] }, content: { type: 'string' } } } } } } } } },
      responses: { 200: { description: '`{ data: { conversationId, reply, usage } }`' }, 404: err('Conversation not found'), 503: err('AI assistant not configured') },
    },
  };
  p['/api/chat/conversations'] = { get: { tags: ['Chat'], summary: "List the signed-in user's conversations", responses: { 200: { description: 'List' }, 401: err('Unauthenticated') } } };
  p['/api/chat/conversations/{id}'] = { delete: { tags: ['Chat'], summary: 'Delete one of your conversations', parameters: [id()], responses: { 204: { description: 'Deleted' }, 404: err('Not found') } } };
  p['/api/chat/health'] = { get: { tags: ['Chat'], security: [], summary: 'Chat AI availability', responses: { 200: { description: '`{ data: { enabled, configured, model } }`' } } } };

  // Currency exchange.
  p['/api/currency'] = { get: { tags: ['Currency'], security: [], summary: 'Exchange rates quoted per TZS', parameters: [{ name: 'base', in: 'query', schema: { type: 'string', default: 'TZS' } }], responses: { 200: { description: 'Rates list with meta.base' }, 400: err('Only TZS base is supported') } } };
  p['/api/currency/convert'] = { get: { tags: ['Currency'], security: [], summary: 'Convert an amount between currencies', parameters: [{ name: 'from', in: 'query', required: true, schema: { type: 'string', minLength: 3, maxLength: 3 } }, { name: 'to', in: 'query', required: true, schema: { type: 'string', minLength: 3, maxLength: 3 } }, { name: 'amount', in: 'query', required: true, schema: { type: 'number', minimum: 0 } }], responses: { 200: { description: '`{ data: { amount, from, to, result, rate } }`' }, 404: err('Unknown currency') } } };

  // Travel directories (public, read-only).
  p['/api/hotels'] = { get: { tags: ['Stays'], security: [], summary: 'Search accommodation (hotels, lodges, resorts, ...)', parameters: [ ...page, { name: 'city', in: 'query', schema: { type: 'string' } }, { name: 'placeSlug', in: 'query', schema: { type: 'string' } }, { name: 'category', in: 'query', schema: { type: 'string', enum: ['hotel', 'lodge', 'resort', 'apartment', 'villa', 'guesthouse', 'bnb', 'hostel', 'campsite', 'homestay'] } }, { name: 'minPrice', in: 'query', schema: { type: 'number' } }, { name: 'maxPrice', in: 'query', schema: { type: 'number' } }, { name: 'stars', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 5 } }, { name: 'q', in: 'query', schema: { type: 'string' } } ], responses: { 200: { description: 'List' } } } };
  p['/api/hotels/{id}'] = { get: { tags: ['Stays'], security: [], summary: 'Stay detail by UUID or slug', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Detail' }, 404: err('Not found') } } };
  p['/api/restaurants'] = { get: { tags: ['Restaurants'], security: [], summary: 'Search restaurants', parameters: [ ...page, { name: 'city', in: 'query', schema: { type: 'string' } }, { name: 'cuisine', in: 'query', schema: { type: 'string' } }, { name: 'dietary', in: 'query', schema: { type: 'string' } }, { name: 'minLevel', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 5 } }, { name: 'maxLevel', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 5 } }, { name: 'q', in: 'query', schema: { type: 'string' } } ], responses: { 200: { description: 'List' } } } };
  p['/api/restaurants/{id}'] = { get: { tags: ['Restaurants'], security: [], summary: 'Restaurant detail by UUID or slug', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Detail' }, 404: err('Not found') } } };
  p['/api/hospitals'] = { get: { tags: ['Hospitals'], security: [], summary: 'Search health facilities', parameters: [ ...page, { name: 'city', in: 'query', schema: { type: 'string' } }, { name: 'type', in: 'query', schema: { type: 'string', enum: ['hospital', 'clinic', 'emergency', 'pharmacy', 'lab', 'specialist'] } }, { name: 'emergency', in: 'query', schema: { type: 'string', enum: ['true', 'false'] } }, { name: 'q', in: 'query', schema: { type: 'string' } } ], responses: { 200: { description: 'List' } } } };
  p['/api/hospitals/{id}'] = { get: { tags: ['Hospitals'], security: [], summary: 'Facility detail by UUID or slug', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Detail' }, 404: err('Not found') } } };
  p['/api/transport'] = { get: { tags: ['Transport'], security: [], summary: 'Search public transport routes', parameters: [ ...page, { name: 'from', in: 'query', schema: { type: 'string' } }, { name: 'to', in: 'query', schema: { type: 'string' } }, { name: 'transitType', in: 'query', schema: { type: 'string', enum: ['bus', 'daladala', 'bodaboda', 'ferry', 'train', 'minibus', 'shuttle'] } }, { name: 'q', in: 'query', schema: { type: 'string' } } ], responses: { 200: { description: 'List' } } } };
  p['/api/transport/{id}'] = { get: { tags: ['Transport'], security: [], summary: 'Route detail', parameters: [id()], responses: { 200: { description: 'Detail' }, 404: err('Not found') } } };
  p['/api/flights'] = { get: { tags: ['Flights'], security: [], summary: 'Search flight offers', description: 'With Amadeus configured, searches that include origin, destination, and departureDate use live offers and require three-letter IATA airport codes. Offers are search-only and cannot be booked through this API.', parameters: [ ...page, { name: 'origin', in: 'query', schema: { type: 'string', example: 'DAR' } }, { name: 'destination', in: 'query', schema: { type: 'string', example: 'ZNZ' } }, { name: 'departureDate', in: 'query', schema: { type: 'string', format: 'date' } }, { name: 'cabin', in: 'query', schema: { type: 'string', enum: ['economy', 'business', 'first'] } }, { name: 'maxPrice', in: 'query', schema: { type: 'number' } } ], responses: { 200: { description: 'Flight offer list with pagination metadata and source' }, 400: err('Invalid IATA airport codes'), 502: err('Flight provider request failed'), 503: err('Live flight search is not configured') } } };
  p['/api/flights/{id}'] = { get: { tags: ['Flights'], security: [], summary: 'Flight offer detail', parameters: [id()], responses: { 200: { description: 'Detail' }, 404: err('Not found') } } };

  return p;
}

const build = () => ({
  openapi: '3.1.0',
  info: {
    title: 'Zuru Tanzania API',
    version: '1.0.0',
    description: 'Tourism and travel booking API for Tanzania. Errors: `{ "error": { "code", "message", "details?" } }`. Collections: `{ "data": [...], "meta": { page, limit, total, totalPages } }`. Amounts in TZS. Phones normalised to 255XXXXXXXXX.',
  },
  servers: [
    { url: env.upload?.publicBaseUrl || 'http://localhost:4000', description: 'This deployment' },
    { url: 'http://localhost:4000', description: 'Local development' },
  ],
  tags: [
    { name: 'Config', description: 'Public runtime feature flags' },
    { name: 'Auth', description: 'Registration, login (incl. Google), tokens, password reset' },
    { name: 'Destinations', description: 'Where tours run' },
    { name: 'Tours', description: 'Catalogue, departures and price tiers' },
    { name: 'Bookings', description: 'Seat reservation and lifecycle' },
    { name: 'Payments', description: 'Mobile money, cards and refunds' },
    { name: 'Promos', description: 'Discount codes' },
    { name: 'Reviews', description: 'Ratings after a completed trip' },
    { name: 'Uploads', description: 'Destination, tour, place and avatar images' },
    { name: 'Places', description: 'National parks, historic sites, beaches, museums and galleries' },
    { name: 'Stays', description: 'Hotels, lodges, resorts and other accommodation' },
    { name: 'Restaurants', description: 'Where to eat' },
    { name: 'Hospitals', description: 'Hospitals, clinics and pharmacies' },
    { name: 'Transport', description: 'Public transport routes' },
    { name: 'Flights', description: 'Flight offers' },
    { name: 'Currency', description: 'TZS exchange rates and conversion' },
    { name: 'Chat', description: 'AI travel assistant chat history' },
    { name: 'Admin', description: 'Operations' },
    { name: 'AI', description: 'Trip planner, translations, safety and languages' },
    { name: 'Wishlists', description: 'Saved travel items' },
  ],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas,
  },
  security: [{ bearerAuth: [] }],
  paths: buildPaths(),
});

module.exports = { build };
