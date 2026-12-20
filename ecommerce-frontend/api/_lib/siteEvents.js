import { createHash } from 'node:crypto';

/**
 * Helpers for the store's own visitor statistics (/api/track and the
 * Analytics tab in /admin). Nothing here stores an IP address: a visitor is a
 * one-way hash of a daily salt, the IP and the browser, so the same person
 * counts once a day and cannot be followed from one day to the next.
 */

export const EVENT_KINDS = ['pageview', 'product_view', 'add_to_cart', 'checkout_start'];

const BOT_UA =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python|node-fetch|axios|go-http|java\/|vercel-screenshot/i;

/** True for search engines, link previews, uptime checks and scripts. */
export const isBot = (userAgent) => !userAgent || BOT_UA.test(userAgent);

/** Today's date in Pacific time, as YYYY-MM-DD. */
export function pacificDay(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/** One visitor per day: hash of salt + day + IP + browser. The IP is never kept. */
export function visitorHash(req, day) {
  const ip =
    String(req.headers?.['x-forwarded-for'] ?? '')
      .split(',')[0]
      .trim() ||
    req.socket?.remoteAddress ||
    'unknown';
  const ua = String(req.headers?.['user-agent'] ?? '');
  const salt = process.env.SUPABASE_SERVICE_ROLE_KEY ?? 'sk-envision';
  return createHash('sha256')
    .update(`${salt}:visits:${day}:${ip}:${ua}`)
    .digest('hex')
    .slice(0, 32);
}

/** phone, tablet or computer, from the browser's own description. */
export function deviceType(userAgent) {
  const ua = String(userAgent ?? '');
  if (/ipad|tablet|kindle|silk|playbook|(android(?!.*mobile))/i.test(ua)) return 'tablet';
  if (/mobi|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) return 'phone';
  return 'computer';
}

const clip = (value, max) => {
  const text = String(value ?? '').trim();
  return text ? text.slice(0, max) : null;
};

/** The page's path without anything after ?, with order numbers hidden. */
export function cleanPath(rawPath) {
  const path = clip(String(rawPath ?? '').split(/[?#]/)[0], 200);
  if (!path || !path.startsWith('/')) return null;
  if (/^\/orders\/.+/.test(path)) return '/orders/…';
  if (/^\/order-confirmation\/.+/.test(path)) return '/order-confirmation/…';
  return path;
}

/** Hostname of the page a visitor came from, or null when it is this site. */
export function referrerHost(referrer, ownHost) {
  try {
    const host = new URL(String(referrer)).hostname.toLowerCase().replace(/^www\./, '');
    const own = String(ownHost ?? '')
      .toLowerCase()
      .replace(/^www\./, '')
      .split(':')[0];
    if (!host || host === own || host === 'skenvisiontime.com' || host.endsWith('.vercel.app')) {
      return null;
    }
    return host.slice(0, 100);
  } catch {
    return null;
  }
}

const NAMED = [
  [/(^|\.)google\.|^googleads|^gclid/, 'Google'],
  [/(^|\.)bing\.com$|^bing$/, 'Bing'],
  [/(^|\.)yahoo\.|^yahoo$/, 'Yahoo'],
  [/(^|\.)duckduckgo\.com$|^duckduckgo$/, 'DuckDuckGo'],
  [/(^|\.)(facebook|fb)\.com$|^(facebook|fb|meta)$/, 'Facebook'],
  [/(^|\.)instagram\.com$|^(instagram|ig)$/, 'Instagram'],
  [/(^|\.)(youtube\.com|youtu\.be)$|^(youtube|yt)$/, 'YouTube'],
  [/(^|\.)tiktok\.com$|^tiktok$/, 'TikTok'],
  [/(^|\.)(pinterest\.[a-z.]+|pin\.it)$|^pinterest$/, 'Pinterest'],
  [/(^|\.)(t\.co|twitter\.com|x\.com)$|^(twitter|x)$/, 'X (Twitter)'],
  [/(^|\.)reddit\.com$|^reddit$/, 'Reddit'],
  [/^(email|newsletter|klaviyo)$|(^|\.)klaviyo/, 'Email'],
  [
    /(^|\.)(chatgpt\.com|openai\.com|perplexity\.ai|gemini\.google\.com|claude\.ai)$/,
    'AI assistants',
  ],
  [/vietbase/, 'Vietbase'],
  [/(^|\.)paypal\.com$/, null],
];

/**
 * Where a visit came from, in plain words: the link's utm_source when it has
 * one, else the site that sent the visitor, else null (shown as Direct).
 */
export function sourceName({ utmSource, referrer }) {
  const raw = String(utmSource || referrer || '')
    .trim()
    .toLowerCase();
  if (!raw) return null;
  for (const [pattern, name] of NAMED) {
    if (pattern.test(raw)) return name;
  }
  if (utmSource) return clip(utmSource, 40);
  return raw.slice(0, 60);
}

/** Builds the row /api/track saves, or null when the event should be dropped. */
export function toEventRow(req, body) {
  const userAgent = String(req.headers?.['user-agent'] ?? '');
  if (isBot(userAgent)) return null;
  const kind = String(body?.kind ?? '');
  if (!EVENT_KINDS.includes(kind)) return null;

  const day = pacificDay();
  const ownHost = req.headers?.['x-forwarded-host'] ?? req.headers?.host;
  const ref = kind === 'pageview' ? referrerHost(body.referrer, ownHost) : null;
  const utm = body.utm && typeof body.utm === 'object' ? body.utm : {};
  const utmSource = kind === 'pageview' ? clip(utm.source, 100) : null;
  const country = clip(req.headers?.['x-vercel-ip-country'], 2);

  return {
    day,
    env: process.env.VERCEL_ENV ?? 'development',
    visitor_hash: visitorHash(req, day),
    kind,
    path: cleanPath(body.path),
    source: kind === 'pageview' ? sourceName({ utmSource, referrer: ref }) : null,
    referrer_host: ref,
    utm_source: utmSource,
    utm_medium: kind === 'pageview' ? clip(utm.medium, 100) : null,
    utm_campaign: kind === 'pageview' ? clip(utm.campaign, 100) : null,
    product_id: kind === 'pageview' ? null : clip(body.productId, 60),
    device: deviceType(userAgent),
    country,
  };
}
