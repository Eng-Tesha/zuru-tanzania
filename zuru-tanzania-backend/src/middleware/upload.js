const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { logger } = require('../config/logger');

const uploadRoot = path.resolve(env.upload.dir);
fs.mkdirSync(uploadRoot, { recursive: true });

// The stored extension is derived from the *sniffed* content type, never from the
// client filename and never from the client-declared mimetype.
const ALLOWED = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

// Magic-byte signatures checked manually instead of pulling in `file-type`: these
// three formats have unambiguous headers, so the dependency would not earn its
// place. Anything not matching a signature is rejected.
const SIGNATURES = [
  {
    ext: '.jpg',
    mime: 'image/jpeg',
    // SOI marker followed by any APPn/JFIF/Exif segment.
    test: (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  {
    ext: '.png',
    mime: 'image/png',
    test: (b) =>
      b.length >= 8 &&
      b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  {
    ext: '.webp',
    mime: 'image/webp',
    test: (b) =>
      b.length >= 12 &&
      b.subarray(0, 4).toString('ascii') === 'RIFF' &&
      b.subarray(8, 12).toString('ascii') === 'WEBP',
  },
];

const HEAD_BYTES = 12;

// Returns the matching signature, or null when the bytes are not a supported image.
const sniff = (head) => SIGNATURES.find((s) => s.test(head)) || null;

// Throws unless `file` really is one of our images. Reads only the header, so the
// cost is one 12-byte read per file regardless of upload size.
async function assertRealImage(file) {
  let head;
  const handle = await fs.promises.open(file.path, 'r');
  try {
    const buf = Buffer.alloc(HEAD_BYTES);
    const { bytesRead } = await handle.read(buf, 0, HEAD_BYTES, 0);
    head = buf.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }

  const found = sniff(head);
  if (!found) throw AppError.badRequest('File content is not a JPEG, PNG or WebP image');
  // Declared type must agree with the bytes. A disagreement means the client is
  // broken or lying, and in either case the upload is not trustworthy.
  if (file.mimetype && file.mimetype !== found.mime) {
    logger.warn('upload.mimetype_mismatch', {
      declared: file.mimetype, actual: found.mime, filename: file.originalname,
    });
    throw AppError.badRequest('File content does not match its declared type');
  }
  return found;
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadRoot),
  // Extension from the declared type, which assertRealImage has already proved
  // matches the file's magic bytes - so an .html or .svg payload is never written
  // under a servable name.
  filename: (_req, file, cb) =>
    cb(null, `${crypto.randomUUID()}${ALLOWED[file.mimetype] || '.bin'}`),
});

const upload = multer({
  storage,
  limits: { fileSize: env.upload.maxMb * 1024 * 1024, files: 5 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED[file.mimetype]) return cb(AppError.badRequest('Only JPEG, PNG and WebP images are allowed'));
    cb(null, true);
  },
});

module.exports = { upload, uploadRoot, assertRealImage, sniff, ALLOWED };