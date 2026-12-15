import { HttpError, readJson, route, send } from '../_lib/http.js';
import { spinOnce } from '../_lib/spinCodes.js';

/**
 * POST /api/promo/spin
 * Body: { spinId? }
 *
 * The welcome wheel, step one: spin before giving an email (John, Dec 15).
 * The server draws the prize and keeps it. Sending back the spinId this
 * browser was given, or spinning again from the same network within 72
 * hours, returns the same prize, so a refresh cannot reroll it.
 *
 * Returns { spinId, prize }. No code exists yet: /api/promo/claim makes one
 * once an email is entered.
 */
export default route(['POST'], async (req, res) => {
  const body = await readJson(req).catch(() => {
    throw new HttpError(400, 'Invalid JSON');
  });
  const spin = await spinOnce(req, body.spinId);
  return send(res, 200, { spinId: spin.id, prize: spin.prize });
});
