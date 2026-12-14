import {
  FREE_SHIPPING_THRESHOLD,
  GIFT_WITH_PURCHASE,
  PROMO_CODES,
  PROMO_EXCLUDED_CATEGORIES,
  SHIPPING_FLAT_RATE,
  SHIPPING_METHODS,
  TAX_RATE,
} from './constants.js';

/**
 * All order money math. Pure, integer-cents only, no React — so it is
 * verifiable in isolation and cannot drift between the drawer, the cart
 * page and the checkout review step.
 */

/**
 * @typedef {{ product: { price: number }, qty: number }} PricedLine
 */

/**
 * @param {PricedLine} line
 * @returns {number} line total in cents
 */
export function lineTotal(line) {
  return line.product.price * line.qty;
}

/**
 * @param {PricedLine[]} lines
 * @returns {number} sum of line totals in cents
 */
export function subtotalOf(lines) {
  return lines.reduce((sum, line) => sum + lineTotal(line), 0);
}

/**
 * Resolves a user-entered promo code to its definition. A first-order spin
 * code is not in PROMO_CODES: pass its definition as `known` (the cart keeps
 * the one the server issued or looked up).
 * @param {string|null|undefined} code
 * @param {object|null} [known] a definition already resolved for this code
 * @returns {{code: string, type: string, value: number, label: string}|null}
 */
export function resolvePromo(code, known = null) {
  if (!code) return null;
  const normalized = String(code).trim().toUpperCase();
  if (known?.code && known.code.toUpperCase() === normalized) return known;
  return PROMO_CODES[normalized] ?? null;
}

/** True when codes may take money off this line (holiday sets are excluded). */
export const isPromoEligible = (line) =>
  !(line.product.categories ?? []).some((category) => PROMO_EXCLUDED_CATEGORIES.includes(category));

/**
 * @param {number} eligibleSubtotal in cents, excluded lines left out
 * @param {object|null} promo
 * @returns {number} discount in cents, never more than the eligible subtotal
 */
export function discountFor(eligibleSubtotal, promo) {
  if (!promo || promo.type !== 'percent') return 0;
  return Math.min(Math.round((eligibleSubtotal * promo.value) / 100), eligibleSubtotal);
}

/**
 * @param {number} amountAfterDiscount in cents
 * @param {string} [methodId]
 * @param {boolean} [hasFreeShipping] a promo that waives the flat rate
 * @returns {number} shipping cost in cents
 */
export function shippingFor(amountAfterDiscount, methodId = 'standard', hasFreeShipping = false) {
  const method = SHIPPING_METHODS.find((m) => m.id === methodId) ?? SHIPPING_METHODS[0];
  if (amountAfterDiscount <= 0) return 0;
  const base =
    hasFreeShipping || amountAfterDiscount >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FLAT_RATE;
  return base + method.surcharge;
}

/**
 * @param {number} taxableAmount in cents
 * @returns {number} tax in cents
 */
export function taxFor(taxableAmount) {
  return Math.round(Math.max(0, taxableAmount) * TAX_RATE);
}

/**
 * The single source of truth for an order's money breakdown.
 *
 * One code per order. Money-off and free-shipping codes count only items that
 * are not holiday sets; if none qualify, or a minimum is not met, the code
 * stays in the bag but takes nothing off, and `promoIssue` says why.
 *
 * @param {{ lines: PricedLine[], promoCode?: string|null, promo?: object|null,
 *           shippingMethodId?: string }} input `promo`: a known definition for promoCode
 * @returns {{subtotal:number, discount:number, shipping:number, tax:number, total:number,
 *            itemCount:number, freeShippingRemaining:number, promo:object|null,
 *            promoApplies:boolean, promoIssue:'excluded'|'minimum'|null,
 *            giftRemaining:number, isGiftUnlocked:boolean}}
 */
export function calculateTotals({
  lines = [],
  promoCode = null,
  promo: knownPromo = null,
  shippingMethodId = 'standard',
}) {
  const subtotal = subtotalOf(lines);
  const promo = resolvePromo(promoCode, knownPromo);
  const eligibleSubtotal = subtotalOf(lines.filter(isPromoEligible));

  let promoIssue = null;
  if (promo && promo.type !== 'gift') {
    if (eligibleSubtotal === 0 && subtotal > 0) promoIssue = 'excluded';
    else if (promo.minSubtotal && eligibleSubtotal < promo.minSubtotal) promoIssue = 'minimum';
  }
  const promoApplies = Boolean(promo) && !promoIssue;

  const discount = promoApplies ? discountFor(eligibleSubtotal, promo) : 0;
  const afterDiscount = subtotal - discount;
  const hasFreeShipping = promoApplies && Boolean(promo.hasFreeShipping);
  const shipping = shippingFor(afterDiscount, shippingMethodId, hasFreeShipping);
  const tax = taxFor(afterDiscount);

  return {
    subtotal,
    discount,
    shipping,
    tax,
    total: afterDiscount + shipping + tax,
    itemCount: lines.reduce((n, line) => n + line.qty, 0),
    freeShippingRemaining: hasFreeShipping
      ? 0
      : Math.max(0, FREE_SHIPPING_THRESHOLD - afterDiscount),
    promo,
    promoApplies,
    promoIssue,
    // Gift with purchase counts the bag before discounts.
    giftRemaining: Math.max(0, GIFT_WITH_PURCHASE.THRESHOLD - subtotal),
    isGiftUnlocked: promo?.type === 'gift' && subtotal >= GIFT_WITH_PURCHASE.THRESHOLD,
  };
}
