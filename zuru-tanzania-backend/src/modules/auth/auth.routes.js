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
     RETURNING id, name, email, phone, role, avatar_url, email_verified_at, is_active`,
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

router.post('/google', authLimiter, validate({
  body: z.object({ credential: z.string().min(20) }),
}), async (req, res) => {
  if (!env.google.clientId) throw AppError.badRequest('Google sign-in is not configured');
  const verificationUrl = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(req.body.credential)}`;
  let verified;
  try {
    const response = await fetch(verificationUrl);
    if (!response.ok) throw new Error('Google rejected the credential');
    verified = await response.json();
  } catch {
    throw AppError.unauthorized('Google credential could not be verified');
  }
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (
    verified.aud !== env.google.clientId ||
    verified.azp && verified.azp !== env.google.clientId ||
    verified.iss !== 'accounts.google.com' && verified.iss !== 'https://accounts.google.com' ||
    !verified.email ||
    Number(verified.exp) <= nowSeconds
  ) {
    throw AppError.unauthorized('Google credential is invalid for this application');
  }
  if (verified.email_verified !== 'true' && verified.email_verified !== true) {
    throw AppError.unauthorized('Google email is not verified');
  }
  const email = String(verified.email).trim().toLowerCase();
  let { rows } = await query(
    `SELECT id, name, email, phone, role, avatar_url, email_verified_at, is_active
     FROM users WHERE email = $1`,
    [email]
  );
  let user = rows[0];
  if (!user) {
    const randomPassword = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12);
    const insert = await query(
      `INSERT INTO users (name, email, phone, password_hash, avatar_url, email_verified_at)
       VALUES ($1,$2,NULL,$3,$4,now())
       ON CONFLICT (email) DO UPDATE SET email_verified_at = COALESCE(users.email_verified_at, now()), updated_at = now()
       RETURNING id, name, email, phone, role, avatar_url, email_verified_at, is_active`,
      [String(verified.name || 'Google User').trim().slice(0, 100), email, randomPassword, verified.picture || null]
    );
    user = insert.rows[0];
  }
  if (!user.is_active) throw AppError.forbidden('Account is deactivated');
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
    }).refine((v) => Object.keys(v).length > 0, 'Nothing to update'),
  }),
  async (req, res) => {
    const { name, phone } = req.body;
    const { rows } = await query(
      `UPDATE users SET name = COALESCE($2, name), phone = COALESCE($3, phone), updated_at = now()
       WHERE id = $1 RETURNING id, name, email, phone, role, avatar_url, email_verified_at`,
      [req.user.id, name ?? null, phone ?? null]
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
