import { route, send } from './_lib/http.js';
import { loadCatalogOverrides } from './_lib/catalog.js';

/**
 * GET /api/catalog  live price and stock for every product, public.
 * Returns { products: [{ id, price, inStock, active }] }. Cached at the edge
 * for a minute, so an edit in /admin shows on the shop within about a minute.
 */
export default route(['GET'], async (req, res) => {
  const overrides = await loadCatalogOverrides();
  res.setHeader('CDN-Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
  const products = [...overrides].map(([id, value]) => ({ id, ...value }));
  return send(res, 200, { products });
});
