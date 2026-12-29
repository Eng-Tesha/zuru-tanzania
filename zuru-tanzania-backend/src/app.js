require('./config/logging-bootstrap');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const path = require('path');
const env = require('./config/env');
const { logger } = require('./config/logger');
const { uploadRoot } = require('./middleware/upload');
const { requireAuth, requireRole } = require('./middleware/auth');
const { notFound, errorHandler } = require('./middleware/error');
const { requestLogger, globalLimiter } = require('./middleware/logging');
const { query } = require('./config/db');

const app = express();

const docsDir = path.join(__dirname, '..', 'docs');

app.set('trust proxy', 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({
  origin: env.corsOrigins.length ? env.corsOrigins : true,
  credentials: true,
}));
app.use(requestLogger());
app.use(globalLimiter());

// Keep the raw body: payment webhooks are verified against an HMAC of the exact bytes received.
app.use(express.json({
  limit: '100kb',
  verify: (req, _res, buf) => { req.rawBody = buf; },
}));

app.use('/uploads', express.static(uploadRoot, { maxAge: '7d', index: false }));

app.get('/health', async (_req, res) => {
  try {
    await query('SELECT 1');
    res.json({ status: 'ok', db: 'up', uptime: process.uptime() });
  } catch {
    res.status(503).json({ status: 'degraded', db: 'down' });
  }
});

const api = express.Router();
// OpenAPI spec is built lazily so a missing docs module never prevents the API from starting.
let _openapi = null;
function getOpenapi() {
  if (!_openapi) {
    try { _openapi = require('./openapi/spec').build(); }
    catch (e) { logger.warn('openapi.spec_missing', { error: e.message }); _openapi = {}; }
  }
  return _openapi;
}
api.get('/openapi.json', (_req, res) => res.json(getOpenapi()));
api.use('/docs', express.static(docsDir, { index: 'index.html' }));
api.use('/config', require('./modules/config/routes'));
api.use('/auth', require('./modules/auth/auth.routes'));
api.use('/destinations', require('./modules/destinations/destinations.routes'));
api.use('/tours', require('./modules/tours/tours.routes'));
api.use('/bookings', require('./modules/bookings/bookings.routes'));
api.use('/promos', require('./modules/promos/promos.routes'));
api.use('/payments', require('./modules/payments/payments.routes'));
api.use('/flights', require('./modules/flights/flights.routes'));
api.use('/admin', require('./modules/admin/admin.routes'));
api.use('/places', require('./modules/places/places.routes'));
api.use('/hotels', require('./modules/hotels/routes'));
api.use('/restaurants', require('./modules/restaurants/routes'));
api.use('/hospitals', require('./modules/hospitals/routes'));
api.use('/currency', require('./modules/currency/routes'));
api.use('/wishlists', require('./modules/wishlists/routes'));

// Optional route folders that are absent from this checkout. Mount them when the
// files exist so the rest of the API still starts.
for (const [base, mod] of [
  ['/uploads', './modules/uploads/uploads.routes'],
  ['/transport', './modules/transport/routes'],
]) {
  try {
    api.use(base, require(mod));
  } catch (e) {
    if (e.code !== 'MODULE_NOT_FOUND') throw e;
    logger.warn('route.missing', { base, module: mod });
  }
}
api.use('/', require('./modules/reviews/reviews.routes')); // /tours/:id/reviews, /reviews/:id
api.use('/chat', require('./modules/chat/chat.routes'));
api.use('/ai', require('./modules/ai/routes'));

// Admin: seed this module's static content in a transaction-backed worker.
api.get('/ai/seed', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    await seedAiSafetyLanguage();
    res.status(201).json({ data: { ok: true } });
  } catch (err) {
    logger.error('ai.seed_failed', { error: err.message });
    res.status(500).json({ error: { code: 'seed_failed', message: 'Seed failed' } });
  }
});

function seedAiSafetyLanguage() {
  return query(`
    -- Activation flags (migration 008 is idempotent, so the flags must be set
    -- in the app too; this keeps the two consistent without a separate table).
    INSERT INTO app_settings (key, value) VALUES ('ai.always_run', 'false'),
      ('ai.fallback_enabled', 'true'),
      ('safety.alert.active', 'true'),
      ('safety.campaign.active', 'true'),
      ('language.default', 'en')
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
  `);
}

app.use('/api', api);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
