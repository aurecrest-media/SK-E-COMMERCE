import { inject } from '@vercel/analytics';

/**
 * Vercel Web Analytics: page views, where visitors come from (referrer and
 * utm_* tags), country and device. No cookies and no personal data, so it
 * runs for every shopper, unlike the ad tags in adTags.js.
 *
 * Only shows numbers once Web Analytics is switched on for the project in
 * Vercel; until then the script request simply fails quietly.
 *
 * Before each page view is sent, everything in the address after "?" is
 * dropped except utm_* tags, so order view tokens, emails or codes in a link
 * never reach the analytics.
 */
const keepOnlyUtm = (rawUrl) => {
  try {
    const url = new URL(rawUrl);
    const kept = new URLSearchParams();
    url.searchParams.forEach((value, key) => {
      if (key.toLowerCase().startsWith('utm_')) kept.append(key, value);
    });
    url.search = kept.toString();
    url.hash = '';
    return url.toString();
  } catch {
    return rawUrl;
  }
};

export const loadVisitAnalytics = () => {
  inject({
    framework: 'react',
    beforeSend: (event) => {
      if (new URL(event.url, window.location.origin).pathname.toLowerCase().startsWith('/admin')) {
        return null;
      }
      return { ...event, url: keepOnlyUtm(event.url) };
    },
  });
};
