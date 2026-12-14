import { check, db } from './supabase.js';

/**
 * Live price and stock from the products table, edited in /admin. The
 * catalog file still holds names, photos and copy; these values sit on top
 * so a price change or "out of stock" shows without a new deploy.
 *
 * Kept for a few seconds per warm function so a busy checkout does not query
 * on every call.
 */

const TTL_MS = 10_000;
let cached = null;

/** @returns {Promise<Map<string, {price: number, inStock: boolean, active: boolean}>>} */
export async function loadCatalogOverrides() {
  if (cached && Date.now() - cached.at < TTL_MS) return cached.map;
  const rows = check(await db().from('products').select('id, price_cents, in_stock, active'));
  const map = new Map(
    rows.map((row) => [
      String(row.id),
      { price: row.price_cents, inStock: row.in_stock !== false, active: row.active !== false },
    ]),
  );
  cached = { at: Date.now(), map };
  return map;
}

/** Drops the cache after an admin edit, so the next read is fresh. */
export function clearCatalogCache() {
  cached = null;
}
