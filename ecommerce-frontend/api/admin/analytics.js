import { HttpError, route, send } from '../_lib/http.js';
import { requireAdmin } from '../_lib/admin.js';
import { ensureLegacyOrders } from '../_lib/legacyOrders.js';
import { db } from '../_lib/supabase.js';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 400;

/** Reads a from/to pair (Pacific dates); throws 400 when it is not sensible. */
function range(params, fromKey, toKey, { optional = false } = {}) {
  const from = params.get(fromKey);
  const to = params.get(toKey);
  if (!from && !to && optional) return null;
  if (!DAY.test(from ?? '') || !DAY.test(to ?? '')) throw new HttpError(400, 'Pick a date range.');
  const days = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000;
  if (!Number.isFinite(days) || days < 0)
    throw new HttpError(400, 'The start date is after the end date.');
  if (days > MAX_DAYS) throw new HttpError(400, 'Pick a range of about a year or less.');
  return { from, to };
}

async function rpc(name, args) {
  const { data, error } = await db().rpc(name, args);
  if (error) throw new Error(`Supabase: ${error.message}`);
  return data;
}

/**
 * GET /api/admin/analytics  Admins only. WooCommerce-style reports.
 *   ?report=overview&from=&to=[&compareFrom=&compareTo=]
 *      revenue by day, products, coupons, new vs returning customers,
 *      visitors, sources and buying steps; the compare range for the
 *      "vs previous" numbers. Sales before Dec 14, 2026 come from the old
 *      WooCommerce store (copied from Klaviyo on first use).
 *   ?report=orders&from=&to=     orders paid in the range
 *   ?report=customers&from=&to=[&all=1]  customers, old store included
 * Dates are Pacific. Preview deployments count their own test visits; orders
 * are always the real ones.
 */
export default route(['GET'], async (req, res) => {
  await requireAdmin(req);
  const params = new URL(req.url, 'http://localhost').searchParams;
  const report = params.get('report') ?? 'overview';
  const env = process.env.VERCEL_ENV ?? 'development';
  const current = range(params, 'from', 'to');

  if (report === 'overview') {
    await ensureLegacyOrders();
    const compare = range(params, 'compareFrom', 'compareTo', { optional: true });
    const [now, before, first] = await Promise.all([
      rpc('admin_sales_report', { p_env: env, p_from: current.from, p_to: current.to }),
      compare
        ? rpc('admin_sales_report', { p_env: env, p_from: compare.from, p_to: compare.to })
        : null,
      db().from('site_events').select('day').eq('env', env).order('day').limit(1),
    ]);
    return send(res, 200, {
      env,
      range: current,
      compare,
      visitsCountedFrom: first.data?.[0]?.day ?? null,
      current: now,
      previous: before,
    });
  }

  if (report === 'orders') {
    const orders = await rpc('admin_orders_report', { p_from: current.from, p_to: current.to });
    return send(res, 200, { range: current, orders });
  }

  if (report === 'customers') {
    await ensureLegacyOrders();
    const data = await rpc('admin_customers_report', {
      p_from: current.from,
      p_to: current.to,
      p_all: params.get('all') === '1',
    });
    return send(res, 200, { range: current, ...data });
  }

  throw new HttpError(400, 'Unknown report.');
});
