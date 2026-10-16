const router = require('express').Router();
const { z } = require('zod');
const { query, withTransaction } = require('../../config/db');
const AppError = require('../../utils/AppError');
const validate = require('../../middleware/validate');
const { requireAuth } = require('../../middleware/auth');
const { paginationSchema, toOffset, pageMeta } = require('../../utils/pagination');

const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(2000).default(''),
});

const fmt = (r) => ({
  id: r.id, tourId: r.tour_id, rating: r.rating, comment: r.comment, createdAt: r.created_at,
  author: { id: r.user_id, name: r.user_name },
});

async function refreshTourRating(c, tourId) {
  await c.query(
    `UPDATE tours SET
       avg_rating = COALESCE((SELECT ROUND(AVG(rating)::numeric, 2) FROM reviews WHERE tour_id = $1), 0),
       review_count = (SELECT COUNT(*) FROM reviews WHERE tour_id = $1)
     WHERE id = $1`, [tourId]);
}

router.get('/tours/:tourId/reviews', validate({ query: z.object({ ...paginationSchema }) }), async (req, res) => {
  const total = Number((await query('SELECT COUNT(*) FROM reviews WHERE tour_id = $1', [req.params.tourId])).rows[0].count);
  const { limit, offset } = toOffset(req.query);
  const { rows } = await query(
    `SELECT r.*, u.name AS user_name FROM reviews r JOIN users u ON u.id = r.user_id
     WHERE r.tour_id = $1 ORDER BY r.created_at DESC LIMIT $2 OFFSET $3`,
    [req.params.tourId, limit, offset]
  );
  res.json({ data: rows.map(fmt), meta: pageMeta(req.query, total) });
});

// Create or update my review; only travellers with a completed booking may review.
router.put('/tours/:tourId/reviews', requireAuth, validate({ body: reviewSchema }), async (req, res) => {
  const { tourId } = req.params;
  const eligible = await query(
    `SELECT 1 FROM bookings b JOIN tour_departures d ON d.id = b.departure_id
     WHERE b.user_id = $1 AND d.tour_id = $2 AND b.status = 'completed' LIMIT 1`,
    [req.user.id, tourId]
  );
  if (!eligible.rowCount) throw AppError.forbidden('You can review a tour only after completing it');

  const review = await withTransaction(async (c) => {
    const { rows } = await c.query(
      `INSERT INTO reviews (tour_id, user_id, rating, comment) VALUES ($1,$2,$3,$4)
       ON CONFLICT (tour_id, user_id) DO UPDATE SET rating = EXCLUDED.rating, comment = EXCLUDED.comment
       RETURNING *`,
      [tourId, req.user.id, req.body.rating, req.body.comment]
    );
    await refreshTourRating(c, tourId);
    return rows[0];
  });
  res.status(201).json({ data: fmt({ ...review, user_name: req.user.name }) });
});

router.delete('/reviews/:id', requireAuth, async (req, res) => {
  await withTransaction(async (c) => {
    const { rows } = await c.query('SELECT * FROM reviews WHERE id = $1 FOR UPDATE', [req.params.id]);
    const r = rows[0];
    if (!r) throw AppError.notFound('Review not found');
    if (r.user_id !== req.user.id && req.user.role !== 'admin') throw AppError.forbidden();
    await c.query('DELETE FROM reviews WHERE id = $1', [r.id]);
    await refreshTourRating(c, r.tour_id);
  });
  res.status(204).end();
});

module.exports = router;
