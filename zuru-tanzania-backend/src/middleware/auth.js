const AppError = require('../utils/AppError');
const { verifyAccessToken } = require('../utils/tokens');
const { query } = require('../config/db');

function extractToken(req) {
  const h = req.headers.authorization || '';
  const [scheme, token] = h.split(' ');
  return scheme === 'Bearer' && token ? token : null;
}

// Requires a valid access token. Loads the user so deactivated accounts are rejected immediately.
async function requireAuth(req, _res, next) {
  const token = extractToken(req);
  if (!token) throw AppError.unauthorized('Missing access token');
  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    throw AppError.unauthorized('Invalid or expired access token');
  }
  const { rows } = await query(
    'SELECT id, name, email, role, is_active FROM users WHERE id = $1',
    [payload.sub]
  );
  const user = rows[0];
  if (!user || !user.is_active) throw AppError.unauthorized('Account not available');
  req.user = user;
  next();
}

// Attaches req.user when a valid token is present, otherwise continues anonymously.
async function optionalAuth(req, _res, next) {
  const token = extractToken(req);
  if (!token) return next();
  try {
    const payload = verifyAccessToken(token);
    const { rows } = await query(
      'SELECT id, name, email, role, is_active FROM users WHERE id = $1',
      [payload.sub]
    );
    if (rows[0]?.is_active) req.user = rows[0];
  } catch { /* ignore */ }
  next();
}

const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user) throw AppError.unauthorized();
  if (!roles.includes(req.user.role)) throw AppError.forbidden('Insufficient permissions');
  next();
};

module.exports = { requireAuth, optionalAuth, requireRole };
