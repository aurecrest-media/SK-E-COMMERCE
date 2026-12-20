import { readText, route } from './_lib/http.js';
import { toEventRow } from './_lib/siteEvents.js';
import { db } from './_lib/supabase.js';

/**
 * POST /api/track  The store's own visitor statistics (Analytics tab in
 * /admin). The browser sends a small note for each page view and buying step;
 * this saves one row in site_events with no IP, email or account attached.
 *
 * Always answers 204, even when the note is dropped (bots, bad input, a
 * database hiccup), so it can never slow down or break shopping.
 */
const MAX_BODY = 2000;

export default route(['POST'], async (req, res) => {
  res.statusCode = 204;
  res.setHeader('Cache-Control', 'no-store');
  try {
    const text = await readText(req);
    if (text.length <= MAX_BODY) {
      const row = toEventRow(req, JSON.parse(text || '{}'));
      if (row) {
        const { error } = await db().from('site_events').insert(row);
        if (error) console.error('Track insert failed', error.message);
      }
    }
  } catch (error) {
    console.error('Track failed', error?.message ?? error);
  }
  res.end();
});
