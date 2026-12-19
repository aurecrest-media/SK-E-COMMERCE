/**
 * Codegen: turns the WooCommerce Store API payloads captured in ./source into
 * the storefront's data layer, plus the image manifest `npm run images` replays.
 *
 * The source payloads are committed, so this is reproducible offline:
 *   npm run data
 *
 * Re-capture the source from the live site with:
 *   curl "https://skenvisiontime.com/wp-json/wc/store/v1/products?per_page=100"
 *   curl "https://skenvisiontime.com/wp-json/wc/store/v1/products/categories"
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPTS = path.dirname(fileURLToPath(import.meta.url));
const PROJECT = path.resolve(SCRIPTS, '..');
const SOURCE = path.join(SCRIPTS, 'source');
const DATA = path.join(PROJECT, 'src', 'data');
fs.mkdirSync(DATA, { recursive: true });

const UPLOADS = 'https://skenvisiontime.com/wp-content/uploads/';

/** Decode WP HTML entities and strip tags/markup to plain text. */
const clean = (s) =>
  (s || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/https?:\/\/\S+\.(?:mp4|mov|webm|m4v)/gi, '') // user asked: no videos
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#0?38;/g, '&')
    .replace(/&#8217;|&#039;|&rsquo;|&#0?39;/g, '’')
    .replace(/&#8216;|&lsquo;/g, '‘')
    .replace(/&#8220;|&#8221;|&quot;|&ldquo;|&rdquo;/g, '"')
    .replace(/&#8211;|&ndash;/g, '–')
    .replace(/&#8212;|&mdash;/g, '—')
    .replace(/&#8230;|&hellip;/g, '…')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/ *\n */g, '\n')
    .trim();

/** Split cleaned copy into paragraphs, dropping promo/price noise and stubs. */
const paragraphs = (s) =>
  clean(s)
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 40 && !/^(regular price|now only|buy \d)/i.test(p));

/* ------------------------------------------------------------------ *
 * Editorial overrides: the source titles are SEO keyword dumps
 * ("Shampoo &#038; Conditioner For Silky Smooth For All Hair Types,
 * haircare with Natural Argan Conditioner &#038; Oil shampoo").
 * Same products, readable names + short asset slugs.
 * ------------------------------------------------------------------ */
const OVERRIDES = {
  5091: {
    slug: 'dark-spot-beauty-package',
    title: 'Dark Spot Beauty Package',
    subtitle: 'Skin care gift set of three',
    // The source had no description. Contents from the package photo.
    description:
      'Three of our skin care creams in one gift box: the Dark Spot Collagen Cream, the Collagen Anti-Aging Wrinkle Cream and the SK Envision Eye Renewal Cream. Together they moisturize, help even out the look of skin tone and help skin look smoother and firmer.\n\nHow to use: apply the dark spot cream to areas of uneven tone and the wrinkle cream to your face and neck, morning and night. Pat the eye cream around the eyes. Wear sunscreen in the morning, and patch test first if you have sensitive skin.',
    excerpt: 'Our dark spot cream, wrinkle cream and eye cream in one gift box.',
  },
  4824: {
    slug: 'hair-care-package',
    title: 'Hair Care Package Deal',
    subtitle: 'Complete 3-step routine',
    // The source copy offered a 15% subscription discount that does not
    // exist, and "limited-time" urgency. Rewritten Nov 2026.
    description:
      'Our complete hair care routine in one order: argan oil shampoo, argan oil conditioner and the deep hydration hair mask. Together they cleanse, condition and treat dry or damaged hair, leaving it soft, smooth and easier to manage.\n\nHow to use: wash with the shampoo, then work the conditioner through the lengths and ends, then rinse. Once a week, use the hair mask in place of the conditioner.',
    excerpt: 'Shampoo, conditioner and hair mask for a complete routine at home.',
  },
  2628: {
    slug: 'argan-shampoo-conditioner',
    title: 'Argan Oil Shampoo & Conditioner Duo',
    subtitle: 'For silky smooth hair',
    // Plain rewrite (Dec 2026) of the source copy.
    description:
      'Our argan oil shampoo and conditioner, sold together. The shampoo gently cleans hair and scalp, and the conditioner adds moisture and detangles. Argan oil leaves hair soft, smooth and shiny, with less frizz.\n\nMade for straight, wavy, curly and coily hair.\n\nHow to use: massage the shampoo into wet hair and rinse. Work the conditioner through the lengths and ends, leave it for a minute or two, then rinse.',
    excerpt: 'Argan oil shampoo and conditioner for soft, smooth, shiny hair.',
  },
  2621: {
    slug: 'argan-shampoo',
    title: 'Argan Oil Shampoo',
    subtitle: 'All hair types',
    // The source copy described the shampoo as a shampoo and conditioner duo.
    description:
      'A gentle everyday shampoo enriched with natural argan oil. It lifts away dirt, oil and product buildup from hair and scalp, and leaves strands soft, smooth and shiny.\n\nUse it on its own, or follow with the Argan Oil Conditioner (sold separately) to detangle and add moisture. Made for straight, wavy, curly and coily hair.\n\nHow to use: massage into wet hair and scalp until it lathers, then rinse well. Use whenever you wash your hair.',
  },
  2547: {
    slug: 'lash-brow-serum',
    // Image files keep their original names.
    asset: 'lash-growth-serum',
    title: 'Eyelash Serum',
    subtitle: 'For fuller looking lashes',
    // Cosmetic wording only: no new-growth or "in 4 weeks" promises.
    description:
      'A nourishing serum for lashes. Used every night, it conditions them so they look longer, fuller and stronger, and helps reduce the look of thin, brittle lashes.\n\nHow to use: each night, sweep one stroke along the upper lash line of clean, dry eyes, like a liquid liner. Avoid contact with the eyes, and stop using it if irritation occurs.',
  },
  2394: {
    slug: 'retinal-eye-lift',
    // SK Envision's own product: renamed and rewritten (Nov 2026), so the
    // source copy, which used another brand's product name, is not used.
    title: 'SK Envision Eye Renewal Cream',
    subtitle: 'Lightweight daily eye cream',
    description:
      'A lightweight eye cream made for the delicate skin around your eyes. It absorbs quickly, layers well under makeup, and helps the eye area look smoother, brighter and more rested with daily use.\n\nHow to use: pat a small amount around the eye area, morning or night. Patch test first and avoid direct contact with the eyes.',
  },
  1958: {
    slug: 'dark-spot-collagen-cream',
    title: 'Dark Spot Collagen Cream',
    subtitle: 'For a more even skin tone',
    // Cosmetic wording only: no "collagen production" or "deep penetration".
    description:
      'A brightening daily cream for uneven skin tone. With regular use it helps fade the look of dark spots and discoloration, so skin looks more even and radiant.\n\nCollagen moisturizes and helps skin look plumper, smoother and firmer. It absorbs quickly with no greasy finish.\n\nHow to use: apply to clean, dry skin morning and night, focusing on areas of uneven tone. Always follow with sunscreen in the morning. If you have sensitive skin, patch test first.',
  },
  1773: {
    slug: 'color-dye-shampoo',
    title: 'Magic Hair Dye Color Shampoo',
    subtitle: 'Colour refresh at home',
    // No daily-use, all-hair-types or unlimited-colour claims, and the
    // allergy test up front. Swap in the label's exact wording when known.
    description:
      'Refresh your hair colour at home. Magic Hair Dye Color Shampoo colours while you wash, with conditioning ingredients that leave hair soft and shiny.\n\nChoose your shade and follow the instructions that come with your bottle. Results depend on your starting colour, how much grey you have and any previous colouring or treatments, and lighter shades may show little change on dark hair.\n\nBefore every use, do the allergy (patch) test in the product instructions, even if you have used hair dye before. Wear gloves, keep it away from your eyes, eyebrows and eyelashes, and do not use it on an irritated or broken scalp.',
  },
  1550: {
    slug: 'collagen-anti-aging-cream',
    title: 'Collagen Anti-Aging Wrinkle Cream',
    subtitle: 'Firms & smooths',
    // Plain rewrite (Dec 2026) of the source copy. Cosmetic "look" wording only.
    description:
      'A rich daily face cream with collagen. It moisturizes and helps reduce the look of fine lines and wrinkles, so skin looks smoother, firmer and more radiant.\n\nHow to use: smooth over a clean face and neck, morning and night. Wear sunscreen in the morning, and patch test first if you have sensitive skin.',
    excerpt: 'A daily collagen cream that helps skin look smoother and firmer.',
  },
  29: {
    slug: 'scalp-hair-serum',
    asset: 'hair-regrowth-serum',
    title: 'Organic Scalp & Hair Serum',
    subtitle: 'Nourishing scalp serum',
    // Cosmetic wording only: no follicle or new-growth claims.
    description:
      'A lightweight scalp serum made with organic and natural ingredients. Massaged into the scalp, it moisturizes and conditions, so hair looks fuller, thicker and healthier from root to tip.\n\nFree from harsh chemicals and never greasy, it leaves hair soft with a natural shine and helps reduce the look of dryness and breakage.\n\nHow to use: apply a few drops to a clean, dry scalp and massage in with your fingertips. Do not rinse. Use daily.',
  },
  28: {
    slug: 'repair-hair-mask',
    title: 'Argan Oil Deep Hydration Hair Mask',
    subtitle: 'Dry & damaged hair',
    // Repair and conditioning only: no follicle or new-growth claims.
    description:
      'A luxurious deep-conditioning treatment for dry, damaged hair. It deeply moisturizes, smooths the look of split ends and leaves hair soft, shiny and easier to manage.\n\nMade with argan kernel oil, shea butter and conditioning ingredients, it turns your weekly wash into a simple treatment at home.\n\nHow to use: after shampooing, apply generously to damp hair, from the middle of the lengths to the ends. Leave on for 5 to 10 minutes, then rinse. Use once or twice a week.',
  },
  27: {
    slug: 'foot-peel-mask',
    title: 'Foot Peel Mask',
    subtitle: 'With moisturizing gel',
    // Plain rewrite (Dec 2026) of the source copy.
    description:
      'A peel mask for dry, rough and calloused feet. You wear the booties for an hour, and over the next week the dry, dead skin peels away to show softer, smoother skin underneath. The moisturizing gel keeps your feet soft while they peel.\n\nHow to use: put the booties on clean, dry feet, leave them on for 60 minutes, then rinse. Peeling starts after 3 to 7 days. Do not pull the skin. Use the moisturizing gel each day.',
    excerpt: 'Peels away dry, rough skin for softer, smoother feet.',
  },
  26: {
    slug: 'argan-conditioner',
    title: 'Argan Oil Conditioner',
    subtitle: 'Detangles & hydrates',
    // Plain rewrite (Dec 2026) of the source copy.
    description:
      'A conditioner with natural argan oil for all hair types. It adds moisture, detangles and smooths frizz, so hair is soft, shiny and easy to style.\n\nUse it after the Argan Oil Shampoo, or on its own after any shampoo.\n\nHow to use: after shampooing, work it through the lengths and ends, comb through with your fingers, leave it for a minute or two, then rinse.',
    excerpt: 'Argan oil conditioner that adds moisture and detangles.',
  },
};

/** Shade names as shoppers should read them (the source has typos). */
const COLOR_NAMES = {
  'Chest Nut Brown': 'Chestnut Brown',
  Blond: 'Blonde Brown', // Leslie, Dec 17
  'Dark Brown Coffee 25': 'Dark Brown Coffee',
};

/**
 * Size choices. SK sells one size of the argan shampoo, conditioner, duo and
 * hair mask, so they have no size picker: the 8 oz options had no source and
 * were removed (John, Dec 15). Scalp serum sizes are unconfirmed.
 */
const SIZES = {
  'scalp-hair-serum': ['1 oz'], // one size, $38.95 (John, Dec 18)
};

/** Deterministic pseudo-random in [0,1) from an integer seed, so builds are stable. */
const seeded = (n) => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

const readSource = (file) => JSON.parse(fs.readFileSync(path.join(SOURCE, file), 'utf8'));
const rawProducts = readSource('woocommerce-products.json');
const rawCats = readSource('woocommerce-categories.json');

/* ---------------- images: dedupe across products ---------------- */
/** url -> { name, file } where name is the first owning product's asset slug. */
const imageIndex = new Map();
const manifest = [];

for (const p of rawProducts) {
  const o = OVERRIDES[p.id];
  if (!o) continue;
  let i = 0;
  for (const img of p.images) {
    const url = img.src.split('?')[0];
    if (imageIndex.has(url)) continue;
    const name = `${o.asset ?? o.slug}-${i}`;
    imageIndex.set(url, name);
    manifest.push({ name, url, kind: 'product' });
    i += 1;
  }
}

/* homepage / editorial imagery, hand-labelled by role */
const EDITORIAL = [
  {
    name: 'hero-portrait',
    file: '2026/07/woman-home-applying-cream-mask-scaled.jpg',
    kind: 'hero',
  },
  {
    name: 'brand-mark',
    file: '2023/01/9a8a091f-0a1c-4b8e-9cef-ba4ee21252b9-e1784786546861.png',
    kind: 'logo',
  },
  {
    name: 'ingredients-botanical',
    file: '2026/07/167-1673785_beauty-png-transparent-png-removebg-preview.png',
    kind: 'editorial',
  },
  // The source site also references
  // 2026/07/360_F_473846184_0k637f6855ZJqaulKqAmgJTEVGVibR1P-e1784795948590.jpg
  // as a CSS background, but that upload 404s on their server. Left out
  // deliberately so `npm run images` finishes clean.
  {
    name: 'shelf-shampoo',
    file: '2026/07/61uj7AD-IrL._SX466_-removebg-preview-e1784803096134.png',
    kind: 'editorial',
  },
  {
    name: 'shelf-mask',
    file: '2026/07/71lDZjGjwzL-removebg-preview-e1784802865733.png',
    kind: 'editorial',
  },
  { name: 'avatar-1', file: '2023/01/testimonial-01-free-img.jpg', kind: 'avatar' },
  { name: 'avatar-2', file: '2023/01/testimonial-07-free-img.jpg', kind: 'avatar' },
  { name: 'avatar-3', file: '2023/01/testimonial-08-free-img.jpg', kind: 'avatar' },
  { name: 'avatar-4', file: '2023/01/testimonial-09-free-img.jpg', kind: 'avatar' },
];
for (const e of EDITORIAL) manifest.push({ name: e.name, url: UPLOADS + e.file, kind: e.kind });

/* Art produced for the redesign, committed under scripts/source-images. */
/**
 * Campaign art generated from the real SK packshots, kept as JPEG masters in
 * scripts/source-images. Name, then image kind (which sets the AVIF widths).
 */
const LOCAL_ART = Object.entries({
  'welcome-gift': 'editorial', // popup: shampoo + mask with a gold ribbon
  'holiday-hero': 'hero', // shampoo bursting through gold gift wrap
  'about-hero': 'hero', // argan nuts, cream and oil on travertine (About page)
  'routine-hair': 'editorial',
  'gift-flatlay': 'editorial',
  'gift-bestsellers': 'editorial',
  'category-sets': 'editorial',
  'category-hair': 'editorial',
  'category-skin': 'editorial',
  'category-lashes': 'editorial',
  'journal-gift-guide': 'editorial',
  'journal-argan-routine': 'editorial',
  'hair-coily': 'avatar',
  'hair-curly': 'avatar',
  'hair-wavy': 'avatar',
  'hair-straight': 'avatar',
  'texture-shampoo': 'product', // hover swatches on product cards
  'texture-conditioner': 'product',
  'texture-nude': 'product',
  'texture-serum': 'product',
  'texture-cream': 'product',
  'texture-gel': 'product',
  'texture-color': 'product',
  'texture-aqua': 'product',
  'hero-slide-1': 'hero', // homepage slideshow (Dec 3)
  'hero-slide-2': 'hero',
  'hero-slide-3': 'hero',
  'hero-slide-4': 'hero',
  'hero-slide-5': 'hero',
  'hero-slide-6': 'hero',
  'hair-care-package-trio': 'product', // shampoo, conditioner and mask, from their own photos
  'eye-cream-packshot': 'product', // box and bottle cut from the eye cream's main photo
  'argan-duo-packshot': 'product', // shampoo and conditioner, from their own photos
  'argan-color-duo-packshot': 'product', // shampoo, conditioner and color shampoo, from their own photos
  // Holiday photos the owner sent Dec 14. Some label text in them is slightly
  // off, so each product keeps its real packshot first.
  'holiday-hair-roses': 'product', // shampoo, conditioner and mask with red roses (4:5)
  'holiday-lineup': 'product', // the full lineup with a gift box (3:2)
  'holiday-haircare-collection': 'product', // shampoo, conditioner and mask, gold gift box
  'holiday-color-set': 'product', // shampoo, conditioner and color shampoo (3:2)
  // holiday-skin-set is no longer used: it shows "organic" text (John, Dec 15).
  'holiday-skin-set': 'product',
  // Sent Dec 15. Only this lineup is used: the others show an "organic"
  // badge or a "hair growth" serum label.
  'holiday-lineup-gold': 'product', // full lineup, gold ribbon and candles (3:2)
}).map(([name, kind]) => ({ name, file: `scripts/source-images/${name}.jpg`, kind }));
for (const e of LOCAL_ART) manifest.push(e);

/**
 * Galleries rebuilt Dec 10: the old site's photos for these were too small
 * (247px and 400px) and looked soft, so each now leads with a sharp shot made
 * from the store's own larger product photos and drops the tiny ones.
 */
const GALLERIES = {
  // Dec 18: the owner's new photo sets (Leslie). Old photos stay in public/img, unused.
  'repair-hair-mask': [
    'hair-mask-2',
    'hair-mask-1',
    'hair-mask-3',
    'hair-mask-4',
    'hair-mask-5',
    'hair-mask-6',
  ],
  'foot-peel-mask': [
    'foot-peel-6',
    'foot-peel-1',
    'foot-peel-2',
    'foot-peel-3',
    'foot-peel-4',
    'foot-peel-5',
  ],
  'argan-shampoo': [
    'shampoo-1',
    'shampoo-2',
    'shampoo-conditioner-duo',
    'shampoo-label',
  ],
  'argan-conditioner': [
    'conditioner-1',
    'conditioner-howto',
    'shampoo-conditioner-duo',
    'conditioner-label',
  ],
  'retinal-eye-lift': [
    'eye-cream-box',
    'eye-cream-refreshed',
    'eye-cream-renewal',
    'eye-cream-gentle',
    'eye-cream-ritual',
    'eye-cream-formula',
  ],
  'collagen-anti-aging-cream': [
    'face-lifting-1',
    'face-lifting-2',
    'face-lifting-3',
    'face-lifting-4',
    'face-lifting-5',
    'face-lifting-6',
  ],
  'dark-spot-collagen-cream': [
    'dark-spot-4',
    'dark-spot-1',
    'dark-spot-2',
    'dark-spot-3',
    'dark-spot-5',
  ],
  'lash-brow-serum': [
    'lash-box',
    'lash-everyday',
    'lash-naturally',
    'lash-care',
    'lash-howto',
  ],
  'scalp-hair-serum': [
    'scalp-serum-1',
    'scalp-serum-2',
    'scalp-serum-3',
    'scalp-serum-4',
    'scalp-serum-5',
    'scalp-serum-6',
    'scalp-serum-ritual',
  ],
  'argan-shampoo-conditioner': [
    'shampoo-conditioner-duo',
  ],
  'color-dye-shampoo': [
    'color-shampoo-1',
    'color-shampoo-model',
    'color-shampoo-box',
    'color-shampoo-shades',
    'color-shampoo-formula',
  ],
  'hair-care-package': [
    'hair-care-package-trio',
    'hair-care-package-0',
    'argan-shampoo-0',
    'argan-conditioner-0',
    'repair-hair-mask-0',
  ],
  'dark-spot-beauty-package': [
    'dark-spot-beauty-package-0',
    'dark-spot-beauty-package-1',
    'dark-spot-beauty-package-2',
    'dark-spot-beauty-package-3',
  ],
};

/** One swatch photo per shade, shown when a shopper picks that shade (Leslie, Dec 18). */
const SHADE_IMAGES = {
  'Chestnut Brown': 'shade-chestnut-brown',
  Black: 'shade-black',
  'Blonde Brown': 'shade-blonde-brown',
  'Red Wine': 'shade-red-wine',
  'Dark Brown Coffee': 'shade-dark-brown-coffee',
};

/** Old-site photos kept off every gallery: "Stimulate hair growth" is a drug-style claim (John, Dec 15). */
const HIDDEN_IMAGES = new Set(['argan-shampoo-conditioner-2']);

/** Category slugs as shoppers see them in links (the source slug made a growth claim). */
const CATEGORY_SLUGS = { 'eye-lashes-growth-serum': 'lash-brow-serum' };
const catSlug = (slug) => CATEGORY_SLUGS[slug] ?? slug;

/* ---------------- products.json ---------------- */
/** Average stars and count from src/data/reviews.json; none means 0 and 0. */
const REVIEWS = JSON.parse(fs.readFileSync(path.join(DATA, 'reviews.json'), 'utf8'));
function reviewStats(id) {
  const list = REVIEWS[id] ?? [];
  if (!list.length) return { rating: 0, reviewCount: 0 };
  const average = list.reduce((sum, review) => sum + review.rating, 0) / list.length;
  return { rating: Math.round(average * 10) / 10, reviewCount: list.length };
}

/**
 * Old products John removed from the store. They stay in OVERRIDES so their
 * photos keep the same names, but they are not sold. Dec 11: the Hair Care
 * Package Deal ($129), replaced by the Argan Repair and Argan Color packages.
 */
const REMOVED = new Set([4824]);

const products = rawProducts
  .filter((p) => OVERRIDES[p.id] && !REMOVED.has(p.id))
  .map((p) => {
    const o = OVERRIDES[p.id];
    let body = o.description ? o.description.split('\n\n') : paragraphs(p.description);
    for (const [from, to] of o.edits ?? []) body = body.map((para) => para.replace(from, to));
    const short =
      o.excerpt ?? ((!o.description && clean(p.short_description)) || body[0]?.slice(0, 160) || '');
    const colorAttr = (p.attributes || []).find((a) => /colou?r/i.test(a.name));
    const price = Number(p.prices.price);
    const regular = Number(p.prices.regular_price);

    // Source stock is only a boolean; spread a deterministic count so the UI
    // exercises in-stock / low-stock / out-of-stock states. Demo data.
    const stock = p.is_in_stock ? 4 + Math.floor(seeded(p.id) * 40) : 0;

    return {
      id: String(p.id),
      slug: o.slug,
      title: o.title,
      subtitle: o.subtitle,
      description: body.join('\n\n'),
      excerpt: short,
      price,
      compareAtPrice: regular > price ? regular : null,
      category: catSlug(p.categories[0]?.slug ?? 'uncategorized'),
      categories: p.categories.map((c) => catSlug(c.slug)),
      images:
        GALLERIES[o.slug] ??
        p.images
          .map((img) => imageIndex.get(img.src.split('?')[0]))
          .filter((name) => name && !HIDDEN_IMAGES.has(name)),
      // Stars and counts come only from the reviews moved over from the old
      // site (src/data/reviews.json), never from the old site's totals.
      ...reviewStats(String(p.id)),
      stock,
      variants: {
        sizes: SIZES[o.slug] ?? [],
        colors: colorAttr
          ? colorAttr.terms.map((t) => COLOR_NAMES[clean(t.name)] ?? clean(t.name))
          : [],
      },
      ...(o.slug === 'color-dye-shampoo' && { colorImages: SHADE_IMAGES }),
      tags: (p.tags || []).map((t) => t.slug),
      // The four bestsellers the owner named (Dec 14): shampoo, conditioner,
      // hair mask and color shampoo.
      isBestSeller: [2621, 26, 28, 1773].includes(p.id),
    };
  });

/**
 * Packages John asked for on Dec 11 that the old site never sold, so they have
 * no WooCommerce source. Prices (cents) set Dec 12 from the owner's wholesale
 * costs (shampoo $5.50, hair mask $5.50, color shampoo $6.50; conditioner
 * assumed the same as shampoo) and the shop's own single-item prices, so each
 * sells below buying the items one by one. A null price shows "Price coming
 * soon" and blocks checkout. No "value" price or savings tag until the owner
 * can show a real past price.
 */
const NEW_PACKAGES = [
  {
    id: '9001',
    slug: 'argan-repair-package',
    price: 6495, // cost about $16.50; $76.90 bought separately (John, Dec 14)
    title: 'Argan Repair Package',
    subtitle: 'Shampoo, conditioner & hair mask',
    description:
      'Argan oil shampoo, argan oil conditioner and the Argan Oil Deep Hydration Hair Mask in one order. Together they cleanse, condition and treat dry or damaged hair, leaving it soft, smooth and easier to manage.\n\nHow to use: wash with the shampoo, then work the conditioner through the lengths and ends, then rinse. Once or twice a week, use the hair mask in place of the conditioner and leave it on for 5 to 10 minutes.',
    excerpt: 'Argan oil shampoo and conditioner with the deep hydration hair mask.',
    category: 'packages',
    categories: ['packages', 'hair-mask'],
    images: [
      'hair-care-package-trio',
      'holiday-haircare-collection',
      'holiday-hair-roses',
      'argan-duo-packshot',
      'repair-hair-mask-0',
    ],
    colors: [],
  },
  {
    id: '9002',
    slug: 'argan-color-package',
    price: 6995, // cost about $17.50; $79.90 bought separately (John, Dec 14)
    title: 'Argan Color Package',
    subtitle: 'Shampoo, conditioner & color shampoo',
    description:
      'Argan oil shampoo and argan oil conditioner, plus Magic Hair Dye Color Shampoo in the shade you choose. Use the duo for everyday washing and the color shampoo to refresh your color at home.\n\nChoose your shade and follow the instructions that come with your bottle. Results depend on your starting color, how much grey you have and any previous coloring.\n\nBefore every use of the color shampoo, do the allergy (patch) test in the product instructions, even if you have used hair dye before. Wear gloves, keep it away from your eyes, eyebrows and eyelashes, and do not use it on an irritated or broken scalp.',
    excerpt: 'Argan oil shampoo and conditioner with the color shampoo in your shade.',
    category: 'packages',
    categories: ['packages', 'color-shampoo-hair'],
    images: [
      'argan-color-duo-packshot',
      'holiday-color-set',
      'argan-duo-packshot',
      'color-dye-shampoo-0',
    ],
    colors: products.find((p) => p.slug === 'color-dye-shampoo')?.variants.colors ?? [],
    colorImages: SHADE_IMAGES,
  },
];
for (const { colors, ...p } of NEW_PACKAGES) {
  products.push({
    ...p,
    price: p.price ?? null,
    compareAtPrice: null,
    ...reviewStats(p.id),
    stock: 20,
    variants: { sizes: [], colors },
    tags: [],
    isBestSeller: false,
  });
}

/* ---------------- categories.json ---------------- */
/** Shopper-facing names; the source names are SEO slugs ("Color Shampoo Hair"). */
const CATEGORY_NAMES = {
  'hair-serum': 'Hair Serums',
  'hair-mask': 'Hair Masks',
  'shampoo-conditioner': 'Shampoo & Conditioner',
  'color-shampoo-hair': 'Hair Color',
  'foot-peel-mask': 'Foot Care',
  'dark-spot': 'Dark Spot Care',
  'face-lifting-collagen-cream': 'Collagen Creams',
  'eye-cream-anti-aging-organic': 'Eye Care',
  'lash-brow-serum': 'Lash & Brow Serum',
  packages: 'Bundles',
};
const CATEGORY_COPY = {
  'hair-serum': 'Lightweight scalp serums for hair that looks fuller.',
  'hair-mask': 'Deep hydration treatments for dry, damaged hair.',
  'shampoo-conditioner': 'Argan-oil cleansing and conditioning for every hair type.',
  'color-shampoo-hair': 'Refresh your hair colour in the shower.',
  'foot-peel-mask': 'Exfoliating peels for cracked heels and callused skin.',
  'dark-spot': 'Brightening formulas that fade pigmentation and even tone.',
  'face-lifting-collagen-cream': 'Collagen creams that firm, lift and smooth.',
  'eye-cream-anti-aging-organic': 'Targeted care for fine lines and tired eyes.',
  'lash-brow-serum': 'Lash and brow serums for lashes that look fuller and longer.',
  packages: 'Complete routines, bundled in one order.',
};
const categories = rawCats
  .filter((c) => c.count > 0)
  .map((c) => ({
    id: String(c.id),
    slug: catSlug(c.slug),
    name:
      CATEGORY_NAMES[catSlug(c.slug)] ??
      clean(c.name).replace(/\b\w+/g, (w) => (w.length > 2 ? w[0] + w.slice(1).toLowerCase() : w)),
    description: CATEGORY_COPY[catSlug(c.slug)] ?? '',
    count: products.filter((p) => p.categories.includes(catSlug(c.slug))).length,
  }))
  .filter((c) => c.count > 0);

/* ---------------- content.json: real site copy ---------------- */
const content = {
  brand: {
    name: 'SK Envision',
    tagline: 'Natural hair & body care',
    email: 'support@skenvisiontime.com',
  },
  hero: {
    eyebrow: 'Natural ingredients only',
    heading: 'Clean beauty that actually works',
    body: "Premium natural hair and body care made with naturally derived ingredients, and none of the harsh chemicals you don't need.",
  },
  about: {
    heading: 'About SK Envision',
    paragraphs: [
      'SK Envision makes premium natural hair and body care with naturally derived ingredients. Our formulas nourish and protect hair and skin without unnecessary harsh chemicals.',
      'We choose environmentally responsible packaging whenever we can. Every product is made to work well and to be gentle enough for everyday use.',
    ],
  },
  ingredients: {
    heading: 'Natural ingredients only',
    body: 'Our formulas use natural ingredients chosen to nourish and protect skin and hair. Botanical extracts, vitamins and nutrients do the work, without harsh chemicals.',
    body2: 'We want clean beauty that feels good to use every day.',
  },
  // No sample testimonials: made-up quotes must never be published (FTC rule
  // on fake reviews). Add real customer quotes here only with their consent.
  testimonials: [],
  faq: [
    {
      q: 'Are your products really all natural?',
      a: 'Every formula is built on naturally derived ingredients such as botanical extracts, vitamins and nutrients. We leave out the harsh chemicals that strip hair and irritate skin.',
    },
    {
      q: 'How long until I see results?',
      a: 'It depends on the product and on you. Hair masks and conditioners usually make a difference you can feel after two or three washes; serums and creams are made for daily use over several weeks.',
    },
    {
      q: 'What is your return policy?',
      a: 'Unopened products can be returned within 30 days of delivery for a full refund. If a product arrives damaged, contact us and we will replace it.',
    },
    {
      q: 'Do you ship internationally?',
      a: 'Not yet. We ship within the United States only, and orders over $89 ship free.',
    },
  ],
  benefits: [
    {
      title: 'Naturally derived',
      body: 'Botanical extracts, vitamins and nutrients, with no harsh chemicals.',
    },
    {
      title: 'Secure checkout',
      body: 'Pay with PayPal or a card, through PayPal.',
    },
    {
      title: 'Free shipping over $89',
      body: 'Flat $8.95 shipping below that, calculated at checkout.',
    },
    {
      title: '30-day returns',
      body: 'Unopened products refunded in full within 30 days of delivery.',
    },
  ],
};

/* ---------------- write ---------------- */
const w = (file, data) => {
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
  console.log(
    `  ${path.relative(PROJECT, file)}  (${(fs.statSync(file).size / 1024).toFixed(1)} kB)`,
  );
};

console.log('generated:');
w(path.join(DATA, 'products.json'), products);
w(path.join(DATA, 'categories.json'), categories);
w(path.join(DATA, 'content.json'), content);
w(path.join(SCRIPTS, 'image-manifest.json'), manifest);

console.log(
  `\nproducts: ${products.length}  categories: ${categories.length}  images: ${manifest.length}`,
);
console.log(
  'variants:',
  products.filter((p) => p.variants.colors.length || p.variants.sizes.length).length,
);
console.log(
  'price range:',
  Math.min(...products.map((p) => p.price)),
  '-',
  Math.max(...products.map((p) => p.price)),
);
