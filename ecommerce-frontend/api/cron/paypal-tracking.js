import { HttpError, route, send, siteUrl } from '../_lib/http.js';
import { markShipped, trackingFromPayPal } from '../_lib/fulfillment.js';
import { markRefunded } from '../_lib/orders.js';
import { getPayPalCapture } from '../_lib/paypal.js';
import { check, db } from '../_lib/supabase.js';

/**
 * GET /api/cron/paypal-tracking  (Vercel Cron, every 15 minutes)
 *
 * When Scott buys a label from an order in PayPal, PayPal adds the tracking
 * to that payment. PayPal sends no webhook for it, so this checks every paid,
 * unshipped order from the last 30 days. When tracking is there, the order is
 * marked shipped and the shipped email goes out, exactly as Mark shipped does
 * (and only once: markShipped only matches an order that is still paid).
 *
 * Locked: with CRON_SECRET set in Vercel, only Vercel Cron (which sends it as
 * a bearer token) can run it. Without it, only requests carrying Vercel's cron
 * user agent are served; the job is safe to repeat either way.
 *
 * It also asks PayPal for each payment's status first. A payment refunded in
 * full (or reversed) in PayPal marks the order refunded, as the webhook
 * would, so a refund whose webhook never arrives still reaches the admin
 * within 15 minutes. A partial refund leaves the order as it is.
 */

const LOOKBACK_DAYS = 30;
const BATCH = 40;

function allowed(req) {
  const secret = process.env.CRON_SECRET;
  if (secret) return req.headers.authorization === `Bearer ${secret}`;
  return /vercel-cron/i.test(String(req.headers['user-agent'] ?? ''));
}

export default route(['GET'], async (req, res) => {
  if (!allowed(req)) throw new HttpError(401, 'Not allowed');

  const since = new Date(Date.now() - LOOKBACK_DAYS * 86400 * 1000).toISOString();
  const orders = check(
    await db()
      .from('orders')
      .select('*')
      .eq('status', 'paid')
      .not('paypal_capture_id', 'is', null)
      .gte('paid_at', since)
      .order('paid_at', { ascending: true })
      .limit(BATCH),
  );

  const shipped = [];
  const refunded = [];
  const failed = [];
  for (const order of orders) {
    try {
      const items = () => db().from('order_items').select('*').eq('order_id', order.id);
      const capture = await getPayPalCapture(order.paypal_capture_id);
      if (capture.status === 'REFUNDED' || capture.status === 'REVERSED') {
        const changed = await markRefunded(order, check(await items()), siteUrl(req));
        if (changed) refunded.push(order.number);
        continue;
      }
      const tracking = await trackingFromPayPal(order.paypal_capture_id);
      if (!tracking) continue;
      const updated = await markShipped(order, check(await items()), {
        ...tracking,
        site: siteUrl(req),
      });
      if (updated) shipped.push(order.number);
    } catch (error) {
      failed.push(order.number);
      console.error('PayPal check failed', order.number, error.issue ?? error.message);
      // PayPal refusing the tracking scope affects every order: stop early.
      if (error.status === 401 || error.status === 403) break;
    }
  }

  // One line per run, so the Vercel logs show the check is alive.
  console.log(
    `PayPal tracking check: ${orders.length} checked, ${shipped.length} shipped` +
      (shipped.length ? ` (${shipped.join(', ')})` : '') +
      (refunded.length ? `, ${refunded.length} refunded (${refunded.join(', ')})` : '') +
      (failed.length ? `, ${failed.length} failed` : ''),
  );
  return send(res, 200, { checked: orders.length, shipped, refunded, failed });
});
