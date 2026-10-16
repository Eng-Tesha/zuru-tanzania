require('./config/logging-bootstrap');
const env = require('./config/env');
const { pool } = require('./config/db');
const { logger } = require('./config/logger');
const migrate = require('./db/migrate');
const { expireStaleBookings } = require('./modules/bookings/bookings.service');
const { drain } = require('./modules/notifications/notifications.service');
const app = require('./app');

async function main() {
  await migrate();

  const server = app.listen(env.port, () => {
    logger.info('server.listening', { port: env.port, env: env.nodeEnv, payments: env.payments.provider });
  });

  // Release seats held by unpaid bookings every 5 minutes.
  const sweep = setInterval(() => {
    expireStaleBookings()
      .then((n) => n && logger.info('bookings.expired', { count: n }))
      .catch((e) => logger.error('bookings.sweep_failed', { error: e.message }));
  }, 5 * 60 * 1000);
  sweep.unref();

  // In-process notification drain. A dedicated `npm run notify --watch` worker is
  // the production answer; this in-process timer is the convenience path so a
  // single-container deployment still delivers mail. NOTIFICATIONS_INLINE=false
  // turns it off when a separate worker owns the queue - the SKIP LOCKED claim in
  // drain() makes the two safe to run at once either way.
  let notifyTimer = null;
  if (process.env.NOTIFICATIONS_INLINE !== 'false') {
    notifyTimer = setInterval(() => {
      drain()
        .then((out) => out.processed && logger.info('notifications.drained', out))
        .catch((e) => logger.error('notifications.drain_failed', { error: e.message }));
    }, Number(process.env.NOTIFY_INTERVAL_MS || 30000));
    notifyTimer.unref();
  }

  const shutdown = (sig) => {
    logger.info('server.shutdown', { signal: sig });
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((e) => {
  logger.error('server.start_failed', { error: e.message, stack: e.stack });
  process.exit(1);
});
