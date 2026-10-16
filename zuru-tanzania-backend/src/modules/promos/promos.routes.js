const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../../config/db');
const AppError = require('../../utils/AppError');
const validate = require('../../middleware/validate');
const { requireAuth, requireRole } = require('../../middleware/auth');
const { resolvePromo } = require('../bookings/pricing.service');

// Promo codes are managed centrally (admin) because they affect every operator's
// revenue. Validation is exposed read-only so a storefront can show "is ZAMBA10
// worth anything?" before the customer commits to a booking.

// Field-level refine covers the "percent cannot exceed 100" rule wherever the
// value appears. The object-level checks below are the cross-field ones.
const promoFields = {
  code: z.string().trim().min(2).max(40).regex(/^[A-Za-z0-9_-]+$/, 'Use letters, digits, dash or underscore'),
  description: z.string().trim().max(200).optional(),
  discountType: z.enum(['percent', 'fixed']),
  discountValue: z.number().positive().refine((v) => v <= 100, 'A percentage discount cannot exceed 100'),
  minTotalTzs: z.number().min(0).optional(),
  maxRedemptions: z.number().int().min(1).optional(),
  startsAt: z.iso.date().optional(),
  expiresAt: z.iso.date().optional(),
};

const windowCheck = (v) => !v.startsAt || !v.expiresAt || v.expiresAt > v.startsAt;

const createSchema = z.object(promoFields)
  .refine(windowCheck, { message: 'expiresAt must be after startsAt', path: ['expiresAt'] });

const updateSchema = z.object({ ...promoFields, isActive: z.boolean().optional() })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update')
  .refine(windowCheck, { message: 'expiresAt must be after startsAt', path: ['expiresAt'] });

const fmt = (p) => ({
  id: p.id, code: p.code, description: p.description,
  discountType: p.discount_type, discountValue: Number(p.discount_value),
  minTotalTzs: p.min_total_tzs == null ? null : Number(p.min_total_tzs),
  maxRedemptions: p.max_redemptions, redemptions: p.redemptions,
  startsAt: p.starts_at, expiresAt: p.expires_at, isActive: p.is_active, createdAt: p.created_at,
});

router.post('/', requireAuth, requireRole('admin'), validate({ body: createSchema }), async (req, res) => {
  const b = req.body;
  if (b.discountType === 'percent' && b.discountValue == null) {
    throw AppError.badRequest('discountValue is required for a percent code');
  }
  const { rows } = await query(
    `INSERT INTO promo_codes (code, description, discount_type, discount_value, min_total_tzs,
        max_redemptions, starts_at, expires_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [b.code.toUpperCase(), b.description ?? '', b.discountType, b.discountValue,
      b.minTotalTzs ?? null, b.maxRedemptions ?? null, b.startsAt ?? null, b.expiresAt ?? null]
  );
  res.status(201).json({ data: fmt(rows[0]) });
});

router.get('/', requireAuth, requireRole('admin'), async (_req, res) => {
  const { rows } = await query('SELECT * FROM promo_codes ORDER BY created_at DESC');
  res.json({ data: rows.map(fmt) });
});

// Public: check a code against a prospective total without needing an account.
router.post('/validate', validate({
  body: z.object({ code: z.string().trim().min(1).max(40), subtotalTzs: z.number().min(0) }),
}), async (req, res) => {
  const { code, subtotalTzs } = req.body;
  const client = { query: (sql, params) => query(sql, params) };
  try {
    const { promo, discountTzs } = await resolvePromo(client, { code, subtotal: subtotalTzs });
    res.json({
      data: {
        code: promo.code,
        description: promo.description,
        discountType: promo.discount_type,
        discountTzs,
        totalAfterDiscountTzs: Math.round((subtotalTzs - discountTzs) * 100) / 100,
      },
    });
  } catch (err) {
    // A storefront wants a reason, not a 400 stack: report it in the body.
    res.json({ data: null, valid: false, reason: err.message });
  }
});

router.patch('/:id', requireAuth, requireRole('admin'), validate({ body: updateSchema }), async (req, res) => {
  const b = req.body;
  const { rows } = await query(
    `UPDATE promo_codes SET
       code = COALESCE($2, code), description = COALESCE($3, description),
       discount_type = COALESCE($4, discount_type), discount_value = COALESCE($5, discount_value),
       min_total_tzs = CASE WHEN $6::boolean THEN $7 ELSE min_total_tzs END,
       max_redemptions = CASE WHEN $8::boolean THEN $9 ELSE max_redemptions END,
       starts_at = COALESCE($10, starts_at), expires_at = COALESCE($11, expires_at),
       is_active = COALESCE($12, is_active)
     WHERE id = $1 RETURNING *`,
    [req.params.id, b.code?.toUpperCase() ?? null, b.description ?? null, b.discountType ?? null,
      b.discountValue ?? null, b.minTotalTzs != null, b.minTotalTzs ?? null,
      b.maxRedemptions != null, b.maxRedemptions ?? null,
      b.startsAt ?? null, b.expiresAt ?? null, b.isActive ?? null]
  );
  if (!rows[0]) throw AppError.notFound('Promo code not found');
  res.json({ data: fmt(rows[0]) });
});

// Deleting is blocked once a code has been used: the redemption history on old
// bookings must stay resolvable, so retire it instead.
router.delete('/:id', requireAuth, requireRole('admin'), async (req, res) => {
  const { rows } = await query('DELETE FROM promo_codes WHERE id = $1 AND redemptions = 0 RETURNING id', [req.params.id]);
  if (rows[0]) return res.status(204).end();
  const used = (await query('SELECT redemptions FROM promo_codes WHERE id = $1', [req.params.id])).rows[0];
  if (!used) throw AppError.notFound('Promo code not found');
  throw AppError.conflict('This code has been redeemed; deactivate it instead of deleting');
});

module.exports = router;