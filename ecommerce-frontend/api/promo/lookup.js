import { HttpError, route, send } from '../_lib/http.js';
import { findByCode, isExpired, promoFromRow } from '../_lib/spinCodes.js';

/**
 * GET /api/promo/lookup?code=SKW-XXXXXXXX
 *
 * Lets the bag accept a welcome code typed in by hand (say, from the welcome
 * email on another device). Returns the offer only, never the email; the
 * email match and first-order check happen at checkout.
 */
export default route(['GET'], async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const code = (url.searchParams.get('code') ?? '').trim().toUpperCase().slice(0, 40);
  if (!/^SKW-[A-Z0-9]{8}$/.test(code)) throw new HttpError(404, 'That code is not recognized.');

  const row = await findByCode(code);
  if (!row) throw new HttpError(404, 'That code is not recognized.');
  if (row.redeemed_at) throw new HttpError(410, 'This welcome code has already been used.');
  if (isExpired(row)) throw new HttpError(410, 'This welcome code has expired.');
  return send(res, 200, { promo: promoFromRow(row) });
});
