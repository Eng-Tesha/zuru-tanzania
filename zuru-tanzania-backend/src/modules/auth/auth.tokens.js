const crypto = require('crypto');
const { query } = require('../../config/db');
const { sha256, revokeAllForUser } = require('../../utils/tokens');

// Single-use, hashed account tokens (see migrations/003_auth_tokens.sql).
//
// Only the SHA-256 hash is stored, so a dump of auth_tokens cannot be replayed.
// The raw token is returned once, to the caller, and never persisted.
//
// An envelope is returned alongside the token ({ token, expiresAt }) so routes can
// build their own email; in development the token is also echoed in the response
// (see leakToken) because there is no real inbox to read.

const TTL_MINUTES = { password_reset: 60, email_verification: 24 * 60 };

async function issue(userId, purpose) {
  // Burn any live token for this purpose first: the unique partial index means a
  // second insert would otherwise fail outright.
  await query(
    `UPDATE auth_tokens SET used_at = now() WHERE user_id = $1 AND purpose = $2 AND used_at IS NULL`,
    [userId, purpose]
  );
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + TTL_MINUTES[purpose] * 60 * 1000);
  await query(
    `INSERT INTO auth_tokens (user_id, purpose, token_hash, expires_at) VALUES ($1,$2,$3,$4)`,
    [userId, purpose, sha256(token), expiresAt]
  );
  return { token, expiresAt };
}

// Single-use: the UPDATE only matches a hash that is unused and unexpired, so a
// replay of the same link returns null.
async function consume(token, purpose) {
  if (!token) return null;
  const { rows } = await query(
    `UPDATE auth_tokens SET used_at = now()
     WHERE token_hash = $1 AND purpose = $2 AND used_at IS NULL AND expires_at > now()
     RETURNING user_id`,
    [sha256(token), purpose]
  );
  return rows[0]?.user_id || null;
}

// True while a token is still outstanding - used to warn a user mid-flow rather
// than fail them after the fact.
async function hasActive(userId, purpose) {
  const { rowCount } = await query(
    `SELECT 1 FROM auth_tokens WHERE user_id = $1 AND purpose = $2 AND used_at IS NULL AND expires_at > now()`,
    [userId, purpose]
  );
  return rowCount > 0;
}

// A password reset must not leave existing sessions alive: anyone who had a token
// should have to sign in again with the new password.
const revokeSessions = (userId) => revokeAllForUser(userId);

module.exports = { issue, consume, hasActive, revokeSessions, TTL_MINUTES };