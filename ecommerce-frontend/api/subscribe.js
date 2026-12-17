import { subscribeProfile } from './_lib/klaviyoProfile.js';
import { limitByNetwork } from './_lib/rateLimit.js';

/**
 * POST /api/subscribe — adds one email to SK Envision's Klaviyo email list.
 *
 * Runs as a Vercel serverless function. Needs two environment variables in
 * the Vercel project (never in code):
 *   KLAVIYO_PRIVATE_API_KEY  private key with Lists, Profiles and
 *                            Subscriptions write scopes
 *   KLAVIYO_LIST_ID          the "Email List" id
 *
 * Body: { email: string, firstName?: string, source?: string }
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_FIELD = 200;

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

const clean = (value) => (typeof value === 'string' ? value.trim().slice(0, MAX_FIELD) : undefined);

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(res, 405, { error: 'Method not allowed' });
  }

  if (!process.env.KLAVIYO_PRIVATE_API_KEY || !process.env.KLAVIYO_LIST_ID) {
    return send(res, 503, { error: 'Email signups are not configured yet.' });
  }

  let body;
  try {
    body = await readJson(req);
  } catch {
    return send(res, 400, { error: 'Invalid JSON' });
  }

  const email = clean(body.email)?.toLowerCase();
  if (!email || !EMAIL_PATTERN.test(email)) {
    return send(res, 422, { error: 'Enter a valid email address.' });
  }
  const firstName = clean(body.firstName);
  const source = clean(body.source) || 'Website';

  // A few signups per connection an hour is plenty for a household.
  try {
    await limitByNetwork(req, 'subscribe', { max: 5, minutes: 60 });
  } catch (error) {
    return send(res, error.status ?? 429, { error: error.message });
  }

  try {
    const result = await subscribeProfile({ email, firstName, source });
    if (result === 'failed') return send(res, 502, { error: 'Could not sign you up right now.' });
    return send(res, 202, { ok: true });
  } catch (error) {
    console.error('Klaviyo request error', error);
    return send(res, 502, { error: 'Could not sign you up right now.' });
  }
}
