import { HttpError, readJson, route, send } from '../_lib/http.js';
import { requireAdmin } from '../_lib/admin.js';
import { productById } from '../_lib/pricing.js';
import {
  line,
  paragraphs,
  REMOVE_REASONS,
  REVIEW_LIMITS,
  toAdminReview,
  toPastDay,
  toRating,
} from '../_lib/reviews.js';
import { check, db } from '../_lib/supabase.js';

/**
 * Admins only.
 * GET   /api/admin/reviews  every review, newest first.
 * PATCH /api/admin/reviews  { id, status: 'published' }
 *                           { id, status: 'removed', reason }
 *       Reviews are never edited, and removing one needs a reason from
 *       REMOVE_REASONS. A low rating is not one of them.
 * POST  /api/admin/reviews  { productId, rating, name, text, date, isGenuine }
 *       a real review collected in person. Shown as "Collected in store".
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function listReviews() {
  const rows = check(
    await db().from('reviews').select('*').order('created_at', { ascending: false }).limit(1000),
  );
  return { reviews: rows.map(toAdminReview) };
}

async function moderate(body, admin) {
  if (!UUID.test(String(body.id ?? ''))) throw new HttpError(404, 'That review does not exist.');
  if (!['published', 'removed'].includes(body.status)) throw new HttpError(400, 'Invalid request.');
  const isRemoval = body.status === 'removed';
  if (isRemoval && !REMOVE_REASONS.includes(body.reason)) {
    throw new HttpError(422, 'Choose why this review is being taken down.');
  }
  const { data, error } = await db()
    .from('reviews')
    .update({
      status: body.status,
      removed_reason: isRemoval ? body.reason : null,
      moderated_by: admin.email,
      moderated_at: new Date().toISOString(),
    })
    .eq('id', body.id)
    .select('id')
    .maybeSingle();
  if (error?.code === '23505') {
    throw new HttpError(409, 'This person already has another review of this product.');
  }
  if (!check({ data, error })) throw new HttpError(404, 'That review does not exist.');
}

async function addStoreReview(body, admin) {
  const product = productById(String(body.productId ?? ''));
  const rating = toRating(body.rating);
  const name = line(body.name, REVIEW_LIMITS.name);
  const text = paragraphs(body.text, REVIEW_LIMITS.text);
  const date = toPastDay(body.date);
  if (!product) throw new HttpError(422, 'Choose a product.');
  if (!rating) throw new HttpError(422, 'Choose 1 to 5 stars.');
  if (!name) throw new HttpError(422, 'Add the customer’s name or initials.');
  if (text.length < REVIEW_LIMITS.textMin) throw new HttpError(422, 'Add what the customer wrote.');
  if (!date) throw new HttpError(422, 'Add the day they gave it, not a future date.');
  if (body.isGenuine !== true) {
    throw new HttpError(422, 'Confirm this is a real customer’s own review.');
  }
  check(
    await db()
      .from('reviews')
      .insert({
        product_id: String(product.id),
        rating,
        name,
        body: text,
        review_date: date,
        source: 'store',
        status: 'published',
        moderated_by: admin.email,
        moderated_at: new Date().toISOString(),
      }),
  );
}

export default route(['GET', 'PATCH', 'POST'], async (req, res) => {
  const admin = await requireAdmin(req);
  if (req.method !== 'GET') {
    const body = await readJson(req).catch(() => {
      throw new HttpError(400, 'Invalid request.');
    });
    await (req.method === 'PATCH' ? moderate(body, admin) : addStoreReview(body, admin));
  }
  return send(res, 200, await listReviews());
});
