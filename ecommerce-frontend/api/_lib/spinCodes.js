import { createHash, randomBytes, randomInt } from 'node:crypto';
import { PROMO_CODES, SPIN_PRIZES, SPIN_WHEEL, spinPromo } from '../../src/lib/constants.js';
import { HttpError } from './http.js';
import { check, db } from './supabase.js';

/**
 * First-order welcome codes from the spin wheel, kept in the spin_codes
 * table (service role only). One code per email, single use, first order
 * only, and it expires SPIN_WHEEL.CODE_TTL_HOURS after the spin.
 */

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I/O/0/1

/** e.g. "SKW-7Q4M2XHB" */
function newCode() {
  let suffix = '';
  for (const byte of randomBytes(8)) suffix += ALPHABET[byte % ALPHABET.length];
  return `SKW-${suffix}`;
}

/** Weighted draw over SPIN_PRIZES, decided here and never in the browser. */
export function drawPrize() {
  const entries = Object.entries(SPIN_PRIZES);
  const total = entries.reduce((sum, [, prize]) => sum + prize.weight, 0);
  let roll = randomInt(total);
  for (const [key, prize] of entries) {
    if (roll < prize.weight) return key;
    roll -= prize.weight;
  }
  return entries[0][0];
}

/** A code that is not one of the fixed PROMO_CODES: possibly a spin code. */
export const isSpinCode = (code) =>
  Boolean(code) && !PROMO_CODES[String(code).trim().toUpperCase()];

export async function findByCode(code) {
  return check(
    await db()
      .from('spin_codes')
      .select('*')
      .eq('code', String(code).trim().toUpperCase())
      .maybeSingle(),
  );
}

export async function findByEmail(email) {
  return check(await db().from('spin_codes').select('*').eq('email', email).limit(1).maybeSingle());
}

/** Whether this email already has an order that went through. */
export async function hasPlacedOrder(email) {
  const rows = check(
    await db()
      .from('orders')
      .select('id')
      .eq('email', email)
      .not('status', 'in', '(pending,cancelled)')
      .limit(1),
  );
  return rows.length > 0;
}

/**
 * True when this email already has a paid order that used `code`. For codes
 * limited to one use per email, such as QUIZ15. Emails are stored lowercase.
 */
export async function hasUsedCode(code, email) {
  const rows = check(
    await db()
      .from('orders')
      .select('id')
      .eq('email', String(email).toLowerCase())
      .eq('promo_code', code)
      .not('status', 'in', '(pending,cancelled)')
      .limit(1),
  );
  return rows.length > 0;
}

/**
 * Issues the email's one code, or returns the one it already has.
 * @param {string} email
 * @param {string} [wonPrize] the prize of the spin being claimed
 */
export async function issueCode(email, wonPrize) {
  const existing = await findByEmail(email);
  if (existing) return { row: existing, isNew: false };

  const expiresAt = new Date(Date.now() + SPIN_WHEEL.CODE_TTL_HOURS * 3600 * 1000);
  const prize = SPIN_PRIZES[wonPrize] ? wonPrize : drawPrize();
  const def = SPIN_PRIZES[prize];
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const { data, error } = await db()
      .from('spin_codes')
      .insert({
        code: newCode(),
        email,
        prize,
        percent_off: def.percentOff ?? 0,
        free_shipping: Boolean(def.freeShipping),
        min_subtotal_cents: def.minSubtotal ?? 0,
        expires_at: expiresAt.toISOString(),
      })
      .select('*')
      .single();
    if (!error) return { row: data, isNew: true };
    if (error.code !== '23505') throw new Error(`Supabase: ${error.message}`);
    // Same email spun twice at once: hand back the code that won the race.
    const raced = await findByEmail(email);
    if (raced) return { row: raced, isNew: false };
  }
  throw new Error('Could not issue a spin code');
}

/* ------------------------- spin first, email after ------------------------- */
const SPIN_TTL_MS = SPIN_WHEEL.CODE_TTL_HOURS * 3600 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The visitor's network, hashed: never stored as a raw IP address. */
export function ipHash(req) {
  const forwarded = String(req.headers?.['x-forwarded-for'] ?? '')
    .split(',')[0]
    .trim();
  const ip = forwarded || req.socket?.remoteAddress || 'unknown';
  const salt = process.env.SUPABASE_SERVICE_ROLE_KEY ?? 'sk-envision';
  return createHash('sha256').update(`${salt}:${ip}`).digest('hex');
}

const isFresh = (row) => Date.now() - new Date(row.created_at).getTime() < SPIN_TTL_MS;

export async function findSpin(id) {
  if (!UUID.test(String(id ?? ''))) return null;
  return check(await db().from('spin_attempts').select('*').eq('id', id).maybeSingle());
}

/**
 * One spin per browser and per network for 72 hours. The browser sends back
 * the spin it was given; failing that, the network's latest spin is reused.
 * Only when neither exists is a new prize drawn. So a refresh, a second tab
 * or clearing storage on the same connection lands on the same prize.
 */
export async function spinOnce(req, knownId) {
  const known = await findSpin(knownId);
  if (known && isFresh(known)) return known;

  const hash = ipHash(req);
  const since = new Date(Date.now() - SPIN_TTL_MS).toISOString();
  const recent = check(
    await db()
      .from('spin_attempts')
      .select('*')
      .eq('ip_hash', hash)
      .gte('created_at', since)
      .order('created_at', { ascending: false })
      .limit(1),
  );
  if (recent[0]) return recent[0];

  return check(
    await db()
      .from('spin_attempts')
      .insert({ ip_hash: hash, prize: drawPrize() })
      .select('*')
      .single(),
  );
}

/** Records which email claimed a spin. */
export async function markSpinClaimed(spin, email) {
  if (spin.claimed_email) return;
  check(
    await db()
      .from('spin_attempts')
      .update({ claimed_email: email, claimed_at: new Date().toISOString() })
      .eq('id', spin.id),
  );
}

export { isFresh as isSpinFresh };

/** The promo definition for a row, as the cart and pricing use it. */
export const promoFromRow = (row) =>
  spinPromo({ code: row.code, prize: row.prize, expiresAt: row.expires_at });

export const isExpired = (row) => new Date(row.expires_at).getTime() <= Date.now();

/**
 * Checks a spin code for an order by this email, and returns its promo
 * definition. Throws a 422 the checkout shows as is.
 */
export async function promoForCheckout(code, email) {
  const row = await findByCode(code);
  if (!row) throw new HttpError(422, 'That code is not recognized.');
  if (row.email.toLowerCase() !== String(email).toLowerCase()) {
    throw new HttpError(
      422,
      'This welcome code belongs to a different email. Use the email you spun the wheel with.',
    );
  }
  if (row.redeemed_at) throw new HttpError(422, 'This welcome code has already been used.');
  if (isExpired(row)) throw new HttpError(422, 'This welcome code has expired.');
  if (await hasPlacedOrder(email)) {
    throw new HttpError(422, 'Welcome codes are for first orders only.');
  }
  return promoFromRow(row);
}

/** Marks a spin code used by a paid order. Safe to call for any code. */
export async function markRedeemed(order) {
  if (!isSpinCode(order.promo_code)) return;
  const { error } = await db()
    .from('spin_codes')
    .update({ redeemed_at: new Date().toISOString(), redeemed_order_id: order.id })
    .eq('code', order.promo_code)
    .is('redeemed_at', null);
  if (error) console.error('Could not mark spin code used', order.number, error.message);
}
