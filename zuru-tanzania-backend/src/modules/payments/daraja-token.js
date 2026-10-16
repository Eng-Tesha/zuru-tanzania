const crypto = require('crypto');

// In-process OAuth token cache for Daraja. One token per (baseUrl, key) pair,
// refreshed a minute before expiry. Never log the key/secret or the token.
const cache = new Map();

async function fetchToken(baseUrl, apiKey, apiSecret) {
  const res = await fetch(`${baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: {
      Authorization: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString('base64')}`,
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`Daraja token request failed: HTTP ${res.status}${body.errorCode ? ` ${body.errorCode}` : ''}`);
  }
  const expiresIn = Number(body.expires_in || 0);
  if (!body.access_token || !Number.isFinite(expiresIn) || expiresIn <= 0) {
    throw new Error('Daraja token response missing access_token/expires_in');
  }
  return { token: body.access_token, expiresAt: Date.now() + (expiresIn - 60) * 1000 };
}

// Requests a cached access token; expires it early so we never race Safaricom's TTL.
async function getDarajaToken(baseUrl, apiKey, apiSecret) {
  const key = crypto.createHash('sha256').update(`${baseUrl}\n${apiKey}`).digest('hex');
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.token;
  const fresh = await fetchToken(baseUrl, apiKey, apiSecret);
  cache.set(key, fresh);
  return fresh.token;
}

// Tests-only hook: clears the cache between cases.
function clearDarajaTokenCache() {
  cache.clear();
}

module.exports = { getDarajaToken, clearDarajaTokenCache };
