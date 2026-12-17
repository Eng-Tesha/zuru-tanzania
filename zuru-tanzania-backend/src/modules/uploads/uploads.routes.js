const fs = require('fs');
const path = require('path');
const router = require('express').Router();
const { query, withTransaction } = require('../../config/db');
const AppError = require('../../utils/AppError');
const env = require('../../config/env');
const { logger } = require('../../config/logger');
const { requireAuth } = require('../../middleware/auth');
const { upload, uploadRoot, assertRealImage } = require('../../middleware/upload');

const OWNER_TYPES = ['destination', 'tour', 'user', 'place'];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Stored URLs are absolute: the frontend only proxies /api, so a relative
// /uploads/... path would resolve against the Vite origin and 404.
const publicUrl = (filename) =>
  `${env.upload.publicBaseUrl.replace(/\/+$/, '')}/uploads/${filename}`;

const fmt = (r) => ({
  id: r.id,
  ownerType: r.owner_type,
  ownerId: r.owner_id,
  url: r.url,
  filename: r.filename,
  createdAt: r.created_at,
});

async function unlinkAll(files) {
  await Promise.all((files || []).map((file) =>
    fs.promises.unlink(file.path).catch((err) => {
      if (err.code !== 'ENOENT') {
        logger.warn('upload.cleanup_failed', { path: file.path, error: err.message });
      }
    })
  ));
}

// Runs BEFORE multer so an unauthorised caller can never write files to disk.
// Resolves slugs to UUIDs and stores the canonical owner in req.uploadOwner.
async function authorizeOwner(req, _res, next) {
  const { ownerType, ownerId } = req.params;
  if (!OWNER_TYPES.includes(ownerType)) {
    throw AppError.badRequest(`ownerType must be one of: ${OWNER_TYPES.join(', ')}`);
  }

  const isAdmin = req.user.role === 'admin';
  const isOperator = req.user.role === 'operator';
  const isUuid = UUID_RE.test(ownerId);

  if (ownerType === 'user') {
    const isSelf = isUuid && ownerId.toLowerCase() === req.user.id.toLowerCase();
    if (!isAdmin && !isSelf) {
      throw AppError.forbidden('You can only upload images for your own account');
    }
    if (!isUuid) throw AppError.notFound('User not found');
    if (!isSelf) {
      const { rowCount } = await query('SELECT 1 FROM users WHERE id = $1', [ownerId]);
      if (!rowCount) throw AppError.notFound('User not found');
    }
    req.uploadOwner = { type: 'user', id: ownerId };
    return next();
  }

  if (ownerType === 'destination' || ownerType === 'place') {
    if (!isAdmin) {
      throw AppError.forbidden(`Only admins can upload ${ownerType} images`);
    }
    const table = ownerType === 'destination' ? 'destinations' : 'places';
    const label = ownerType === 'destination' ? 'Destination' : 'Place';
    const { rows } = await query(
      `SELECT id FROM ${table} WHERE ${isUuid ? 'id' : 'slug'} = $1`, [ownerId]
    );
    if (!rows[0]) throw AppError.notFound(`${label} not found`);
    req.uploadOwner = { type: ownerType, id: rows[0].id };
    return next();
  }

  // tour: owning operator or admin
  if (!isAdmin && !isOperator) {
    throw AppError.forbidden('Only operators and admins can upload tour images');
  }
  const { rows } = await query(
    `SELECT id, operator_id FROM tours WHERE ${isUuid ? 'id' : 'slug'} = $1`, [ownerId]
  );
  const tour = rows[0];
  if (!tour) throw AppError.notFound('Tour not found');
  if (!isAdmin && tour.operator_id !== req.user.id) {
    throw AppError.forbidden('You can only upload images for your own tours');
  }
  req.uploadOwner = { type: 'tour', id: tour.id };
  next();
}

// POST /api/uploads/:ownerType/:ownerId — multipart field `images` (max 5).
router.post(
  '/:ownerType/:ownerId',
  requireAuth,
  authorizeOwner,
  upload.array('images', 5),
  async (req, res) => {
    const files = req.files || [];
    try {
      if (!files.length) {
        throw AppError.badRequest('At least one image file is required (field name: images)');
      }
      // Verify magic bytes for every file before touching the database.
      for (const file of files) await assertRealImage(file);

      const { type, id } = req.uploadOwner;
      const rows = await withTransaction(async (client) => {
        const inserted = [];
        for (const file of files) {
          const { rows: [row] } = await client.query(
            `INSERT INTO images (owner_type, owner_id, url, filename, uploaded_by)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id, owner_type, owner_id, url, filename, created_at`,
            [type, id, publicUrl(file.filename), file.filename, req.user.id]
          );
          inserted.push(row);
        }
        return inserted;
      });

      res.status(201).json({ data: rows.map(fmt) });
    } catch (err) {
      await unlinkAll(files);
      throw err;
    }
  }
);

// DELETE /api/uploads/:imageId — uploader, admin, or operator (non-user images).
router.delete('/:imageId', requireAuth, async (req, res) => {
  const { rows } = await query(
    'SELECT id, owner_type, filename, uploaded_by FROM images WHERE id = $1',
    [req.params.imageId]
  );
  const image = rows[0];
  if (!image) throw AppError.notFound('Image not found');

  const isUploader = image.uploaded_by === req.user.id;
  const isAdmin = req.user.role === 'admin';
  const isOperator = req.user.role === 'operator' && image.owner_type !== 'user';
  if (!isUploader && !isAdmin && !isOperator) {
    throw AppError.forbidden('You do not have permission to delete this image');
  }

  await query('DELETE FROM images WHERE id = $1', [image.id]);

  // path.basename guards against a tampered filename escaping uploadRoot.
  const storedName = path.basename(image.filename || '');
  if (storedName) {
    await fs.promises.unlink(path.join(uploadRoot, storedName)).catch((err) => {
      if (err.code !== 'ENOENT') {
        logger.warn('upload.delete_file_failed', { filename: storedName, error: err.message });
      }
    });
  }

  res.status(204).end();
});

module.exports = router;
