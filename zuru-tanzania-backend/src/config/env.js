require('dotenv').config();

const required = (name, fallback) => {
  const v = process.env[name] ?? fallback;
  if (v === undefined || v === '') throw new Error(`Missing required env var: ${name}`);
  return v;
};

const isProd = process.env.NODE_ENV === 'production';

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  port: Number(process.env.PORT || 4000),
  databaseUrl: required('DATABASE_URL', isProd ? undefined : 'postgres://postgres:postgres@localhost:5434/zuru_test'),
  jwt: {
    accessSecret: required('JWT_ACCESS_SECRET', isProd ? undefined : 'dev-access-secret-change-me-32-chars-min'),
    refreshSecret: required('JWT_REFRESH_SECRET', isProd ? undefined : 'dev-refresh-secret-change-me-32-chars-min'),
    accessTtl: process.env.ACCESS_TOKEN_TTL || '15m',
    refreshTtlDays: Number(process.env.REFRESH_TOKEN_TTL_DAYS || 30),
  },
  corsOrigins: (process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
  google: {
    // Public OAuth client id used to verify Google ID tokens; empty disables Google sign-in.
    clientId: process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || '',
  },
  flights: {
    amadeus: {
      clientId: process.env.AMADEUS_CLIENT_ID || '',
      clientSecret: process.env.AMADEUS_CLIENT_SECRET || '',
      env: process.env.AMADEUS_ENV || 'test',
      currency: process.env.AMADEUS_CURRENCY || 'TZS',
      baseUrl: process.env.AMADEUS_ENV === 'production'
        ? 'https://api.amadeus.com'
        : 'https://test.api.amadeus.com',
    },
  },
  upload: {
    dir: process.env.UPLOAD_DIR || 'uploads',
    maxMb: Number(process.env.MAX_UPLOAD_MB || 5),
    publicBaseUrl: process.env.PUBLIC_BASE_URL || `http://localhost:${process.env.PORT || 4000}`,
  },
  payments: {
    provider: process.env.PAYMENT_PROVIDER || 'mock',
    webhookSecret: required('PAYMENT_WEBHOOK_SECRET', isProd ? undefined : 'dev-webhook-secret'),
    selcom: {
      apiKey: process.env.SELCOM_API_KEY || '',
      apiSecret: process.env.SELCOM_API_SECRET || '',
      vendor: process.env.SELCOM_VENDOR || '',
      baseUrl: process.env.SELCOM_BASE_URL || 'https://apigw.selcommobile.com',
      callbackUrl: process.env.SELCOM_CALLBACK_URL || '',
      returnUrl: process.env.SELCOM_RETURN_URL || '',
    },
    // Pesapal API 3.0 (https://developer.pesapal.com). Sandbox creds work against
    // PESAPAL_ENV=sandbox (cybqa.pesapal.com); live creds require PESAPAL_ENV=live.
    pesapal: {
      consumerKey: process.env.PESAPAL_CONSUMER_KEY || '',
      consumerSecret: process.env.PESAPAL_CONSUMER_SECRET || '',
      env: process.env.PESAPAL_ENV || 'sandbox',
      baseUrl: process.env.PESAPAL_BASE_URL || '', // optional full override (must include /api)
      currency: process.env.PESAPAL_CURRENCY || 'TZS',
      callbackUrl: process.env.PESAPAL_CALLBACK_URL || '', // public base URL of this API (IPN)
      returnUrl: process.env.PESAPAL_RETURN_URL || '',     // frontend page the customer returns to
      ipnId: process.env.PESAPAL_IPN_ID || '',             // optional: reuse an already-registered IPN id
    },
    mpesa: {
      consumerKey: process.env.MPESA_CONSUMER_KEY || '',
      consumerSecret: process.env.MPESA_CONSUMER_SECRET || '',
      shortcode: process.env.MPESA_SHORTCODE || '',
      passkey: process.env.MPESA_PASSKEY || '',
      env: process.env.MPESA_ENV || 'sandbox',
      callbackUrl: process.env.MPESA_CALLBACK_URL || '',
      callbackSecret: process.env.MPESA_CALLBACK_SECRET || '',
    },
  },
  ai: {
    enabled: process.env.AI_ENABLED !== 'false',
    provider: process.env.AI_PROVIDER || 'openai',
    apiKey: process.env.OPENAI_API_KEY || '',
    model: process.env.AI_MODEL || 'gpt-4o-mini',
    maxTokens: Number(process.env.AI_MAX_TOKENS || 1024),
    temperature: Number(process.env.AI_TEMPERATURE || 0.7),
    systemPrompt: process.env.AI_SYSTEM_PROMPT || '',
  },
};

if (isProd && (env.jwt.accessSecret.length < 32 || env.jwt.refreshSecret.length < 32)) {
  throw new Error('JWT secrets must be at least 32 characters in production');
}

if (Boolean(env.flights.amadeus.clientId) !== Boolean(env.flights.amadeus.clientSecret)) {
  throw new Error('Set both AMADEUS_CLIENT_ID and AMADEUS_CLIENT_SECRET to enable live flight search');
}
if (!['test', 'production'].includes(env.flights.amadeus.env)) {
  throw new Error('AMADEUS_ENV must be test or production');
}

env.flights.amadeus.configured = Boolean(env.flights.amadeus.clientId && env.flights.amadeus.clientSecret);

module.exports = env;
