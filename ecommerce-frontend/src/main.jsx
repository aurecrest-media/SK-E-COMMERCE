import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { App } from '@/app/App';
import { loadKlaviyo } from '@/lib/klaviyo';
import { loadAdTags } from '@/lib/adTags';
import { loadVisitAnalytics } from '@/lib/visitAnalytics';
import { beginHydration } from '@/lib/ssr';
import '@/styles/index.css';

/**
 * After a new deploy, a tab opened on the old one still asks for the old
 * hashed page chunks, which no longer exist. Reload once to pick up the new
 * build instead of showing an error; the session flag stops a reload loop if
 * the chunk is genuinely broken.
 */
const RELOAD_FLAG = 'skenvision.chunkReload';
let isReloading = false;
window.addEventListener('vite:preloadError', (event) => {
  // One page often needs several missing files: once a reload is on its way,
  // quiet the rest too, or the later ones flash the error page before it lands.
  if (isReloading) {
    event.preventDefault();
    return;
  }
  try {
    if (sessionStorage.getItem(RELOAD_FLAG)) return;
    sessionStorage.setItem(RELOAD_FLAG, '1');
  } catch {
    return;
  }
  isReloading = true;
  event.preventDefault();
  window.location.reload();
});
window.addEventListener('load', () => {
  window.setTimeout(() => {
    try {
      sessionStorage.removeItem(RELOAD_FLAG);
    } catch {
      /* storage unavailable: nothing to clear */
    }
  }, 10000);
});

// The private admin area is not shopping, so no tracking loads there.
if (!window.location.pathname.toLowerCase().startsWith('/admin')) {
  // Klaviyo onsite tracking; does nothing unless VITE_KLAVIYO_PUBLIC_KEY is set.
  loadKlaviyo();
  // Meta, TikTok and Google tags; each loads only when its ID is set, and none
  // for shoppers who opted out or whose browser sends Global Privacy Control.
  loadAdTags();
  // Visitor counts and traffic sources (Vercel Web Analytics, no cookies).
  loadVisitAnalytics();
}

const container = document.getElementById('root');
const app = (
  <StrictMode>
    <App />
  </StrictMode>
);

// Public pages arrive fully rendered (scripts/prerender.mjs): take over that
// HTML instead of redrawing it. Everything else (cart, checkout, local dev)
// starts from the empty shell.
if (container.hasChildNodes() && window.__SSR_DATA__) {
  beginHydration();
  hydrateRoot(container, app);
} else {
  createRoot(container).render(app);
}
