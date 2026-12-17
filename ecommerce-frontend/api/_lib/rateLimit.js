import { HttpError } from './http.js';
import { ipHash } from './spinCodes.js';
import { db } from './supabase.js';

/**
 * Caps how often one network can do something (a newsletter signup, a spin
 * code claim), so a bot cannot pour fake emails into Klaviyo or farm codes.
 * Counts recent rows in signup_attempts by hashed IP; throws a 429 past the
 * cap, otherwise records this try. If the table cannot be reached the request
 * goes through: a database hiccup should not block real shoppers.
 *
 * @param {import('http').IncomingMessage} req
 * @param {string} kind e.g. 'subscribe' or 'spin-claim'
 * @param {{max: number, minutes: number}} limit
 */
export async function limitByNetwork(req, kind, { max, minutes }) {
  const hash = ipHash(req);
  const since = new Date(Date.now() - minutes * 60 * 1000).toISOString();
  const { count, error } = await db()
    .from('signup_attempts')
    .select('id', { count: 'exact', head: true })
    .eq('kind', kind)
    .eq('ip_hash', hash)
    .gte('created_at', since);
  if (error) {
    console.error('Rate limit check failed', kind, error.message);
    return;
  }
  if ((count ?? 0) >= max) {
    throw new HttpError(
      429,
      'Too many tries from this connection. Please wait a little and try again.',
    );
  }
  const { error: insertError } = await db().from('signup_attempts').insert({ kind, ip_hash: hash });
  if (insertError) console.error('Rate limit record failed', kind, insertError.message);
}
