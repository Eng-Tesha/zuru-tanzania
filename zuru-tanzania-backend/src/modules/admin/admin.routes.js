const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../../config/db');
const AppError = require('../../utils/AppError');
const validate = require('../../middleware/validate');
const { requireAuth, requireRole } = require('../../middleware/auth');
const { paginationSchema, toOffset, pageMeta } = require('../../utils/pagination');
const { expireStaleBookings } = require('../bookings/bookings.service');
const { revokeAllForUser } = require('../../utils/tokens');

router.use(requireAuth, requireRole('admin'));

router.get('/stats', async (_req, res) => {
  const [users, tours, bookings, revenue, byMonth, top] = await Promise.all([
    query(`SELECT role, COUNT(*)::int AS count FROM users GROUP BY role`),
    query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE is_published)::int AS published FROM tours`),
    query(`SELECT status, COUNT(*)::int AS count FROM bookings GROUP BY status`),
    query(`SELECT COALESCE(SUM(amount_tzs),0)::float8 AS total FROM payments WHERE status = 'successful'`),
    query(`SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') AS month, SUM(amount_tzs)::float8 AS revenue_tzs
           FROM payments WHERE status = 'successful' AND created_at > now() - interval '12 months'
           GROUP BY 1 ORDER BY 1`),
    query(`SELECT t.id, t.title, COUNT(b.id)::int AS bookings, COALESCE(SUM(b.seats),0)::int AS seats
           FROM tours t JOIN tour_departures d ON d.tour_id = t.id
           JOIN bookings b ON b.departure_id = d.id AND b.status IN ('confirmed','completed')
           GROUP BY t.id ORDER BY bookings DESC LIMIT 5`),
  ]);
  res.json({
    data: {
      users: Object.fromEntries(users.rows.map((r) => [r.role, r.count])),
      tours: tours.rows[0],
      bookings: Object.fromEntries(bookings.rows.map((r) => [r.status, r.count])),
      revenueTzs: revenue.rows[0].total,
      revenueByMonth: byMonth.rows.map((r) => ({ month: r.month, revenueTzs: r.revenue_tzs })),
      topTours: top.rows,
    },
  });
});

const usersQuery = z.object({
  ...paginationSchema,
  q: z.string().trim().max(100).optional(),
  role: z.enum(['user', 'operator', 'admin']).optional(),
});

router.get('/users', validate({ query: usersQuery }), async (req, res) => {
  const params = [];
  const where = [];
  if (req.query.q) { params.push(`%${req.query.q}%`); where.push(`(name ILIKE $${params.length} OR email ILIKE $${params.length})`); }
  if (req.query.role) { params.push(req.query.role); where.push(`role = $${params.length}`); }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const { limit, offset } = toOffset(req.query);
  const total = Number((await query(`SELECT COUNT(*) FROM users ${whereSql}`, params)).rows[0].count);
  const { rows } = await query(
    `SELECT id, name, email, phone, role, is_active, created_at FROM users ${whereSql}
     ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );
  res.json({
    data: rows.map((u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role,
      isActive: u.is_active, createdAt: u.created_at })),
    meta: pageMeta(req.query, total),
  });
});

router.patch('/users/:id', validate({
  body: z.object({
    role: z.enum(['user', 'operator', 'admin']).optional(),
    isActive: z.boolean().optional(),
  }).refine((v) => Object.keys(v).length > 0, 'Nothing to update'),
}), async (req, res) => {
  if (req.params.id === req.user.id) throw AppError.badRequest('Admins cannot change their own role or status');
  const { role, isActive } = req.body;
  const { rows } = await query(
    `UPDATE users SET role = COALESCE($2, role), is_active = COALESCE($3, is_active), updated_at = now()
     WHERE id = $1 RETURNING id, name, email, role, is_active`,
    [req.params.id, role ?? null, isActive ?? null]
  );
  if (!rows[0]) throw AppError.notFound('User not found');
  if (isActive === false || role) await revokeAllForUser(rows[0].id);
  res.json({ data: { id: rows[0].id, name: rows[0].name, email: rows[0].email, role: rows[0].role, isActive: rows[0].is_active } });
});

router.get('/payments', validate({ query: z.object({
  ...paginationSchema,
  status: z.enum(['pending', 'successful', 'failed', 'refunded']).optional(),
}) }), async (req, res) => {
  const params = [];
  let where = '';
  if (req.query.status) { params.push(req.query.status); where = 'WHERE p.status = $1'; }
  const { limit, offset } = toOffset(req.query);
  const total = Number((await query(`SELECT COUNT(*) FROM payments p ${where}`, params)).rows[0].count);
  const { rows } = await query(
    `SELECT p.id, p.status, p.method, p.phone, p.amount_tzs::float8 AS amount_tzs, p.provider, p.provider_ref,
            p.created_at, b.reference AS booking_reference
     FROM payments p JOIN bookings b ON b.id = p.booking_id ${where}
     ORDER BY p.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );
  res.json({ data: rows, meta: pageMeta(req.query, total) });
});

// Manually trigger the stale-booking sweep (also runs on a timer in server.js).
router.post('/maintenance/expire-bookings', async (_req, res) => {
  res.json({ expired: await expireStaleBookings() });
});

module.exports = router;
