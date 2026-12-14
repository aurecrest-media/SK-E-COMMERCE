import { identify } from '@/lib/klaviyo';

/**
 * The first-order welcome wheel and welcome codes, through /api/promo/*.
 * The server draws the prize and issues the code; the browser only shows it.
 */

/** Reserved for tests (RFC 2606): never sent to Klaviyo. */
const isTestEmail = (email) => /@(.+\.)?example\.com$/i.test(String(email ?? ''));

async function readError(response, fallback) {
  const body = await response.json().catch(() => ({}));
  return body.error ?? fallback;
}

/**
 * Spins for this email. Resolves to the promo definition for the bag.
 * @param {string} email
 * @returns {Promise<object>} promo
 */
export async function spinForOffer(email) {
  const response = await fetch('/api/promo/spin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  if (!response.ok) {
    throw new Error(await readError(response, 'The wheel is not available right now.'));
  }
  if (!isTestEmail(email)) identify({ email });
  const { promo } = await response.json();
  return promo;
}

/**
 * Looks up a welcome code typed into the bag.
 * @param {string} code
 * @returns {Promise<object>} promo
 */
export async function lookupWelcomeCode(code) {
  const response = await fetch(`/api/promo/lookup?code=${encodeURIComponent(code)}`);
  if (!response.ok) throw new Error(await readError(response, 'That code is not recognized.'));
  const { promo } = await response.json();
  return promo;
}
