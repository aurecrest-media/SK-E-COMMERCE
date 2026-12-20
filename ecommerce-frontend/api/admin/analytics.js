import { HttpError, route, send } from '../_lib/http.js';
import { requireAdmin } from '../_lib/admin.js';
import { pacificDay } from '../_lib/siteEvents.js';
import { db } from '../_lib/supabase.js';

const RANGES = { 7: 7, 30: 30, 90: 90 };

/**
 * GET /api/admin/analytics?days=7|30|90  Admins only.
 * Visitors, where they came from, sales, buying steps and top products for
 * the last N days (Pacific time, today included). Preview deployments read
 * their own test visits; the live site reads live visits only.
 */
export default route(['GET'], async (req, res) => {
  await requireAdmin(req);
  const url = new URL(req.url, 'http://localhost');
  const days = RANGES[Number(url.searchParams.get('days') ?? 7)];
  if (!days) throw new HttpError(400, 'Pick 7, 30 or 90 days.');

  const to = pacificDay();
  const from = pacificDay(new Date(Date.now() - (days - 1) * 86400 * 1000));
  const env = process.env.VERCEL_ENV ?? 'development';

  const { data, error } = await db().rpc('admin_site_analytics', {
    p_env: env,
    p_from: from,
    p_to: to,
  });
  if (error) throw new Error(`Supabase: ${error.message}`);

  const first = await db()
    .from('site_events')
    .select('day')
    .eq('env', env)
    .order('day', { ascending: true })
    .limit(1);
  const firstDay = first.data?.[0]?.day ?? to;

  return send(res, 200, { from, to, days, env, firstDay, ...data });
});
