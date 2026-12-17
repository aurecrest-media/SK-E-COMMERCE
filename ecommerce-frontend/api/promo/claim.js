import { HttpError, readJson, route, send } from '../_lib/http.js';
import { subscribeProfile } from '../_lib/klaviyoProfile.js';
import { limitByNetwork } from '../_lib/rateLimit.js';
import {
  findSpin,
  hasPlacedOrder,
  isExpired,
  isSpinFresh,
  issueCode,
  markSpinClaimed,
  promoFromRow,
} from '../_lib/spinCodes.js';

/**
 * POST /api/promo/claim
 * Body: { spinId, email }
 *
 * The welcome wheel, step two: the shopper enters an email to claim what
 * they spun. Issues a unique code tied to the email (one per email, first
 * order only, 72 hours), subscribes the email to the Klaviyo list and stores
 * the code on the profile for the welcome email. An email that already has
 * a code gets that same code back, whatever this spin landed on.
 *
 * Returns { promo, isNew } where promo is the cart's promo definition.
 */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** j***@gmail.com: enough to recognize your own email, not enough to read someone else's. */
const maskEmail = (email) => email.replace(/^(.)[^@]*/, '$1***');

export default route(['POST'], async (req, res) => {
  const body = await readJson(req).catch(() => {
    throw new HttpError(400, 'Invalid JSON');
  });
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 200) : '';
  if (!EMAIL.test(email)) throw new HttpError(422, 'Enter a valid email address.');

  const spin = await findSpin(body.spinId);
  if (!spin || !isSpinFresh(spin)) {
    throw new HttpError(410, 'This spin has expired. Close this window and spin again.');
  }

  // One email per spin: once a spin is claimed, only that email gets its code.
  if (spin.claimed_email && spin.claimed_email !== email) {
    throw new HttpError(
      409,
      `This spin was already claimed with ${maskEmail(spin.claimed_email)}. Use that email at checkout.`,
    );
  }
  if (!spin.claimed_email) await limitByNetwork(req, 'spin-claim', { max: 5, minutes: 60 });

  if (await hasPlacedOrder(email)) {
    throw new HttpError(
      409,
      'The welcome wheel is for first orders, and this email has ordered before.',
    );
  }

  const { row, isNew } = await issueCode(email, spin.prize);
  if (row.redeemed_at) throw new HttpError(409, 'This email has already used its welcome code.');
  if (!isNew && isExpired(row)) {
    throw new HttpError(409, 'This email already has a welcome code, and it has expired.');
  }
  await markSpinClaimed(spin, email);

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
