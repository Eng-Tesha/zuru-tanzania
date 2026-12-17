const router = require('express').Router();
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const { query } = require('../../config/db');
const AppError = require('../../utils/AppError');
const validate = require('../../middleware/validate');
const { requireAuth } = require('../../middleware/auth');
const env = require('../../config/env');
const { normalizeTzPhone } = require('../../utils/phone');
const { send: sendMail, linkBase } = require('../../utils/mailer');
const { issue: issueToken, consume: consumeToken, hasActive: hasActiveToken, revokeSessions, TTL_MINUTES } = require('./auth.tokens');
const {
  signAccessToken,
  issueRefreshToken,
  consumeRefreshToken,
  revokeRefreshToken,
  revokeAllForUser,
} = require('../../utils/tokens');

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === 'test' ? 1000 : 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many attempts, try again later' } },
});

const phoneField = z
  .string()
  .transform((v, ctx) => {
    const n = normalizeTzPhone(v);
    if (!n) ctx.addIssue({ code: 'custom', message: 'Invalid Tanzanian phone number' });
    return n;
  });

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().pipe(z.email()),
  phone: phoneField.optional(),
  password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1),
});

const refreshSchema = z.object({ refreshToken: z.string().min(20) });

const publicUser = (u) => ({
  id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, avatarUrl: u.avatar_url,
  emailVerified: !!u.email_verified_at,
});

async function tokenPair(user) {
  return {
    accessToken: signAccessToken(user),
    refreshToken: await issueRefreshToken(user.id),
  };
}

router.post('/register', authLimiter, validate({ body: registerSchema }), async (req, res) => {
  const { name, email, phone, password } = req.body;
  const hash = await bcrypt.hash(password, 12);
  // Public registration always creates a regular user; roles are granted by admins.
  const { rows } = await query(
    `INSERT INTO users (name, email, phone, password_hash) VALUES ($1,$2,$3,$4)
     RETURNING id, name, email, phone, role, avatar_url, email_verified_at`,
    [name, email, phone || null, hash]
  );
  const user = rows[0];
  res.status(201).json({ user: publicUser(user), ...(await tokenPair(user)) });
});

// Precomputed hash so unknown-email logins take similar time as wrong-password ones.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

router.post('/login', authLimiter, validate({ body: loginSchema }), async (req, res) => {
  const { email, password } = req.body;
  const { rows } = await query('SELECT * FROM users WHERE email = $1', [email]);
  const user = rows[0];
  const ok = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
  if (!user || !ok) throw AppError.unauthorized('Invalid email or password');
  if (!user.is_active) throw AppError.forbidden('Account is deactivated');
  res.json({ user: publicUser(user), ...(await tokenPair(user)) });
});

// Verify a Google ID token via Google's tokeninfo endpoint (no extra dependency).
// Returns the token payload, or null when Google rejects the token.
async function verifyGoogleIdToken(idToken) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
      { signal: controller.signal }
    );
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    if (err.name === 'AbortError') throw AppError.badGateway('Google verification timed out');
    throw AppError.badGateway('Could not reach Google to verify the sign-in token');
  } finally {
    clearTimeout(timer);
  }
}

router.post('/google', authLimiter, validate({
  body: z.object({ credential: z.string().trim().min(20).max(4096) }),
}), async (req, res) => {
  if (!env.google.clientId) {
    throw new AppError(503, 'Google sign-in is not configured', 'GOOGLE_NOT_CONFIGURED');
  }
  const payload = await verifyGoogleIdToken(req.body.credential);
  const emailVerified = payload && (payload.email_verified === true || payload.email_verified === 'true');
  const issuerOk = payload && ['accounts.google.com', 'https://accounts.google.com'].includes(payload.iss);
  const notExpired = payload && Number(payload.exp) * 1000 > Date.now();
  if (
    !payload || !payload.email || payload.aud !== env.google.clientId ||
    !issuerOk || !emailVerified || !notExpired
  ) {
    throw AppError.unauthorized('Invalid Google token');
  }

  const email = String(payload.email).trim().toLowerCase();
  const name = String(payload.name || email.split('@')[0]).trim().slice(0, 100) || 'Google user';
  const picture = typeof payload.picture === 'string' && /^https?:\/\//i.test(payload.picture)
    ? payload.picture.slice(0, 500)
    : null;

  const existing = (await query('SELECT * FROM users WHERE email = $1', [email])).rows[0];
  let user;
  if (existing) {
    if (!existing.is_active) throw AppError.forbidden('Account is deactivated');
    const { rows } = await query(
      `UPDATE users
       SET email_verified_at = COALESCE(email_verified_at, now()),
           avatar_url = COALESCE(avatar_url, $2),
           updated_at = now()
       WHERE id = $1
       RETURNING id, name, email, phone, role, avatar_url, email_verified_at`,
      [existing.id, picture]
    );
    user = rows[0];
  } else {
    // Google accounts still need a password_hash value because the column is
    // NOT NULL; a random secret keeps password login impossible until the user
    // sets a password via the reset flow.
    const randomSecret = crypto.randomBytes(32).toString('hex');
    const hash = await bcrypt.hash(randomSecret, 12);
    const { rows } = await query(
      `INSERT INTO users (name, email, password_hash, avatar_url, email_verified_at)
       VALUES ($1, $2, $3, $4, now())
       RETURNING id, name, email, phone, role, avatar_url, email_verified_at`,
      [name, email, hash, picture]
    );
    user = rows[0];
  }
  res.json({ user: publicUser(user), ...(await tokenPair(user)) });
});

router.post('/refresh', authLimiter, validate({ body: refreshSchema }), async (req, res) => {
  const userId = await consumeRefreshToken(req.body.refreshToken);
  if (!userId) throw AppError.unauthorized('Invalid or expired refresh token');
  const { rows } = await query('SELECT * FROM users WHERE id = $1', [userId]);
  const user = rows[0];
  if (!user || !user.is_active) throw AppError.unauthorized('Account not available');
  res.json(await tokenPair(user));
});

router.post('/logout', validate({ body: refreshSchema }), async (req, res) => {
  await revokeRefreshToken(req.body.refreshToken);
  res.status(204).end();
});

router.post('/logout-all', requireAuth, async (req, res) => {
  await revokeAllForUser(req.user.id);
  res.status(204).end();
});

// ---- Password reset ----
//
// The response is identical whether or not the email exists: telling a stranger
// which addresses are registered is an account-enumeration leak. In development
// (and only there) the token is included in the response, because otherwise
// there is no way to get it without a real mailbox.

// POST /auth/forgot-password { email } -> always 202
router.post('/forgot-password', authLimiter, validate({
  body: z.object({ email: z.string().trim().toLowerCase().pipe(z.email()) }),
}), async (req, res) => {
  const { rows } = await query('SELECT id, email FROM users WHERE email = $1 AND is_active', [req.body.email]);
  const user = rows[0];
  const payload = { delivered: true, message: 'If that account exists, a reset link is on its way' };
  if (user) {
    const { token, expiresAt } = await issueToken(user.id, 'password_reset');
    await sendMail({
      to: user.email,
      subject: 'Reset your Zuru Tanzania password',
      text: [
        'We received a request to reset your password.',
        '',
        `Reset link: ${linkBase()}/reset-password?token=${token}`,
        '',
        `This link expires in ${TTL_MINUTES.password_reset} minutes and can be used once.`,
        'If you did not request this, you can ignore this email - your password has not changed.',
      ].join('\n'),
    });
    if (!env.isProd) Object.assign(payload, { devToken: token, expiresAt });
  }
  res.status(202).json(payload);
});

// POST /auth/reset-password { token, password }
router.post('/reset-password', authLimiter, validate({
  body: z.object({ token: z.string().min(20), password: z.string().min(8).max(128) }),
}), async (req, res) => {
  const userId = await consumeToken(req.body.token, 'password_reset');
  if (!userId) throw AppError.badRequest('This reset link is invalid or has expired');
  const hash = await bcrypt.hash(req.body.password, 12);
  await query('UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1', [userId, hash]);
  // Any session opened with the old password is now worthless.
  await revokeSessions(userId);
  res.json({ message: 'Password updated; please sign in again' });
});

// ---- Email verification ----

router.post('/verify-email/send', requireAuth, async (req, res) => {
  const { rows } = await query('SELECT id, email, email_verified_at FROM users WHERE id = $1', [req.user.id]);
  const user = rows[0];
  if (user.email_verified_at) return res.json({ message: 'Email is already verified', verified: true });
  if (await hasActiveToken(user.id, 'email_verification')) {
    return res.status(429).json({ error: { code: 'ALREADY_SENT', message: 'A verification link was already sent; try again shortly' } });
  }
  const { token } = await issueToken(user.id, 'email_verification');
  await sendMail({
    to: user.email,
    subject: 'Verify your Zuru Tanzania email',
    text: [
      'Welcome to Zuru Tanzania.',
      '',
      `Confirm your email address: ${linkBase()}/verify-email?token=${token}`,
      '',
      `This link expires in ${Math.round(TTL_MINUTES.email_verification / 60)} hours.`,
    ].join('\n'),
  });
  res.status(202).json({ message: 'Verification link sent', ...(env.isProd ? {} : { devToken: token }) });
});

router.post('/verify-email', validate({
  body: z.object({ token: z.string().min(20) }),
}), async (req, res) => {
  const userId = await consumeToken(req.body.token, 'email_verification');
  if (!userId) throw AppError.badRequest('This verification link is invalid or has expired');
  await query('UPDATE users SET email_verified_at = now(), updated_at = now() WHERE id = $1', [userId]);
  res.json({ message: 'Email verified' });
});

router.get('/me', requireAuth, async (req, res) => {
  const { rows } = await query(
    'SELECT id, name, email, phone, role, avatar_url, email_verified_at FROM users WHERE id = $1',
    [req.user.id]
  );
  res.json({ user: publicUser(rows[0]) });
});

router.patch(
  '/me',
  requireAuth,
  validate({
    body: z.object({
      name: z.string().trim().min(2).max(100).optional(),
      phone: phoneField.optional(),
      avatarUrl: z.string().url().max(500).optional(),
    }).refine((v) => Object.keys(v).length > 0, 'Nothing to update'),
  }),
  async (req, res) => {
    const { name, phone, avatarUrl } = req.body;
    const { rows } = await query(
      `UPDATE users
       SET name = COALESCE($2, name),
           phone = COALESCE($3, phone),
           avatar_url = COALESCE($4, avatar_url),
           updated_at = now()
       WHERE id = $1 RETURNING id, name, email, phone, role, avatar_url, email_verified_at`,
      [req.user.id, name ?? null, phone ?? null, avatarUrl ?? null]
    );
    res.json({ user: publicUser(rows[0]) });
  }
);

router.post(
  '/change-password',
  requireAuth,
  validate({
    body: z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(8).max(128) }),
  }),
  async (req, res) => {
    const { rows } = await query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
    if (!(await bcrypt.compare(req.body.currentPassword, rows[0].password_hash))) {
      throw AppError.unauthorized('Current password is incorrect');
    }
    const hash = await bcrypt.hash(req.body.newPassword, 12);
    await query('UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1', [req.user.id, hash]);
    await revokeAllForUser(req.user.id);
    res.status(204).end();
  }
);

module.exports = router;
