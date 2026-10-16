const env = require('../../../config/env');

const providers = {
  mock: require('./mock'),
  pesapal: require('./pesapal'),
  selcom: require('./selcom'),
  'mpesa-daraja': require('./mpesa-daraja'),
};

// Resolve a provider by its stored name (payments.provider), or by the
// PAYMENT_PROVIDER env var when no name is given.
function getProvider(name) {
  const key = name || env.payments.provider;
  const p = providers[key];
  if (!p) throw new Error(`Unknown payment provider: ${key}`);
  return p;
}

module.exports = { providers, getProvider };