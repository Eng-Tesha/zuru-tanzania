const AppError = require('../../utils/AppError');

// Pricing resolution for a booking. Everything here runs on the caller's
// transaction client so a bad code or tier rolls back with the booking.
//
// Unit price precedence (first match wins):
//   1. departure.price_override  - per-departure price set by the operator
//   2. the requested price tier   - explicit tier id, or the tier matching the
//                                  traveller type/age (resident vs non-resident)
//   3. tours.price_tzs           - the tour's headline price
//
// Tanzanian safari operators quote park fees differently for residents and
// non-residents, which is why traveller_type exists on tour_price_tiers.

function pickTierByType(tiers, { travellerType, ages }) {
  if (travellerType) {
    const exact = tiers.find((t) => t.traveller_type === travellerType);
    if (exact) return exact;
  }
  // Age-bracketed child tiers win when every traveller age falls in one bracket.
  if (ages && ages.length) {
    const bracketed = tiers.filter((t) => t.min_age != null || t.max_age != null);
    if (bracketed.length) {
      const match = bracketed.find((t) =>
        ages.every((a) =>
          a != null &&
          (t.min_age == null || a >= t.min_age) &&
          (t.max_age == null || a <= t.max_age)));
      if (match) return match;
    }
  }
  return null;
}

function resolveUnitPrice({ departure, tiers, priceTierId, travellerType, ages }) {
  if (departure.price_override != null) {
    return { unitTzs: Number(departure.price_override), tierId: null, source: 'departure_override' };
  }
  const active = (tiers || []).filter((t) => t.is_active);

  if (priceTierId) {
    const tier = active.find((t) => t.id === priceTierId);
    // An explicit tier must exist and belong to this tour: never silently price
    // a customer's chosen resident rate at the default rate.
    if (!tier) throw AppError.badRequest('Unknown or inactive price tier for this tour');
    return { unitTzs: Number(tier.price_tzs), tierId: tier.id, source: 'tier', tier };
  }

  const tier = pickTierByType(active, { travellerType, ages });
  if (tier) return { unitTzs: Number(tier.price_tzs), tierId: tier.id, source: 'tier', tier };
  return { unitTzs: Number(departure.price_tzs), tierId: null, source: 'tour' };
}

// Validates a promo code and returns the discount to apply (never more than the
// subtotal). Throws AppError with a customer-safe reason when it cannot be used.
async function resolvePromo(client, { code, subtotal, now = new Date() }) {
  if (!code) return { promo: null, discountTzs: 0 };
  const { rows } = await client.query('SELECT * FROM promo_codes WHERE code = $1', [code.trim().toUpperCase()]);
  const promo = rows[0];
  if (!promo || !promo.is_active) throw AppError.badRequest('Invalid promo code');
  if (promo.starts_at && now < new Date(promo.starts_at)) throw AppError.badRequest('This promo code is not active yet');
  if (promo.expires_at && now > new Date(promo.expires_at)) throw AppError.badRequest('This promo code has expired');
  if (promo.max_redemptions != null && promo.redemptions >= promo.max_redemptions) {
    throw AppError.badRequest('This promo code has reached its redemption limit');
  }
  if (promo.min_total_tzs != null && Number(subtotal) < Number(promo.min_total_tzs)) {
    throw AppError.badRequest(
      `This promo code requires a minimum booking of ${Number(promo.min_total_tzs).toLocaleString('en-TZ')} TZS`
    );
  }

  const raw = promo.discount_type === 'percent'
    ? (Number(subtotal) * Number(promo.discount_value)) / 100
    : Number(promo.discount_value);
  return { promo, discountTzs: Math.min(Math.round(raw * 100) / 100, Number(subtotal)) };
}

// Final money for a booking. `totalTzs` stays the pre-discount subtotal so the
// operator still sees what the trip was worth; `amountDueTzs` is what to collect.
function computeTotals({ unitTzs, seats, discountTzs = 0, depositTzs = null }) {
  const subtotal = Math.round(unitTzs * seats * 100) / 100;
  const discount = Math.min(Math.max(discountTzs, 0), subtotal);
  const amountDue = Math.round((subtotal - discount) * 100) / 100;
  let dueNow = amountDue;
  if (depositTzs != null) {
    const dep = Number(depositTzs);
    if (!(dep > 0)) throw AppError.badRequest('Deposit must be greater than zero');
    if (dep > amountDue) throw AppError.badRequest('Deposit cannot exceed the amount due');
    dueNow = dep;
  }
  return { subtotal, discountTzs: discount, amountDueTzs: amountDue, dueNowTzs: dueNow };
}

module.exports = { resolveUnitPrice, resolvePromo, computeTotals };