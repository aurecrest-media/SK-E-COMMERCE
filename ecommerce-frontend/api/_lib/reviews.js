import { check, db } from './supabase.js';

/** Reviews: cleaning what shoppers send, and matching them to real orders. */

export const REVIEW_LIMITS = { name: 60, email: 200, textMin: 3, text: 2000 };
export const REMOVE_REASONS = ['spam', 'abusive', 'off_topic', 'private_info', 'duplicate'];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const LINK_PATTERN = /https?:\/\/|www\.|<a\s|\[url/i;

export const isEmail = (value) => EMAIL_PATTERN.test(value);
export const hasLink = (value) => LINK_PATTERN.test(value);

/** One line, trimmed. Longer text than the limit is cut. */
export const line = (value, max) =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';

/** Keeps paragraphs, drops runs of blank lines. */
export const paragraphs = (value, max) =>
  typeof value === 'string'
    ? value
        .replace(/\r\n?/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
        .slice(0, max)
    : '';

/** 1 to 5, or null. */
export function toRating(value) {
  const rating = Number(value);
  return Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : null;
}

/** A real calendar day, "YYYY-MM-DD", no later than today; otherwise null. */
export function toPastDay(value, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ''))) return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(now);
  return value <= today ? value : null;
}

/** Sets, and the products a shopper receives in them. */
const IN_SET = {
  2628: ['2621', '26'], // shampoo & conditioner duo
  9001: ['2628', '2621', '26', '28'], // argan repair package
  9002: ['2628', '2621', '26', '1773'], // argan color package
  5091: ['1958', '1550', '2394'], // dark spot beauty package
};

/** Letters and digits only, so spacing and "&" differences do not matter. */
const key = (name) =>
  String(name ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

/**
 * The old store's product names, as its orders carry them. The eye cream is
 * left out: its old listing has a different name, so those orders never make
 * a review "verified" by themselves.
 */
const OLD_NAMES = new Map(
  [
    ['Magic Hair Dye Colors Shampoo', '1773'],
    [
      'Conditioner For Silky Smooth For All Hair Types, haircare with Natural Argan Conditioner',
      '26',
    ],
    ['Dark Spot Collagen Cream', '1958'],
    [
      'Shampoo & Conditioner For Silky Smooth For All Hair Types, haircare with Natural Argan Conditioner & Oil shampoo',
      '2628',
    ],
    ['Hair Serum Regrowth of Hair, extracted from Organic & Natural ingrediants', '29'],
    ['Collagen Cream Anti Aging Wrinkle', '1550'],
    ['Hair Mask for Dry Damaged Hair and Growth for All Hair And Protein Hair Treatment', '28'],
    ['Foot Peel Mask for Dry Cracked Feet with Moisturizing Gel', '27'],
    ['EYE LASHES SERUM COLLAGEN', '2547'],
    [
      'Shampoo For Silky Smooth For All Hair Types, haircare with Natural Argan Oil shampoo',
      '2621',
    ],
    ['Dark Spot Beauty Package Our best seller', '5091'],
  ].map(([name, id]) => [key(name), id]),
);

/** Whether buying `boughtId` means the shopper has `productId`. */
const covers = (boughtId, productId) =>
  String(boughtId) === String(productId) || (IN_SET[boughtId] ?? []).includes(String(productId));

/**
 * The order that proves this email bought this product, from the orders of
 * the new store (paid ones) and the old one; null when there is none.
 * @param {string} productId
 * @param {{number: string, items: {product_id: string}[]}[]} orders
 * @param {{order_number: string, items: {name: string}[]}[]} oldOrders
 * @returns {string|null} e.g. "SK-7Q4M2X" or "Old store #1234"
 */
export function matchOrder(productId, orders, oldOrders) {
  for (const order of orders) {
    if ((order.items ?? []).some((item) => covers(item.product_id, productId))) {
      return order.number;
    }
  }
  for (const order of oldOrders) {
    const bought = (order.items ?? []).map((item) => OLD_NAMES.get(key(item.name)));
    if (bought.some((id) => id && covers(id, productId))) return `Old store #${order.order_number}`;
  }
  return null;
}

/** Looks the email up in both stores' orders. */
export async function findOrderFor(email, productId) {
  const [orders, oldOrders] = await Promise.all([
    db()
      .from('orders')
      .select('number, items:order_items(product_id)')
      .eq('email', email)
      .in('status', ['paid', 'fulfilled', 'refunded'])
      .then(check),
    db().from('legacy_orders').select('order_number, items').eq('email', email).then(check),
  ]);
  return matchOrder(productId, orders, oldOrders);
}

/** What the shop may see. Never add email, order or network fields here. */
export const toPublicReview = (row) => ({
  id: row.id,
  name: row.name,
  rating: row.rating,
  text: row.body,
  date: row.review_date,
  verified: row.verified === true,
  source: row.source,
});

/** What admins see. */
export const toAdminReview = (row) => ({
  ...toPublicReview(row),
  productId: row.product_id,
  createdAt: row.created_at,
  email: row.email ?? '',
  orderRef: row.order_ref ?? '',
  status: row.status,
  removedReason: row.removed_reason ?? '',
  moderatedBy: row.moderated_by ?? '',
  moderatedAt: row.moderated_at ?? null,
});
