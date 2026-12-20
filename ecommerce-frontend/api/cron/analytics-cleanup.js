import { HttpError, route, send } from '../_lib/http.js';
import { db } from '../_lib/supabase.js';

/**
 * GET /api/cron/analytics-cleanup  (Vercel Cron, daily)
 * Deletes visitor statistics older than 14 months, as the privacy policy says.
 * Same lock as the PayPal tracking job.
 */
const KEEP_DAYS = 425;

function allowed(req) {
  const secret = process.env.CRON_SECRET;
  if (secret) return req.headers.authorization === `Bearer ${secret}`;
  return /vercel-cron/i.test(String(req.headers['user-agent'] ?? ''));
}

export default route(['GET'], async (req, res) => {
  if (!allowed(req)) throw new HttpError(401, 'Not allowed');
  const before = new Date(Date.now() - KEEP_DAYS * 86400 * 1000).toISOString();
  const { error, count } = await db()
    .from('site_events')
    .delete({ count: 'exact' })
    .lt('created_at', before);
  if (error) throw new Error(`Supabase: ${error.message}`);
  return send(res, 200, { deleted: count ?? 0 });
});
