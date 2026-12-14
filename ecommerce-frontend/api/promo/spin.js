import { HttpError, readJson, route, send } from '../_lib/http.js';
import { subscribeProfile } from '../_lib/klaviyoProfile.js';
import { hasPlacedOrder, isExpired, issueCode, promoFromRow } from '../_lib/spinCodes.js';

/**
 * POST /api/promo/spin
 * Body: { email }
 *
 * The welcome wheel. Draws the prize on the server, issues a unique code tied
 * to the email (one per email, first order only, 72 hours), subscribes the
 * email to the Klaviyo list and stores the code on the profile for the
 * welcome email. Spinning again with the same email returns the same code.
 *
 * Returns { promo, isNew } where promo is the cart's promo definition.
 */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default route(['POST'], async (req, res) => {
  const body = await readJson(req).catch(() => {
    throw new HttpError(400, 'Invalid JSON');
  });
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 200) : '';
  if (!EMAIL.test(email)) throw new HttpError(422, 'Enter a valid email address.');

  if (await hasPlacedOrder(email)) {
    throw new HttpError(
      409,
      'The welcome wheel is for first orders, and this email has ordered before.',
    );
  }

  const { row, isNew } = await issueCode(email);
  if (row.redeemed_at) throw new HttpError(409, 'This email has already used its welcome code.');
  if (!isNew && isExpired(row)) {
    throw new HttpError(409, 'This email already spun the wheel, and that code has expired.');
  }

  const promo = promoFromRow(row);
  if (isNew) {
    // Never blocks the code: the shopper sees it whether or not Klaviyo answers.
    await subscribeProfile({
      email,
      source: 'Spin wheel',
      properties: {
        welcome_code: promo.code,
        welcome_offer: promo.label,
        welcome_code_expires: promo.expiresAt,
      },
    }).catch((error) => console.error('Klaviyo request error', error));
  }

  return send(res, isNew ? 201 : 200, { promo, isNew });
});
