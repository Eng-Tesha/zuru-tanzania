const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../../config/db');
const { optionalAuth, requireAuth, requireRole } = require('../../middleware/auth');
const validate = require('../../middleware/validate');
const env = require('../../config/env');
const { logger } = require('../../config/logger');

// Fallback trip plan: used when AI is not configured (including true offline).
function fallbackPlan({ destination, travellers, budgetBrief, notes, cheapestUnit = 0 }) {
  const lines = ['Fallback trip plan (no AI configured):'];
  const dest = destination || 'anywhere in Tanzania';
  const travellersCount = travellers || '1';
  const budget = budgetBrief || (cheapestUnit > 0
    ? `from TZS ${cheapestUnit.toLocaleString()} per person (cheapest published tour)`
    : 'flexible (no published tour prices yet)');
  lines.push(
    `Day-by-day plan for ${dest} with ${travellersCount} traveller(s), budget ${budget}.`,
  );
  lines.push(
    'Day 1: arrive, settle in, orientation walk and local guide booking.',
  );
  lines.push(
    'Day 2: early morning safari or guided cultural visit; packed lunch; return by early evening.',
  );
  lines.push(
    'Day 3: guided day trip or spa/wellness day; light meals and water.',
  );
  lines.push(
    'Day 4: final guided activity and departure.',
  );
  lines.push(
    'Assumptions: book a registered guide and licensed 4x4 transport; use bottled/boiled water;',
  );
  lines.push('    watch out for night-time theft in unfamiliar areas; share your route with someone you trust.');
  if (notes) lines.push('', `Notes: ${notes}.`);
  return lines.join('\n');
}

// GET /api/ai/health — is the AI configured? (frontend redirects to this before
// showing a planning widget, so a missing key yields a clean offline-ish state.)
router.get('/health', (_req, res) => {
  res.json({
    data: {
      enabled: env.ai.enabled,
      configured: !!env.ai.apiKey,
      model: env.ai.model,
    },
  });
});

// GET /api/ai/phrases — user-editable translation strings, in the user's
// preferred languages ordered by order_idx.
const phraseSchema = z.string().min(1).max(100);
const phraseQuery = z.object({
  key: phraseSchema.optional(),
  locale: phraseSchema.optional(),
});

router.get('/phrases', optionalAuth, validate({ query: phraseQuery }), async (req, res) => {
  const { key, locale } = req.query;
  const where = [];
  const params = [];
  // The VALUE goes into params; the SQL fragment goes into where. (These were
  // swapped, so the query searched for the literal string 'key = $1' and
  // translations always came back empty.)
  if (key) {
    params.push(key);
    where.push(`key = $${params.length}`);
  }
  if (locale) {
    params.push(locale);
    where.push(`locale = $${params.length}`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const { rows } = await query(
    `SELECT key, locale, value FROM translation_keys ${whereSql} ORDER BY locale, key`,
    params,
  );
  const byLocale = new Map();
  for (const r of rows) {
    if (!byLocale.has(r.locale)) byLocale.set(r.locale, new Map());
    byLocale.get(r.locale).set(r.key, r.value);
  }
  // Inner maps must become plain objects too: JSON.stringify serialises a Map as {},
  // which served an empty payload for every locale until this was fixed.
  res.json({ data: Object.fromEntries([...byLocale].map(([loc, m]) => [loc, Object.fromEntries(m)])) });
});

// POST /api/ai/phrases — create or update a translation string (admin only).
const phraseWriteSchema = z.object({
  key: z.string().trim().min(1).max(200),
  locale: z.string().trim().min(2).max(10),
  value: z.string().trim().min(1).max(2000),
});

router.post('/phrases', requireAuth, requireRole('admin'), validate({ body: phraseWriteSchema }), async (req, res) => {
  const { key, locale, value } = req.body;
  const { rows } = await query(
    `INSERT INTO translation_keys (key, locale, value)
     VALUES ($1, $2, $3)
     ON CONFLICT (key, locale) DO UPDATE SET value = EXCLUDED.value
     RETURNING key, locale, value`,
    [key, locale, value]
  );
  res.status(201).json({ data: rows[0] });
});

// GET /api/ai/preferences — logged-in user's planner + language prefs.
router.get('/preferences', requireAuth, async (req, res) => {
  const { rows } = await query(
    `SELECT user_id, language_code, currency_code, home_region, travel_style, budget_tier, interests
     FROM user_ai_preferences WHERE user_id = $1`, [req.user.id],
  );
  // Return defaults on first use instead of a 404 the client has to special-case.
  const row = rows[0] || {
    user_id: req.user.id,
    language_code: 'en',
    currency_code: 'TZS',
    home_region: '',
    travel_style: '',
    budget_tier: '',
    interests: '',
  };
  res.json({ data: row });
});

// PATCH /api/ai/preferences — merge stored preferences with caller-supplied fields.
const updateSchema = z
  .object({
    languageCode: z.string().max(10).optional(),
    currencyCode: z.string().max(10).optional(),
    homeRegion: z.string().max(200).optional(),
    travelStyle: z.string().max(500).optional(),
    budgetTier: z.string().max(100).optional(),
    interests: z.string().max(1000).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

router.patch('/preferences', requireAuth, validate({ body: updateSchema }), async (req, res) => {
  const u = req.user.id;
  const existing = (await query(
    `SELECT language_code, currency_code, home_region, travel_style, budget_tier, interests
     FROM user_ai_preferences WHERE user_id = $1`, [u],
  )).rows[0];

  const next = {
    language_code: req.body.languageCode ?? existing?.language_code ?? 'en',
    currency_code: req.body.currencyCode ?? existing?.currency_code ?? 'TZS',
    home_region: req.body.homeRegion ?? existing?.home_region ?? '',
    travel_style: req.body.travelStyle ?? existing?.travel_style ?? '',
    budget_tier: req.body.budgetTier ?? existing?.budget_tier ?? '',
    interests: req.body.interests ?? existing?.interests ?? '',
  };

  await query(
    `INSERT INTO user_ai_preferences (user_id, language_code, currency_code, home_region, travel_style, budget_tier, interests, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, now())
     ON CONFLICT (user_id) DO UPDATE SET
       language_code = EXCLUDED.language_code,
       currency_code = EXCLUDED.currency_code,
       home_region = EXCLUDED.home_region,
       travel_style = EXCLUDED.travel_style,
       budget_tier = EXCLUDED.budget_tier,
       interests = EXCLUDED.interests,
       updated_at = now()`,
    [u, next.language_code, next.currency_code, next.home_region, next.travel_style, next.budget_tier, next.interests],
  );
  res.json({ data: next });
});

// GET /api/ai/plans — planner output and history.
router.get('/plans', requireAuth, async (req, res) => {
  const { rows } = await query(
    `SELECT id, destination, start_date, end_date, travellers, budget_brief, notes, plan_text, created_at, updated_at
     FROM user_trip_plans WHERE user_id = $1 ORDER BY created_at DESC`, [req.user.id],
  );
  res.json({ data: rows });
});

// POST /api/ai/plan request body.
const createSchema = z.object({
  destination: z.string().trim().max(160).optional(),
  startDate: z.string().trim().max(160).optional(),
  endDate: z.string().trim().max(160).optional(),
  travellers: z.string().trim().max(160).optional(),
  budgetBrief: z.string().trim().max(600).optional(),
  notes: z.string().trim().max(2000).optional(),
});

// POST /api/ai/plan — ask the AI for a grounded trip plan.
router.post('/plan', requireAuth, validate({ body: createSchema }), async (req, res) => {
  const user = req.user.id;
  const destination = (req.body.destination || '').trim();
  const travellers = (req.body.travellers || '').trim();
  const budgetBrief = (req.body.budgetBrief || '').trim();
  const notes = (req.body.notes || '').trim();

  // Deterministic cheapest-unit fallback, computed before the AI block.
  const { rows: unitRows } = await query(
    `SELECT COALESCE(MIN(price_tzs), 0) AS cheapest_unit FROM tours WHERE is_published`,
  );
  const cheapestUnit = Number(unitRows[0]?.cheapest_unit ?? 0);

  // 2) Call the AI if enabled, otherwise build a deterministic fallback plan.
  let plan;
  if (env.ai.enabled && env.ai.apiKey) {
    const OpenAI = require('openai');
    const client = new OpenAI({ apiKey: env.ai.apiKey });
    const catalogue = await query(
      `SELECT t.title, t.category, t.difficulty, t.duration_days, t.price_tzs, d.name AS destination
       FROM tours t JOIN destinations d ON d.id = t.destination_id
       WHERE t.is_published AND d.is_published ORDER BY t.price_tzs LIMIT 80`,
    );
    const lines = ['Available Tanzania tours for planning:'];
    for (const t of catalogue.rows) {
      lines.push(
        `- ${t.title} in ${t.destination} — ${t.category}, ${t.difficulty}, ${t.duration_days} days, TZS ${Number(t.price_tzs).toLocaleString()}`,
      );
    }
    const systemPrompt = [
      'You are Zuru, a smart trip planner for Zuru Tanzania (zuru.co.tz), a travel booking platform in Tanzania.',
      'Produce a concise, practical day-by-day itinerary as plain text.',
      'Include destination, transport, meals, activity and budget for each day if enough detail is known.',
      'If the user gave a budget, keep the whole trip inside it and explicitly list the remaining budget at the end.',
      'Split into exact days (Day 1, Day 2, ...).',
      `Fallback unit price (cheapest published tour): TZS ${cheapestUnit.toLocaleString()}.`,
      'Never invent tours, prices or facts; use only the catalogue and general knowledge of Tanzania travel.',
      'List any assumptions you made.',
    ].join('\n');
    const userPrompt = [
      'Plan a trip for:',
      `destination: ${destination || 'anywhere in Tanzania'}`,
      `dates: ${req.body.startDate || 'any'} → ${req.body.endDate || 'any'}`,
      `travellers: ${travellers || '1'}`,
      `budget: ${budgetBrief || 'no budget given'}`,
      `notes: ${notes || 'none'}`,
      '',
      'Catalogue:',
      lines.join('\n'),
    ].join('\n');
    try {
      const completion = await client.chat.completions.create({
        model: env.ai.model,
        messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }],
        max_tokens: env.ai.maxTokens,
        temperature: env.ai.temperature,
      });
      plan = completion.choices[0]?.message?.content || 'I could not generate a plan. Please try again later.';
    } catch (err) {
      logger.error('ai.plan.failed', { error: err.message });
      return res.status(503).json({ error: { code: 'ai_unavailable', message: 'The AI planner is not available right now.' } });
    }
  } else {
    plan = fallbackPlan({ destination, travellers, budgetBrief, notes, cheapestUnit });
  }

  // 3) Persist the plan (no PII beyond the fields the user supplied).
  const { rows } = await query(
    `INSERT INTO user_trip_plans (user_id, destination, start_date, end_date, travellers, budget_brief, notes, plan_text)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id, created_at, updated_at`,
    [user, destination || null, req.body.startDate || null, req.body.endDate || null, travellers || null, budgetBrief || null, notes || null, plan],
  );
  res.status(201).json({ data: { id: rows[0].id, plan, createdAt: rows[0].created_at, updatedAt: rows[0].updated_at } });
});

module.exports = router;


