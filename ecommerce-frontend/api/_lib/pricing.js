import { createRequire } from 'node:module';
import { calculateTotals } from '../../src/lib/calculateTotals.js';
import { GIFT_WITH_PURCHASE, SHIPPING_METHODS } from '../../src/lib/constants.js';
import { HttpError } from './http.js';

/**
 * Prices an order on the server from the same catalog file and the same
 * money math the storefront uses, so the shopper pays exactly what the bag
 * showed and nobody can change a price from the browser.
 */

const require = createRequire(import.meta.url);
const catalog = require('../../src/data/products.json');
const byId = new Map(catalog.map((product) => [String(product.id), product]));

const MAX_LINES = 50;
const MAX_QTY = 99;

/**
 * @param {{productId: string, qty: number, size?: string|null, color?: string|null}[]} items
 * @param {{promoCode?: string|null, promo?: object|null, shippingMethodId?: string,
 *          overrides?: Map<string, {price: number, inStock: boolean, active: boolean}>}} options
 *   promo: the definition of a code checked elsewhere (a first-order spin code)
 *   overrides: live price and stock from the database (edited in /admin)
 */
export function priceOrder(
  items,
  { promoCode = null, promo = null, shippingMethodId = 'standard', overrides = null } = {},
) {
  if (!Array.isArray(items) || items.length === 0) throw new HttpError(422, 'Your bag is empty.');
  if (items.length > MAX_LINES) throw new HttpError(422, 'Too many items in one order.');
  if (!SHIPPING_METHODS.some((method) => method.id === shippingMethodId)) {
    throw new HttpError(422, 'Choose a shipping method.');
  }

  const lines = items.map((item) => {
    const base = byId.get(String(item?.productId));
    if (!base) throw new HttpError(422, 'An item in your bag is no longer available.');
    const live = overrides?.get(String(base.id));
    if (live && (!live.active || !live.inStock)) {
      throw new HttpError(422, `${base.title} is out of stock. Remove it to continue.`);
    }
    const product = live && Number.isFinite(live.price) ? { ...base, price: live.price } : base;
    if (!Number.isFinite(product.price)) {
      throw new HttpError(422, `${product.title} is not available to buy yet.`);
    }
    const qty = Math.trunc(Number(item.qty));
    if (!(qty >= 1 && qty <= MAX_QTY))
      throw new HttpError(422, 'Check the quantities in your bag.');
    return {
      product,
      qty,
      size: typeof item.size === 'string' ? item.size.slice(0, 40) : null,
      color: typeof item.color === 'string' ? item.color.slice(0, 40) : null,
    };
  });

  const totals = calculateTotals({ lines, promoCode, promo, shippingMethodId });
  if (promoCode && !totals.promo) throw new HttpError(422, 'That code is not recognized.');
  if (totals.promoIssue === 'excluded') {
    throw new HttpError(422, 'Codes do not apply to holiday sets. Remove the code to continue.');
  }
  if (totals.promoIssue === 'minimum') {
    throw new HttpError(
      422,
      `This code needs $${totals.promo.minSubtotal / 100} of eligible items. Holiday sets do not count.`,
    );
  }

  const orderItems = lines.map(({ product, qty, size, color }) => ({
    product_id: String(product.id),
    slug: product.slug,
    title: product.title,
    unit_price_cents: product.price,
    quantity: qty,
    size,
    color,
    is_gift: false,
    line_total_cents: product.price * qty,
  }));

  // Gift with purchase rides along at no charge once unlocked.
  if (totals.isGiftUnlocked) {
    for (const id of GIFT_WITH_PURCHASE.PRODUCT_IDS) {
      const gift = byId.get(String(id));
      if (!gift) continue;
      orderItems.push({
        product_id: String(gift.id),
        slug: gift.slug,
        title: gift.title,
        unit_price_cents: 0,
        quantity: 1,
        size: null,
        color: null,
        is_gift: true,
        line_total_cents: 0,
      });
    }
  }

  return { totals, orderItems };
}

/** English catalog entry, for email event details. */
export const productById = (id) => byId.get(String(id));
