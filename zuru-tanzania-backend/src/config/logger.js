// Structured JSON logging.
//
// LOG_FORMAT=json (default outside development) emits one JSON object per line,
// which is what log shippers expect. LOG_FORMAT=pretty keeps the human-readable
// form for a terminal. Either way the API is logger.info('event.name', { fields }),
// so call sites do not change shape when the format does.
//
// Secrets are redacted at the logger, not at each call site: it is far too easy to
// log a password by accident once.
const env = require('./env');

const REDACT_KEYS = new Set([
  'password', 'newpassword', 'currentpassword', 'token', 'accesstoken', 'refreshtoken',
  'authorization', 'cookie', 'secret', 'consumerkey', 'consumersecret', 'password_hash',
  'signature', 'devtoken', 'apikey', 'apisecret', 'passkey', 'token_hash',
]);
const REDACTED = '[redacted]';
const MAX_DEPTH = 4;

function redact(value, depth = 0) {
  if (depth > MAX_DEPTH) return '[truncated]';
  if (Array.isArray(value)) return value.slice(0, 50).map((v) => redact(v, depth + 1));
  if (value && typeof value === 'object') {
    if (value instanceof Error) return { name: value.name, message: value.message, stack: value.stack };
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = REDACT_KEYS.has(k.toLowerCase()) ? REDACTED : redact(v, depth + 1);
    }
    return out;
  }
  return value;
}

const format = process.env.LOG_FORMAT || (env.nodeEnv === 'production' ? 'json' : 'pretty');

function emit(stream, level, event, fields) {
  const safe = redact(fields || {});
  if (format === 'json') {
    stream.write(`${JSON.stringify({ ts: new Date().toISOString(), level, event, ...safe })}\n`);
    return;
  }
  const rest = Object.entries(safe)
    .map(([k, v]) => `${k}=${typeof v === 'object' ? JSON.stringify(v) : v}`)
    .join(' ');
  stream.write(`${new Date().toISOString()} ${level.toUpperCase().padEnd(5)} ${event}${rest ? ` ${rest}` : ''}\n`);
}

// Errors default to stderr; everything else to stdout so containers can split them.
const logger = {
  debug: (event, fields) => process.env.LOG_LEVEL === 'debug' && emit(process.stdout, 'debug', event, fields),
  info: (event, fields) => emit(process.stdout, 'info', event, fields),
  warn: (event, fields) => emit(process.stderr, 'warn', event, fields),
  error: (event, fields) => emit(process.stderr, 'error', event, fields),
  child: (base) => ({
    debug: (e, f) => logger.debug(e, { ...base, ...f }),
    info: (e, f) => logger.info(e, { ...base, ...f }),
    warn: (e, f) => logger.warn(e, { ...base, ...f }),
    error: (e, f) => logger.error(e, { ...base, ...f }),
  }),
};

// morgan and console.log in untouched modules still need somewhere to go.
const console_ = {
  ...console,
  log: (...args) => logger.info('console.log', { message: args.map(String).join(' ') }),
  error: (...args) => logger.error('console.error', { message: args.map(String).join(' ') }),
  warn: (...args) => logger.warn('console.warn', { message: args.map(String).join(' ') }),
};

module.exports = { logger, console: console_, redact, format };