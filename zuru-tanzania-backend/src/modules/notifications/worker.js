// Notification outbox worker.
//
//   npm run notify          drain the queue once and exit (cron / CI / manual)
//   npm run notify -- --watch   keep draining every 30s
//   npm run notify -- --stats  show queue depth without sending
//
// Booking and payment events enqueue rows as part of their own transaction, so
// this worker is the only thing that talks to the mail transport. Running it as a
// separate process means a mail outage cannot stall the API, and a stuck worker
// cannot block a booking.

const { pool } = require('../config/db');
const { drain } = require('../modules/notifications/notifications.service');
const { transportName } = require('../utils/mailer');

const WATCH_INTERVAL_MS = Number(process.env.NOTIFY_INTERVAL_MS || 30000);

async function stats() {
  const { rows } = await pool.query(
    `SELECT status, count(*)::int AS count FROM notifications GROUP BY status ORDER BY status`
  );
  return rows;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--stats')) {
    console.log(JSON.stringify({ transport: transportName, queue: await stats() }, null, 2));
    return;
  }

  if (args.includes('--watch')) {
    console.log(`watching notification queue every ${WATCH_INTERVAL_MS}ms (transport=${transportName})`);
    const tick = async () => {
      try {
        const out = await drain();
        if (out.processed) console.log(`processed ${out.processed}: sent ${out.sent}, failed ${out.failed}`);
      } catch (err) {
        console.error('drain failed', err);
      }
    };
    await tick();
    const timer = setInterval(tick, WATCH_INTERVAL_MS);
    const stop = () => { clearInterval(timer); pool.end().then(() => process.exit(0)); };
    process.on('SIGTERM', stop);
    process.on('SIGINT', stop);
    return;
  }

  const out = await drain();
  console.log(`processed ${out.processed}: sent ${out.sent}, failed ${out.failed} (transport=${transportName})`);
  // Non-zero exit so a cron job or CI step notices the failure.
  if (out.failed) process.exitCode = 1;
}

main()
  .then(() => pool.end())
  .catch((e) => { console.error(e); pool.end(); process.exit(1); });
