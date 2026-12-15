import { readStorage, writeStorage } from '@/lib/storage';

/**
 * Remembers the utm_* tags of the link a shopper arrived by (a creator's
 * video, an ad), so the order they place later records where it came from.
 * Last tagged visit wins; tags are kept for 30 days.
 */

const KEY = 'skenvision.attribution.v1';
const FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
const KEEP_MS = 30 * 24 * 3600 * 1000;

/** @param {string} search location.search @param {string} pathname */
export function captureAttribution(search, pathname) {
  const params = new URLSearchParams(search);
  const tags = {};
  for (const field of FIELDS) {
    const value = params.get(field);
    if (value) tags[field] = value.trim().slice(0, 100);
  }
  if (!Object.keys(tags).length) return;
  writeStorage(KEY, { ...tags, landing: pathname.slice(0, 100), at: Date.now() });
}

/** @returns {object|null} the remembered tags, or null when none or expired */
export function readAttribution() {
  const saved = readStorage(KEY, null);
  if (!saved?.at || Date.now() - saved.at > KEEP_MS) return null;
  const { at, ...tags } = saved;
  return { ...tags, capturedAt: new Date(at).toISOString() };
}
