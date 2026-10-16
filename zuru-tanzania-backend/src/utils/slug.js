const slugify = require('slugify');
const crypto = require('crypto');

const makeSlug = (text) => slugify(text, { lower: true, strict: true, trim: true });

// Appends a short random suffix when the base slug is already taken.
async function uniqueSlug(text, exists) {
  const base = makeSlug(text) || 'item';
  if (!(await exists(base))) return base;
  for (let i = 0; i < 5; i++) {
    const candidate = `${base}-${crypto.randomBytes(2).toString('hex')}`;
    if (!(await exists(candidate))) return candidate;
  }
  return `${base}-${Date.now()}`;
}

module.exports = { makeSlug, uniqueSlug };
