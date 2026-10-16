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
      placeType: { type: 'string', enum: ['national_park', 'historic_site', 'beach', 'attraction'] },
      region: { type: 'string' }, description: { type: 'string' },
      latitude: { type: ['number', 'null'] }, longitude: { type: ['number', 'null'] },
      coverImage: { type: ['string', 'null'] }, offerings: { type: 'array', items: { type: 'string' } },
      isPublished: { type: 'boolean' },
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

  p['/api/auth/register'] = { post: { ...auth, summary: 'Create an account (always a regular user)', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['name', 'email', 'password'], properties: { name: { type: 'string' }, email: { type: 'string', format: 'email' }, phone: { type: 'string' }, password: { type: 'string' } } } } } }, responses: { 201: { description: 'Tokens issued' }, 400: err('Validation failed or email taken'), 429: err('Rate limited') } } };
  p['/api/auth/login'] = { post: { ...auth, summary: 'Exchange credentials for tokens', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string', format: 'email' }, password: { type: 'string' } } } } } }, responses: { 200: { description: 'Tokens issued' }, 401: err('Invalid email or password'), 403: err('Account deactivated') } } };
  p['/api/auth/refresh'] = { post: { ...auth, summary: 'Rotate tokens', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['refreshToken'], properties: { refreshToken: { type: 'string' } } } } } }, responses: { 200: { description: 'New token pair' }, 401: err('Invalid or expired refresh token') } } };
  p['/api/auth/logout'] = { post: { ...auth, summary: 'Revoke one refresh token', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['refreshToken'], properties: { refreshToken: { type: 'string' } } } } } }, responses: { 204: { description: 'Revoked' } } } };
  p['/api/auth/logout-all'] = { post: { tags: ['Auth'], summary: 'Revoke every refresh token for the caller', responses: { 204: { description: 'Revoked' }, 401: err('Unauthenticated') } } };
  p['/api/auth/forgot-password'] = { post: { ...auth, summary: 'Email a single-use reset link', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['email'], properties: { email: { type: 'string', format: 'email' } } } } } }, responses: { 202: { description: 'Link sent if account exists' } } } };
  p['/api/auth/reset-password'] = { post: { ...auth, summary: 'Consume a reset token and set a new password', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['token', 'password'], properties: { token: { type: 'string' }, password: { type: 'string' } } } } } }, responses: { 200: { description: 'Password updated' }, 400: err('Invalid or expired reset link') } } };
  p['/api/auth/verify-email/send'] = { post: { tags: ['Auth'], summary: 'Send an email verification link', responses: { 202: { description: 'Link sent' }, 429: err('A link was already sent') } } };
  p['/api/auth/verify-email'] = { post: { ...auth, summary: 'Consume a verification token', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['token'], properties: { token: { type: 'string' } } } } } }, responses: { 200: { description: 'Email verified' }, 400: err('Invalid or expired link') } } };
  p['/api/auth/me'] = { get: { tags: ['Auth'], summary: 'The signed-in user', responses: { 200: { description: 'User object' }, 401: err('Unauthenticated') } }, patch: { tags: ['Auth'], summary: 'Update name or phone', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { name: { type: 'string' }, phone: { type: 'string' } } } } } }, responses: { 200: { description: 'Updated user' } } } };
  p['/api/auth/change-password'] = { post: { tags: ['Auth'], summary: 'Change password', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['currentPassword', 'newPassword'], properties: { currentPassword: { type: 'string' }, newPassword: { type: 'string' } } } } } }, responses: { 204: { description: 'Changed; all sessions revoked' }, 401: err('Current password is incorrect') } } };

  p['/api/destinations'] = { get: { tags: ['Destinations'], security: [], summary: 'List destinations', parameters: page, responses: { 200: { description: 'List' } } }, post: { tags: ['Destinations'], summary: 'Create a destination (admin)', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['name', 'region'], properties: { name: { type: 'string' }, region: { type: 'string' }, description: { type: 'string' }, latitude: { type: 'number' }, longitude: { type: 'number' }, coverImage: { type: 'string' } } } } } }, responses: { 201: { description: 'Created' }, 403: err('Admin only') } } };
  p['/api/destinations/regions'] = { get: { tags: ['Destinations'], security: [], summary: 'Distinct regions', responses: { 200: { description: 'Region list' } } } };
  p['/api/destinations/{idOrSlug}'] = { get: { tags: ['Destinations'], security: [], summary: 'Destination detail', parameters: [{ name: 'idOrSlug', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Detail' }, 404: err('Not found') } }, patch: { tags: ['Destinations'], summary: 'Update (admin)', parameters: [id()], responses: { 200: { description: 'Updated' } } }, delete: { tags: ['Destinations'], summary: 'Delete (admin)', parameters: [id()], responses: { 204: { description: 'Deleted' }, 409: err('Has tours') } } };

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

  p['/api/uploads/{ownerType}/{ownerId}'] = { post: { tags: ['Uploads'], summary: 'Upload images (multipart field `images`)', description: 'Magic-byte sniffed; mismatch is rejected.', parameters: [{ name: 'ownerType', in: 'path', required: true, schema: { type: 'string', enum: ['destination', 'tour', 'user'] } }, id('ownerId')], requestBody: { required: true, content: { 'multipart/form-data': { schema: { type: 'object', properties: { images: { type: 'array', items: { type: 'string', format: 'binary' } } } } } } }, responses: { 201: { description: 'Uploaded' }, 400: err('Not a JPEG/PNG/WebP image') } } };
  p['/api/uploads/{imageId}'] = { delete: { tags: ['Uploads'], summary: 'Delete an image', parameters: [id()], responses: { 204: { description: 'Deleted' } } } };

  p['/api/admin/stats'] = { get: { tags: ['Admin'], summary: 'Dashboard totals', responses: { 200: { description: 'Stats' }, 403: err('Admin only') } } };
  p['/api/admin/users'] = { get: { tags: ['Admin'], summary: 'List users', parameters: [ ...page, { name: 'role', in: 'query', schema: { type: 'string' } } ], responses: { 200: { description: 'List' } } } };
  p['/api/admin/users/{id}'] = { patch: { tags: ['Admin'], summary: 'Change role or deactivate', parameters: [id()], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { role: { type: 'string', enum: ['user', 'operator', 'admin'] }, isActive: { type: 'boolean' } } } } } }, responses: { 200: { description: 'Updated' } } } };
  p['/api/admin/payments'] = { get: { tags: ['Admin'], summary: 'All payments', parameters: [ ...page, { name: 'status', in: 'query', schema: { type: 'string' } } ], responses: { 200: { description: 'List' } } } };
  p['/api/admin/maintenance/expire-bookings'] = { post: { tags: ['Admin'], summary: 'Run the stale-booking sweep now', responses: { 200: { description: 'Done' } } } };

  // AI travel assistant surface (planner, safety, languages) -- protected by the
  // same auth middleware as the rest of the API.
  p['/api/ai/health'] = { get: { tags: ['AI'], security: [], summary: 'AI availability check', responses: { 200: { description: 'AI config' }, 404: err('AI not configured') } } };
  p['/api/ai/phrases'] = { get: { tags: ['AI'], summary: 'Translation strings for the current locale', responses: { 200: { description: 'Locale map' } } } };
  p['/api/ai/preferences'] = { get: { tags: ['AI'], summary: "User's planner + language prefs", responses: { 200: { description: 'Prefs' }, 404: err('Not found') } }, patch: { tags: ['AI'], summary: 'Merge planner + language prefs', requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { languageCode: { type: 'string' }, currencyCode: { type: 'string' }, homeRegion: { type: 'string' }, travelStyle: { type: 'string' }, budgetTier: { type: 'string' }, interests: { type: 'string' } } } } } }, responses: { 200: { description: 'Merged prefs' }, 401: err('Unauthenticated') } } };
  p['/api/ai/plans'] = { get: { tags: ['AI'], summary: 'Saved planner outputs', responses: { 200: { description: 'Planner list' }, 401: err('Unauthenticated') } } };
  p['/api/ai/plan'] = { post: { tags: ['AI'], summary: 'Ask the AI for a day-by-day trip plan', description: 'Calls OPENAI_API_KEY when configured; otherwise returns a deterministic fallback plan. Persists the plan for later viewing.', parameters: [id('destination'), id('startDate'), id('endDate'), id('travellers'), id('budgetBrief'), id('notes')], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { destination: { type: 'string' }, startDate: { type: 'string' }, endDate: { type: 'string' }, travellers: { type: 'string' }, budgetBrief: { type: 'string' }, notes: { type: 'string' } } } } } }, responses: { 201: { description: 'Plan created' }, 401: err('Unauthenticated'), 503: err('AI unavailable') } } };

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
    { name: 'Auth', description: 'Registration, login, tokens, password reset' },
    { name: 'Destinations', description: 'Where tours run' },
    { name: 'Tours', description: 'Catalogue, departures and price tiers' },
    { name: 'Bookings', description: 'Seat reservation and lifecycle' },
    { name: 'Payments', description: 'Mobile money, cards and refunds' },
    { name: 'Promos', description: 'Discount codes' },
    { name: 'Reviews', description: 'Ratings after a completed trip' },
    { name: 'Uploads', description: 'Tour, destination and avatar images' },
    { name: 'Admin', description: 'Operations' },
    { name: 'AI', description: 'Trip planner, safety, languages' },
  ],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas,
  },
  security: [{ bearerAuth: [] }],
  paths: buildPaths(),
});

module.exports = { build };
