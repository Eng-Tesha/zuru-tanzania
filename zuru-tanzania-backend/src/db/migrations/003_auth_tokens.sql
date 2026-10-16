-- Single-use, hashed tokens for password reset and email verification.
-- Only the SHA-256 hash is stored, so a database leak cannot be replayed.

CREATE TABLE auth_tokens (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose    TEXT NOT NULL CHECK (purpose IN ('password_reset', 'email_verification')),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_auth_tokens_user ON auth_tokens(user_id, purpose);

-- At most one live token per user+purpose: issuing a new one invalidates the old.
CREATE UNIQUE INDEX idx_auth_tokens_active_unique
  ON auth_tokens(user_id, purpose) WHERE used_at IS NULL;

ALTER TABLE users ADD COLUMN email_verified_at TIMESTAMPTZ;