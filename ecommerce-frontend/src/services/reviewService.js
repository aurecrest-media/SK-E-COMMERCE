import { apiFetch } from '@/lib/backend';
import { REVIEW_TEST_MODE } from '@/lib/reviewTestMode';

/**
 * Reviews written on the site (Supabase, through /api). The older ones, moved
 * over from the previous store, are in src/data/reviews.json.
 */

const testStore = () => import('./reviewTestStore');

let livePromise = null;

/**
 * Approved reviews by product id, newest first. Fetched once per visit; if it
 * fails the page simply shows the older reviews.
 * @returns {Promise<Record<string, object[]>>}
 */
export function loadLiveReviews() {
  if (typeof window === 'undefined') return Promise.resolve({});
  if (!livePromise) {
    livePromise = (
      REVIEW_TEST_MODE
        ? testStore().then((store) => store.published())
        : fetch('/api/reviews')
            .then((response) => (response.ok ? response.json() : null))
            .then((body) => body?.reviews ?? {})
    ).catch(() => ({}));
  }
  return livePromise;
}

/** After an admin change, so the shop pages in this tab load the new list. */
const forgetLiveReviews = () => {
  livePromise = null;
};

/**
 * @param {{productId: string, rating: number, name: string, email: string,
 *          text: string, language: string, elapsedMs: number, website: string}} review
 */
export async function submitReview(review) {
  if (REVIEW_TEST_MODE) return (await testStore()).submit(review);
  return apiFetch('/api/reviews', { method: 'POST', body: review });
}

/* ---------------------------------- admin --------------------------------- */

export async function listAdminReviews() {
  if (REVIEW_TEST_MODE) return (await testStore()).list();
  return (await apiFetch('/api/admin/reviews')).reviews;
}

/** @param {{id: string, status: 'published'|'removed', reason?: string}} change */
export async function moderateReview(change) {
  forgetLiveReviews();
  if (REVIEW_TEST_MODE) return (await testStore()).moderate(change);
  return (await apiFetch('/api/admin/reviews', { method: 'PATCH', body: change })).reviews;
}

/**
 * @param {{productId: string, rating: number, name: string, text: string,
 *          date: string, isGenuine: boolean}} review
 */
export async function addStoreReview(review) {
  forgetLiveReviews();
  if (REVIEW_TEST_MODE) return (await testStore()).addFromStore(review);
  return (await apiFetch('/api/admin/reviews', { method: 'POST', body: review })).reviews;
}
