const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../../config/db');
const AppError = require('../../utils/AppError');
const validate = require('../../middleware/validate');
const { requireAuth, requireRole, optionalAuth } = require('../../middleware/auth');
const { paginationSchema, toOffset, pageMeta } = require('../../utils/pagination');
const { uniqueSlug } = require('../../utils/slug');

// Health facilities directory (hospitals, clinics, pharmacies). Read-only public.
// Reads health_facilities (migration 010).

const listSchema = z.object({
  ...paginationSchema,
  city: z.string().trim().max(120).optional(),
  type: z.enum(['hospital', 'clinic', 'emergency', 'pharmacy', 'lab', 'specialist']).optional(),
  emergency: z.enum(['true', 'false']).optional(),
  q: z.string().trim().max(120).optional(),
});

const fmt = (h) => ({
  id: h.id,
  name: h.name,
  slug: h.slug,
  type: h.type,
  city: h.city,
  region: h.region,
  address: h.address,
  phone: h.phone,
  coordinates: h.coordinates,
  specialities: h.specialities,
  services: h.services,
  languages: h.languages,
  rating: Number(h.rating),
  reviewCount: h.review_count,
  image: h.cover_image,
  isEmergency: h.is_emergency,
  hours: h.hours,
  insurance: h.insurance,
});

router.get('/', optionalAuth, validate({ query: listSchema }), async (req, res) => {
  const { city, type, emergency, q } = req.query;
  const params = [];
  const where = ['is_published = TRUE'];
  if (city) { params.push(`%${city}%`); where.push(`(city ILIKE $${params.length} OR region ILIKE $${params.length})`); }
  if (type) { params.push(type); where.push(`type = $${params.length}`); }
  if (emergency === 'true') where.push('is_emergency = TRUE');
  if (q) { params.push(`%${q}%`); where.push(`(name ILIKE $${params.length} OR address ILIKE $${params.length} OR specialities::text ILIKE $${params.length})`); }
  const whereSql = `WHERE ${where.join(' AND ')}`;

  const { limit, offset } = toOffset(req.query);
  const total = Number((await query(`SELECT COUNT(*) FROM health_facilities ${whereSql}`, params)).rows[0].count);
  const { rows } = await query(
    `SELECT * FROM health_facilities ${whereSql}
     ORDER BY is_emergency DESC, rating DESC, name ASC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );
  res.json({ data: rows.map(fmt), meta: pageMeta(req.query, total) });
});

router.get('/:id', optionalAuth, async (req, res) => {
  const isUuid = /^[0-9a-f-]{36}$/i.test(req.params.id);
  const { rows } = await query(
    `SELECT * FROM health_facilities WHERE ${isUuid ? 'id' : 'slug'} = $1 AND is_published`,
    [req.params.id]
  );
  const h = rows[0];
  if (!h) throw AppError.notFound('Facility not found');
  res.json({ data: fmt(h) });
});

// ===================== Admin CRUD: Create, Edit, Delete ===================

const adminHospitalSchema = z.object({
  name: z.string().trim().min(2).max(120),
  type: z.enum(['hospital', 'clinic', 'emergency', 'pharmacy', 'lab', 'specialist']),
  city: z.string().trim().min(2).max(120),
  region: z.string().trim().max(80).optional(),
  address: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(40).optional(),
  coordinates: z.string().trim().max(80).optional(),
  specialities: z.array(z.string().trim()).optional(),
  services: z.array(z.string().trim()).optional(),
  languages: z.array(z.string().trim()).optional(),
  rating: z.coerce.number().min(0).max(5).optional(),
  isEmergency: z.boolean().optional(),
  hours: z.string().trim().max(120).optional(),
  insurance: z.string().trim().max(120).optional(),
});
const adminHospitalPatchSchema = adminHospitalSchema.partial();

const hospitalFields = [
  ['name', 'name'], ['type', 'type'], ['city', 'city'], ['region', 'region'],
  ['address', 'address'], ['phone', 'phone'], ['coordinates', 'coordinates'],
  ['specialities', 'specialities'], ['services', 'services'], ['languages', 'languages'],
  ['rating', 'rating'], ['isEmergency', 'is_emergency'], ['hours', 'hours'], ['insurance', 'insurance'],
];

router.post('/', requireAuth, requireRole('admin'), validate({ body: adminHospitalSchema }), async (req, res) => {
  const { name, type, city, region, address, phone, coordinates, specialities, services, languages, rating, isEmergency, hours, insurance } = req.body;
  const slug = await uniqueSlug(name, async (s) => (await query('SELECT 1 FROM health_facilities WHERE slug = $1', [s])).rowCount > 0);
  const { rows } = await query(
    `INSERT INTO health_facilities (name, slug, type, city, region, address, phone, coordinates, specialities, services, languages, rating, is_emergency, hours, insurance, is_published, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, COALESCE($6, ''), $7, $8, $9, $10, $11, COALESCE($12, 0), COALESCE($13, FALSE), COALESCE($14, ''), $15, TRUE, NOW(), NOW())
     RETURNING *`,
    [name, slug, type, city, region, address, phone, coordinates, specialities ?? [], services ?? [], languages ?? [], rating, isEmergency, hours, insurance]
  );
  res.status(201).json({ data: { ...fmt(rows[0]), ok: true } });
});

router.patch('/:id', requireAuth, requireRole('admin'), validate({ body: adminHospitalPatchSchema }), async (req, res) => {
  const { id } = req.params;
  const isUuid = /^[0-9a-f-]{36}$/i.test(id);
  const updateFields = [];
  const params = [];
  for (const [key, column] of hospitalFields) {
    if (req.body[key] !== undefined) {
      params.push(req.body[key]);
      updateFields.push(`${column} = $${params.length}`);
    }
  }
  if (!updateFields.length) throw AppError.badRequest('No fields to update');
  params.push(id);
  const { rows } = await query(
    `UPDATE health_facilities SET ${updateFields.join(', ')}, updated_at = NOW() WHERE ${isUuid ? 'id' : 'slug'} = $${params.length} RETURNING *`,
    params
  );
  if (rows.length === 0) throw AppError.notFound('Facility not found');
  res.json({ data: { ...fmt(rows[0]), ok: true } });
});

router.delete('/:id', requireAuth, requireRole('admin'), async (req, res) => {
  const { id } = req.params;
  const isUuid = /^[0-9a-f-]{36}$/i.test(id);
  const { rowCount } = await query(`DELETE FROM health_facilities WHERE ${isUuid ? 'id' : 'slug'} = $1`, [id]);
  if (rowCount === 0) throw AppError.notFound('Facility not found');
  res.json({ data: { ok: true } });
});

module.exports = router;
