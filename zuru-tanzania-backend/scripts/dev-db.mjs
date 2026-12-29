// Local development database: runs an embedded PostgreSQL server (no Docker,
// no admin install) on localhost:5432 with database "zuru".
//
//   node scripts/dev-db.mjs      start (data kept in ./.pgdata)
//
// Stop it with Ctrl+C. The data directory is reused on the next start.
import EmbeddedPostgres from 'embedded-postgres';

const port = Number(process.env.PGPORT || 5432);

const pg = new EmbeddedPostgres({
  databaseDir: '.pgdata',
  user: 'postgres',
  password: 'postgres',
  port,
  persistent: true,
  // The default Windows locale gives a WIN1252 cluster, which cannot store the
  // UTF-8 text used by the migrations.
  initdbFlags: ['--encoding=UTF8'],
});

const log = (msg, err) => {
  if (err) console.error(msg, err.message);
  else console.log(msg);
};

await pg.initialise().catch((e) => log('[dev-db] init skipped', e));
await pg.start().catch((e) => {
  log('[dev-db] start failed', e);
  process.exit(1);
});
await pg.createDatabase('zuru').catch((e) => log('[dev-db] database exists', e));
console.log(`[dev-db] postgres ready on port ${port}, database "zuru"`);

const stop = async () => {
  await pg.stop().catch(() => {});
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

// Keep the process (and therefore the server) alive.
setInterval(() => {}, 1 << 30);
