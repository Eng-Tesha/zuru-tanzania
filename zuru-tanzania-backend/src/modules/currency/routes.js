const router = require('express').Router();
const { z } = require('zod');
const { query } = require('../../config/db');
const AppError = require('../../utils/AppError');
const validate = require('../../middleware/validate');
const { optionalAuth } = require('../../middleware/auth');

// Currency exchange. Rows in currency_rates store the value of 1 TZS expressed
// in each foreign currency ("rate = target-per-TZS"). The API additionally
// serves per-unit foreign->TZS rates for display, and a converter endpoint.

const listSchema = z.object({
  base: z.string().trim().max(3).optional(),
});

const CURRENCY_LABELS = {
  TZS: { label: 'Tanzanian Shilling', symbol: 'TSh' },
  USD: { label: 'US Dollar', symbol: '$' },
  EUR: { label: 'Euro', symbol: '€' },
  GBP: { label: 'British Pound', symbol: '£' },
  KES: { label: 'Kenyan Shilling', symbol: 'KSh' },
  BWP: { label: 'Botswana Pula', symbol: 'P' },
  ZAR: { label: 'South African Rand', symbol: 'R' },
  AUD: { label: 'Australian Dollar', symbol: 'A$' },
  CAD: { label: 'Canadian Dollar', symbol: 'C$' },
  RWF: { label: 'Rwandan Franc', symbol: 'FRw' },
  UGX: { label: 'Ugandan Shilling', symbol: 'USh' },
  CHF: { label: 'Swiss Franc', symbol: 'CHF' },
  INR: { label: 'Indian Rupee', symbol: '₹' },
  JPY: { label: 'Japanese Yen', symbol: '¥' },
};

router.get('/', optionalAuth, validate({ query: listSchema }), async (req, res) => {
  const base = (req.query.base || 'TZS').toUpperCase();
  if (base !== 'TZS') {
    throw AppError.badRequest('Only TZS-based rates are stored; request the base unit you need via /convert');
  }

  const { rows } = await query(
    'SELECT currency, rate, updated_at FROM currency_rates WHERE base = $1 ORDER BY currency',
    [base]
  );
  const native = rows.find((r) => r.currency === 'TZS');

  const data = rows.map((r) => {
    const meta = CURRENCY_LABELS[r.currency] || { label: r.currency, symbol: r.currency };
    const perTzs = Number(r.rate); // 1 TZS -> this many units of the currency
    const tzsPerUnit = perTzs > 0 ? 1 / perTzs : null; // 1 unit -> this many TZS
    return {
      code: r.currency,
      label: meta.label,
      symbol: meta.symbol,
      perTzs,
      tzsPerUnit: tzsPerUnit === null ? null : Math.round(tzsPerUnit * 100) / 100,
      updatedAt: r.updated_at,
    };
  });

  if (!native) {
    data.unshift({
      code: 'TZS',
      label: CURRENCY_LABELS.TZS.label,
      symbol: CURRENCY_LABELS.TZS.symbol,
      perTzs: 1,
      tzsPerUnit: 1,
      updatedAt: new Date().toISOString(),
    });
  }

  res.json({
    data,
    meta: { base: 'TZS', note: 'Rates from the Zuru demo snapshot; refresh via an live FX provider in production.' },
  });
});

// GET /api/currency/convert?from=USD&to=TZS&amount=100
const convertSchema = z.object({
  from: z.string().trim().length(3),
  to: z.string().trim().length(3),
  amount: z.coerce.number().min(0),
});

router.get('/convert', optionalAuth, validate({ query: convertSchema }), async (req, res) => {
  const from = req.query.from.toUpperCase();
  const to = req.query.to.toUpperCase();
  const amount = req.query.amount;

  if (from === to) {
    return res.json({ data: { amount, from, to, result: amount, rate: 1 } });
  }

  const { rows } = await query('SELECT currency, rate FROM currency_rates WHERE base = $1', ['TZS']);
  const rateByCurrency = Object.fromEntries(rows.map((r) => [r.currency, Number(r.rate)]));
  if (rateByCurrency.TZS === undefined) rateByCurrency.TZS = 1;

  const fromRate = rateByCurrency[from];
  const toRate = rateByCurrency[to];
  if (fromRate === undefined || toRate === undefined || fromRate <= 0 || toRate <= 0) {
    throw AppError.notFound(`No TZS-based rate for ${from === to ? from : `${from}/${to}`}`);
  }

  // amount in `from` -> TZS -> `to`
  const amountInTzs = amount / fromRate;
  const result = amountInTzs * toRate;

  res.json({
    data: {
      amount,
      from,
      to,
      result: Math.round(result * 100) / 100,
      rate: Math.round((toRate / fromRate) * 1e6) / 1e6,
      snapshot: 'demo',
    },
  });
});

module.exports = router;
