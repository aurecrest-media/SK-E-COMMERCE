import { HttpError, readJson, route, send } from './_lib/http.js';
import { productById } from './_lib/pricing.js';
import { limitByNetwork } from './_lib/rateLimit.js';
import {
  findOrderFor,
  hasLink,
  isEmail,
  line,
  paragraphs,
  REVIEW_LIMITS,
  toPublicReview,
  toRating,
} from './_lib/reviews.js';
import { ipHash } from './_lib/spinCodes.js';
import { check, db } from './_lib/supabase.js';

/**
 * GET  /api/reviews  approved reviews by product id, public, no emails.
 *      Cached for a minute, so an approval shows on the shop within about that.
 * POST /api/reviews  a shopper's review. It is saved as "pending" and shows
 *      on the site only after someone approves it in /admin > Reviews.
 *
 * Body: { productId, rating, name, email, text, language?, elapsedMs,
 *         website? (honeypot, must be empty) }
 *
 * Every accepted request gets the same answer, so nobody can use the form to
 * find out who bought or reviewed what.
 */

const LANGUAGES = ['en', 'es', 'fr', 'it', 'vi'];
/** Nobody picks stars and types a name, email and review faster than this. */
const MIN_FILL_MS = 3000;
const DUPLICATE_KEY = '23505';

async function listPublished(res) {
  const rows = check(
    await db()
      .from('reviews')
      .select('id, product_id, name, rating, body, review_date, verified, source')
      .eq('status', 'published')
      .order('review_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(1000),
  );
  const reviews = {};
  for (const row of rows) (reviews[row.product_id] ??= []).push(toPublicReview(row));
  res.setHeader('CDN-Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
  return send(res, 200, { reviews });
}

export default route(['GET', 'POST'], async (req, res) => {
  if (req.method === 'GET') return listPublished(res);

  const body = await readJson(req).catch(() => {
    throw new HttpError(400, 'Invalid request.');
  });

  // Bots fill the hidden field, or send the form the moment it opens.
  if (line(body.website, 200) || !(Number(body.elapsedMs) >= MIN_FILL_MS)) {
    return send(res, 200, { ok: true });
  }

  const product = productById(String(body.productId ?? ''));
  const rating = toRating(body.rating);
  const name = line(body.name, REVIEW_LIMITS.name);
  const email = line(body.email, REVIEW_LIMITS.email).toLowerCase();
  const text = paragraphs(body.text, REVIEW_LIMITS.text);
  if (!product) throw new HttpError(404, 'That product does not exist.');
  if (!rating) throw new HttpError(422, 'Choose 1 to 5 stars.');
  if (!name) throw new HttpError(422, 'Please add your name.');
  if (!isEmail(email)) throw new HttpError(422, 'Enter a valid email address.');
  if (text.length < REVIEW_LIMITS.textMin) throw new HttpError(422, 'Please write your review.');
  if (hasLink(text) || hasLink(name)) throw new HttpError(422, 'Please leave out web links.');

  await limitByNetwork(req, 'review', { max: 10, minutes: 60 });

  const orderRef = await findOrderFor(email, product.id);
  const { error } = await db()
    .from('reviews')
    .insert({
      product_id: String(product.id),
      rating,
      name,
      email,
      body: text,
      language: LANGUAGES.includes(body.language) ? body.language : 'en',
      ip_hash: ipHash(req),
      verified: Boolean(orderRef),
      order_ref: orderRef,
    });
  // A second review of the same product from the same email is not kept.
  if (error && error.code !== DUPLICATE_KEY) throw new Error(`Supabase: ${error.message}`);

  return send(res, 200, { ok: true });
});
