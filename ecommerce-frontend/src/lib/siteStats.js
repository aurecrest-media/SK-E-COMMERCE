/**
 * The store's own visitor statistics, shown in the Analytics tab in /admin.
 *
 * Sends a tiny note to /api/v for each page view and buying step
 * (product viewed, added to bag, checkout opened). No cookies, nothing stored
 * on the shopper's device, and no email, name or IP address is saved: the
 * server counts a visitor once per day with a one-way hash.
 *
 * Admins' own browsing is left out: opening /admin marks that browser, and
 * the /admin pages themselves are never counted.
 */

const ADMIN_FLAG = 'skenvision.statsOff';
let sentFirstPageView = false;

const isOff = () => {
  if (typeof window === 'undefined') return true;
  if (window.location.pathname.toLowerCase().startsWith('/admin')) return true;
  if (navigator.webdriver) return true;
  try {
    return window.localStorage.getItem(ADMIN_FLAG) === '1';
  } catch {
    return false;
  }
};

const ENDPOINT = '/api/v';

function send(payload) {
  if (isOff()) return;
  const body = JSON.stringify({ ...payload, path: window.location.pathname });
  // A plain fetch that survives leaving the page. sendBeacon only as a
  // fallback: some blocklists drop every beacon request.
  try {
    fetch(ENDPOINT, { method: 'POST', body, keepalive: true, credentials: 'omit' }).catch(() => {
      navigator.sendBeacon?.(ENDPOINT, new Blob([body], { type: 'text/plain' }));
    });
  } catch {
    navigator.sendBeacon?.(ENDPOINT, new Blob([body], { type: 'text/plain' }));
  }
}

/** One page view. The referring site and utm_* tags go with the first only. */
export function statsPageView(search = '') {
  const payload = { kind: 'pageview' };
  if (!sentFirstPageView) {
    sentFirstPageView = true;
    const params = new URLSearchParams(search);
    payload.referrer = document.referrer || '';
    payload.utm = {
      source: params.get('utm_source') ?? '',
      medium: params.get('utm_medium') ?? '',
      campaign: params.get('utm_campaign') ?? '',
    };
  }
  send(payload);
}

/** @param {string|number} productId */
export const statsProductView = (productId) =>
  send({ kind: 'product_view', productId: String(productId) });

/** @param {string|number} productId */
export const statsAddToCart = (productId) =>
  send({ kind: 'add_to_cart', productId: String(productId) });

export const statsCheckoutStart = () => send({ kind: 'checkout_start' });

/** Called from /admin: stop counting this browser's visits to the store. */
export function markAdminBrowser() {
  try {
    window.localStorage.setItem(ADMIN_FLAG, '1');
  } catch {
    /* storage unavailable: admin visits may be counted */
  }
}
