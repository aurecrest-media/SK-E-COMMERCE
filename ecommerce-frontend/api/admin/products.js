import { HttpError, readJson, route, send } from '../_lib/http.js';
import { requireAdmin } from '../_lib/admin.js';
import { clearCatalogCache } from '../_lib/catalog.js';
import { productById } from '../_lib/pricing.js';
import { check, db } from '../_lib/supabase.js';

/**
 * Admins only.
 * GET   /api/admin/products  every product with its live price and stock,
 *                            plus the 50 latest edits.
 * PATCH /api/admin/products  { id, priceCents?, inStock? } saves one product
 *                            and logs each change with who made it.
 */

const MIN_PRICE = 100; // $1.00
const MAX_PRICE = 100_000; // $1,000.00

async function listProducts() {
  const [rows, changes] = await Promise.all([
    db()
      .from('products')
      .select('id, slug, title, price_cents, compare_at_cents, in_stock, active, updated_at')
      .order('title')
      .then(check),
    db()
      .from('product_changes')
      .select('id, product_id, field, old_value, new_value, changed_by, changed_at')
      .order('changed_at', { ascending: false })
      .limit(50)
      .then(check),
  ]);
  const titles = new Map(rows.map((row) => [row.id, row.title]));
  return {
    products: rows
      // Only what the shop sells: products in the catalog file.
      .filter((row) => productById(row.id))
      .map((row) => ({
        id: row.id,
        slug: row.slug,
        title: row.title,
        priceCents: row.price_cents,
        compareAtCents: row.compare_at_cents,
        inStock: row.in_stock !== false,
        active: row.active !== false,
        updatedAt: row.updated_at,
      })),
    changes: changes.map((change) => ({
      ...change,
      title: titles.get(change.product_id) ?? change.product_id,
    })),
  };
}

export default route(['GET', 'PATCH'], async (req, res) => {
  const admin = await requireAdmin(req);
  if (req.method === 'GET') return send(res, 200, await listProducts());

  const body = await readJson(req).catch(() => {
    throw new HttpError(400, 'Invalid JSON');
  });
  const id = String(body.id ?? '');
  const current = check(
    await db().from('products').select('id, price_cents, in_stock').eq('id', id).maybeSingle(),
  );
  if (!current || !productById(id)) throw new HttpError(404, 'That product does not exist.');

  const update = {};
  if (body.priceCents !== undefined) {
    const price = Number(body.priceCents);
    if (!Number.isInteger(price) || price < MIN_PRICE || price > MAX_PRICE) {
      throw new HttpError(422, 'Enter a price between $1.00 and $1,000.00.');
    }
    if (price !== current.price_cents) update.price_cents = price;
  }
  if (body.inStock !== undefined) {
    const inStock = Boolean(body.inStock);
    if (inStock !== (current.in_stock !== false)) update.in_stock = inStock;
  }
  if (!Object.keys(update).length) return send(res, 200, await listProducts());

  check(
    await db()
      .from('products')
      .update({ ...update, updated_at: new Date().toISOString() })
      .eq('id', id),
  );
  check(
    await db()
      .from('product_changes')
      .insert(
        Object.entries(update).map(([field, value]) => ({
          product_id: id,
          field,
          old_value: String(
            field === 'price_cents' ? current.price_cents : current.in_stock !== false,
          ),
          new_value: String(value),
          changed_by: admin.email,
        })),
      ),
  );
  clearCatalogCache();
  return send(res, 200, await listProducts());
});
