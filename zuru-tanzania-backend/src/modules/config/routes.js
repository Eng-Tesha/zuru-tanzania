const router = require('express').Router();
const env = require('../../config/env');

// Public runtime configuration: non-secret flags the frontend needs to decide
// which flows to render (mock checkout helper, AI assistant availability,
// Google sign-in, upload limits). Never expose secrets or credentials here.
router.get('/', (_req, res) => {
  const provider = env.payments.provider;
  res.json({
    data: {
      payments: {
        provider,
        // The mock-complete helper only exists outside production and only
        // when the backend is actually running the mock provider.
        mockCheckoutEnabled: !env.isProd && provider === 'mock',
      },
      ai: {
        enabled: env.ai.enabled,
        configured: Boolean(env.ai.enabled && env.ai.apiKey),
      },
      google: {
        enabled: Boolean(env.google.clientId),
        clientId: env.google.clientId || '',
      },
      flights: {
        provider: env.flights.amadeus.configured ? 'amadeus' : 'catalog',
        liveSearchEnabled: env.flights.amadeus.configured,
      },
      uploads: {
        maxMb: env.upload.maxMb,
        publicBaseUrl: env.upload.publicBaseUrl,
      },
    },
  });
});

module.exports = router;
