const crypto = require('crypto');

// Development provider: pretends to push a USSD prompt. Completion is simulated through
// POST /api/payments/:id/mock-complete (disabled in production) or the signed webhook.
module.exports = {
  name: 'mock',
  async initiate({ payment }) {
    return {
      providerRef: `MOCK-${crypto.randomBytes(6).toString('hex').toUpperCase()}`,
      message: `Mock prompt sent to ${payment.phone}. Complete it via the mock-complete endpoint.`,
    };
  },
  // Stands in for the provider reversal so the whole refund path (guard, ledger
  // update, notification) is exercised in development without a gateway.
  async refund({ payment }) {
    return {
      providerRef: `MOCK-REF-${payment.id}`,
      message: `Mock refund of ${Number(payment.amount_tzs)} TZS accepted.`,
      raw: { mock: true, refunded_amount: Number(payment.amount_tzs) },
    };
  },
};
