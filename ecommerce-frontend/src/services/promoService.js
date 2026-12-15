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
 * Spins the wheel, before any email. The server draws and keeps the prize:
 * sending back the same spinId, or spinning again from the same network,
 * returns the same prize.
 * @param {string} [spinId]
 * @returns {Promise<{ spinId: string, prize: string }>}
 */
export async function spinWheel(spinId) {
  const response = await fetch('/api/promo/spin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ spinId }),
  });
  if (!response.ok) {
    throw new Error(await readError(response, 'The wheel is not available right now.'));
  }
  return response.json();
}

/**
 * Claims a spin's prize with an email. Resolves to the promo for the bag.
 * @param {string} spinId
 * @param {string} email
 * @returns {Promise<object>} promo
 */
export async function claimOffer(spinId, email) {
  const response = await fetch('/api/promo/claim', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ spinId, email }),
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
