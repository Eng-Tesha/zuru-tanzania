const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../../config/db');
const AppError = require('../../utils/AppError');
const validate = require('../../middleware/validate');
const { requireAuth } = require('../../middleware/auth');

const itemSchema = z.object({
  itemType: z.enum(['stay', 'restaurant', 'tour', 'destination', 'place', 'flight']),
  itemId: z.uuid(),
});

router.get('/', requireAuth, async (req, res) => {
  const { rows } = await query(`
    SELECT id, item_type, item_id, created_at
    FROM wishlists
    WHERE user_id = $1
    ORDER BY created_at DESC
  `, [req.user.id]);
  res.json({ data: rows.map((row) => ({
    id: row.id,
    itemType: row.item_type,
    itemId: row.item_id,
    createdAt: row.created_at,
  })) });
});

router.post('/', requireAuth, validate({ body: itemSchema }), async (req, res) => {
  const { itemType, itemId } = req.body;
  const { rows } = await query(`
    INSERT INTO wishlists (user_id, item_type, item_id)
    VALUES ($1,$2,$3)
    ON CONFLICT (user_id, item_type, item_id) DO UPDATE SET created_at = wishlists.created_at
    RETURNING id, item_type, item_id, created_at
  `, [req.user.id, itemType, itemId]);
  const row = rows[0];
  res.status(201).json({ data: {
    id: row.id,
    itemType: row.item_type,
    itemId: row.item_id,
    createdAt: row.created_at,
  } });
});

router.delete('/:id', requireAuth, async (req, res) => {
  const result = await query(
    'DELETE FROM wishlists WHERE id = $1 AND user_id = $2',
    [req.params.id, req.user.id]
  );
  if (!result.rowCount) throw AppError.notFound('Wishlist item not found');
  res.status(204).end();
});

router.delete('/item/:itemType/:itemId', requireAuth, async (req, res) => {
  if (!['stay','restaurant','tour','destination','place','flight'].includes(req.params.itemType)) {
    throw AppError.badRequest('Invalid wishlist item type');
  }
  await query(
    'DELETE FROM wishlists WHERE user_id = $1 AND item_type = $2 AND item_id = $3',
    [req.user.id, req.params.itemType, req.params.itemId]
  );
  res.status(204).end();
});

module.exports = router;
