/**
 * Every magic number, rate, key and path in the storefront.
 * Nothing in src/ should contain a literal route string or money rate.
 */

export const ROUTES = {
  HOME: '/',
  SHOP: '/shop',
  PRODUCT: '/shop/:slug',
  CART: '/cart',
  WISHLIST: '/wishlist',
  CHECKOUT: '/checkout',
  CHECKOUT_SHIPPING: '/checkout/shipping',
  CHECKOUT_PAYMENT: '/checkout/payment',
  CHECKOUT_REVIEW: '/checkout/review',
  ORDERS: '/orders',
  ORDER: '/orders/:orderId',
  ADMIN: '/admin',
  ADMIN_ORDERS: '/admin/orders',
  ADMIN_CUSTOMERS: '/admin/customers',
  ADMIN_MESSAGES: '/admin/messages',
  ADMIN_PRODUCTS: '/admin/products',
  ADMIN_ANALYTICS: '/admin/analytics',
  ADMIN_REVIEWS: '/admin/reviews',
  /** Test links only: the approval page without signing in (reviewTestMode.js). */
  ADMIN_REVIEWS_TEST: '/admin/test-reviews',
  SIGN_IN: '/sign-in',
  SIGN_UP: '/sign-up',
  ABOUT: '/about',
  CONTACT: '/contact',
  COLLECTION: '/collections/:slug',
  QUIZ: '/quiz/:quizId',
  GIFT_GUIDE: '/gift-guide',
  JOURNAL: '/journal',
  JOURNAL_POST: '/journal/:slug',
  STORES: '/stores',
  SHIPPING: '/shipping',
  RETURNS: '/returns',
  PRIVACY: '/privacy',
  TERMS: '/terms',
  ACCESSIBILITY: '/accessibility',
  NOT_FOUND: '*',
};

/**
 * The store finder (/stores) is built but hidden: the stockist list in
 * src/data/stores.json is kept, and the team tracks it in a spreadsheet for
 * now. Set to true to bring back the page, its menu links, the homepage band
 * and the line on product pages.
 */
export const SHOW_STORE_FINDER = false;

/**
 * The footer's text-message signup. Off until an SMS sender is set up in
 * Klaviyo (planned for about January), so the form never promises texts the
 * store cannot send. Set to true to bring back the phone box and the texts
 * wording in the consent line.
 */
export const SHOW_SMS_SIGNUP = false;

/** @param {string} slug @returns {string} */
export const productPath = (slug) => `/shop/${slug}`;
/** @param {string} orderId @returns {string} */
export const orderPath = (orderId) => `/orders/${orderId}`;
export const adminOrderPath = (number) => `/admin/orders/${number}`;
/** @param {string} slug a key of COLLECTIONS @returns {string} */
export const collectionPath = (slug) => `/collections/${slug}`;
/** @param {'hair'|'gift'} quizId @returns {string} */
export const quizPath = (quizId) => `/quiz/${quizId}`;
/** @param {string} slug @returns {string} */
export const journalPath = (slug) => `/journal/${slug}`;
/** Home with the welcome offer opened, e.g. from the hero's sign-up button. */
export const WELCOME_OFFER_PATH = '/?offer=welcome';

/** @param {string} categorySlug @returns {string} */
export const categoryPath = (categorySlug) => `/shop?category=${encodeURIComponent(categorySlug)}`;

/* ------------------------------ money ------------------------------ */
/** All prices are integer minor units (cents) to keep the math exact. */
export const CURRENCY = 'USD';
export const FREE_SHIPPING_THRESHOLD = 8900; // $89.00 (John, Dec 14)
export const SHIPPING_FLAT_RATE = 895; // $8.95 (John, Dec 14)
export const TAX_RATE = 0.0875; // 8.75%, Fountain Valley CA (CDTFA, effective Oct 1, 2026)

export const PROMO_CODES = {
  // Gift with purchase: no money off, the GIFT_WITH_PURCHASE products ride along free.
  SKGIFT: {
    code: 'SKGIFT',
    type: 'gift',
    value: 0,
    label: 'Free gift with orders over $100',
  },
  // Unlocked by finishing a quiz and leaving an email.
  QUIZ15: {
    code: 'QUIZ15',
    type: 'percent',
    value: 15,
    label: '15% off + free shipping',
    hasFreeShipping: true,
    // One paid order per email (John, Dec 14). Checked on the server.
    onePerEmail: true,
  },
};

/**
 * Codes never take money off these categories: the holiday sets are already
 * priced as deals (John, Dec 14). A bag of only sets cannot use a code.
 */
export const PROMO_EXCLUDED_CATEGORIES = ['packages'];

/**
 * Gift with purchase, shown as a progress bar in the cart. Once the bag
 * reaches THRESHOLD (before discounts) and CODE is applied, PRODUCT_IDS are
 * added to the order at no charge. Edit PRODUCT_IDS to change the gifts.
 */
export const GIFT_WITH_PURCHASE = {
  CODE: 'SKGIFT',
  THRESHOLD: 10000, // $100.00
  PRODUCT_IDS: ['27'], // Foot Peel Mask
};

/** The code a finished quiz unlocks. */
export const QUIZ_PROMO_CODE = 'QUIZ15';

/* ---------------------------- spin wheel ---------------------------- */
/**
 * First-order welcome wheel (John, Dec 14). The shopper enters an email, the
 * server draws a prize by WEIGHT (out of 100) and issues a unique code for
 * that email: one per email, single use, first order only, CODE_TTL_HOURS to
 * use it. The wheel then lands on a slice for that prize. Average discount
 * works out near 12%.
 */
export const SPIN_PRIZES = {
  pct10: { percentOff: 10, weight: 45, short: '10% off', label: '10% off your first order' },
  freeship: {
    freeShipping: true,
    weight: 30,
    short: 'free shipping',
    label: 'Free shipping on your first order',
  },
  pct15: { percentOff: 15, weight: 20, short: '15% off', label: '15% off your first order' },
  pct20: {
    percentOff: 20,
    minSubtotal: 5000, // $50.00 of eligible items
    weight: 5,
    short: '20% off',
    label: '20% off your first order of $50 or more',
  },
};

export const SPIN_WHEEL = {
  /** What the wheel shows, clockwise from the top. `prize` keys SPIN_PRIZES. */
  SEGMENTS: [
    { label: '10%', prize: 'pct10' },
    { label: 'FREE SHIP', prize: 'freeship' },
    { label: '15%', prize: 'pct15' },
    { label: '10%', prize: 'pct10' },
    { label: '20%', prize: 'pct20' },
    { label: 'FREE SHIP', prize: 'freeship' },
    { label: '15%', prize: 'pct15' },
    { label: '10%', prize: 'pct10' },
  ],
  CODE_TTL_HOURS: 72,
  /** First visit only, and not until the shopper has had a look around. */
  OPEN_DELAY_MS: 8000,
  SPIN_DURATION_S: 5.5,
  FULL_TURNS: 5,
};

/**
 * The promo definition the cart and the server price with, from a spin code
 * row or API answer ({code, prize, expiresAt}).
 * @returns {object|null}
 */
export function spinPromo({ code, prize, expiresAt } = {}) {
  const def = SPIN_PRIZES[prize];
  if (!code || !def) return null;
  return {
    code,
    prize,
    type: def.percentOff ? 'percent' : 'shipping',
    value: def.percentOff ?? 0,
    hasFreeShipping: Boolean(def.freeShipping),
    minSubtotal: def.minSubtotal ?? 0,
    label: def.label,
    short: def.short,
    isFirstOrder: true,
    expiresAt: expiresAt ?? null,
  };
}

/* ------------------------------ contact ----------------------------- */
/** Business contact details, as listed on skenvisiontime.com's footer. */
export const CONTACT = {
  ADDRESS_LINES: ['16027 Brookhurst St, Suite I-618', 'Fountain Valley, CA 92708'],
  PHONE: '949-434-1415',
  PHONE_HREF: 'tel:+19494341415',
  EMAIL: 'support@skenvisiontime.com',
};

/** Official social profiles. `id` picks the icon in the footer. */
export const SOCIAL_LINKS = [
  { id: 'facebook', label: 'Facebook', href: 'https://www.facebook.com/skenvision' },
  { id: 'instagram', label: 'Instagram', href: 'https://www.instagram.com/skenvision/' },
  { id: 'tiktok', label: 'TikTok', href: 'https://www.tiktok.com/@skenvisiontime' },
  {
    id: 'pinterest',
    label: 'Pinterest',
    href: 'https://www.pinterest.com/skenvision_revitalize/',
  },
  { id: 'youtube', label: 'YouTube', href: 'https://www.youtube.com/@sk-envision' },
];

/* --------------------------- announcements -------------------------- */
/**
 * Messages that rotate in the bar above the header. Built from the rates
 * above so the bar can never advertise a threshold checkout does not honour.
 * Each is a translation key plus the values it fills in.
 */
export const ANNOUNCEMENTS = [
  { key: 'announcements.freeShipping', values: { amount: `$${FREE_SHIPPING_THRESHOLD / 100}` } },
  { key: 'announcements.natural' },
];

/* ---------------------------- collections --------------------------- */
/**
 * Curated, shopper-facing collections, each a rule over the catalog. The
 * source categories overlap heavily (most hair products sit in all three
 * hair categories), so collections pick products by id or flag instead.
 * Titles are translation keys under `collections.*`. Order here is menu order.
 */
export const COLLECTIONS = {
  bestsellers: {
    title: 'collections.bestsellers',
    match: { bestSellers: true, ids: ['2621', '26', '28', '1773'] },
  },
  'holiday-sets': { title: 'collections.holidaySets', match: { category: 'packages' } },
  'shampoo-conditioner': {
    title: 'collections.shampooConditioner',
    match: { ids: ['2628', '2621', '26', '1773'] },
  },
  treatments: { title: 'collections.treatments', match: { ids: ['28', '29', '9001'] } },
  'skin-care': {
    title: 'collections.skinCare',
    match: { ids: ['1958', '1550', '2394', '5091'] },
  },
  'eyes-lashes': { title: 'collections.eyesLashes', match: { ids: ['2547', '2394'] } },
  body: { title: 'collections.body', match: { ids: ['27'] } },
};

/* ----------------------------- catalog ----------------------------- */
/** 16 keeps the whole catalog on one page, four to a row. */
export const PAGE_SIZE = 16;
export const PRICE_BOUNDS = { min: 0, max: 15000 };
export const RELATED_PRODUCT_COUNT = 4;

/** Longest a review may be; the server (api/_lib/reviews.js) checks the same. */
export const REVIEW_LIMITS = { NAME: 60, EMAIL: 200, TEXT_MIN: 3, TEXT: 2000 };

/**
 * Star ratings, the rating filter and "Top rated" sorting. Counts and stars
 * come only from the reviews in src/data/reviews.json and the ones approved
 * in /admin > Reviews.
 */
export const SHOW_RATINGS = true;

export const SORT_OPTIONS = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'rating-desc', label: 'Top rated' },
  { value: 'name-asc', label: 'Name: A to Z' },
].filter((option) => SHOW_RATINGS || option.value !== 'rating-desc');
export const DEFAULT_SORT = 'featured';

export const RATING_FILTERS = [4, 3, 2, 1];

/* ---------------------------- query keys ---------------------------- */
export const QUERY_KEYS = {
  SEARCH: 'q',
  CATEGORY: 'category',
  MIN_PRICE: 'minPrice',
  MAX_PRICE: 'maxPrice',
  RATING: 'rating',
  SORT: 'sort',
  PAGE: 'page',
  /** ?review=1 on a product page opens the review form (used in emails). */
  REVIEW: 'review',
};

/* ------------------------------ stores ------------------------------ */
/**
 * Regions the stockist list is grouped by, in display order. `id` matches a
 * store's `region` in src/data/stores.json.
 */
export const STORE_REGIONS = [
  { id: 'oc', label: 'stores.regions.oc' },
  { id: 'sd', label: 'stores.regions.sd' },
  { id: 'la', label: 'stores.regions.la' },
];

/* --------------------------- persistence --------------------------- */
export const STORAGE_KEYS = {
  CART: 'skenvision.cart.v1',
  WISHLIST: 'skenvision.wishlist.v1',
  SESSION: 'skenvision.session.v1',
  ORDERS: 'skenvision.orders.v1',
  CHECKOUT: 'skenvision.checkout.v1',
  SPIN_WHEEL: 'skenvision.spinWheel.v1',
  /** The id of this browser's spin, so a refresh shows the same prize. */
  SPIN_ATTEMPT: 'skenvision.spinAttempt.v1',
  LANGUAGE: 'skenvision.language.v1',
  AD_OPT_OUT: 'skenvision.adOptOut.v1',
};

/* ------------------------------ misc ------------------------------- */
export const SEARCH_DEBOUNCE_MS = 300;
/** Simulated latency window for the mock data service. */
export const MOCK_LATENCY_MS = { min: 180, max: 520 };
/** Share of mock requests that fail, so error states are real. 0 disables. */
export const MOCK_FAILURE_RATE = 0;

export const SHIPPING_METHODS = [
  { id: 'standard', label: 'Standard', detail: '4 to 7 business days', surcharge: 0 },
  { id: 'express', label: 'Express', detail: '2 to 3 business days', surcharge: 1200 },
];
