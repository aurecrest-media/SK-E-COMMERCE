import imageMeta from '@/data/images.json';

const PLACEHOLDER = {
  src: '',
  srcSet: '',
  width: 800,
  height: 800,
  aspect: 1,
  alt: '',
};

/**
 * Resolves a manifest image name into everything an <img> needs: a src, a
 * full srcSet across the encoded AVIF widths, and intrinsic width/height so
 * the browser reserves the right box before the bytes land.
 *
 * Swapping to a CDN means changing the two template strings here and nothing else.
 *
 * @param {string|undefined} name manifest key, e.g. "argan-shampoo-0"
 * @param {{ width?: number }} [options] preferred rendered width in CSS px
 * @returns {{src:string, srcSet:string, width:number, height:number, aspect:number}}
 */
export function getImage(name, options = {}) {
  const meta = name ? imageMeta[name] : null;
  if (!meta) return PLACEHOLDER;

  const widths = meta.widths ?? [meta.width];
  const target = options.width
    ? (widths.find((w) => w >= options.width) ?? widths[widths.length - 1])
    : widths[widths.length - 1];

  return {
    src: `/img/${name}-${target}.avif`,
    srcSet: widths.map((w) => `/img/${name}-${w}.avif ${w}w`).join(', '),
    width: target,
    height: Math.round(target / (meta.aspect || 1)),
    aspect: meta.aspect || 1,
  };
}

/**
 * Cleanest packshot per product: the product itself on a plain, light
 * backdrop with little or no printed text. The source site leads several
 * galleries with busy marketing collages; using these on cards, in the bag
 * and at checkout is what keeps every surface looking like one set.
 * Products not listed fall back to their first gallery image.
 */
const PACKSHOTS = {
  // Dec 10: sharper shots built from the store's own photos (the old site's
  // versions of these were 247px and 400px wide, so they looked soft).
  // Dec 11 packages, until the owner sends their own photos.
  'argan-repair-package': 'hair-care-package-trio',
  'argan-color-package': 'argan-color-duo-packshot',
  // Dec 18: the owner's new photo sets (Leslie); old files stay in public/img unused.
  'argan-shampoo-conditioner': 'shampoo-conditioner-duo',
  'retinal-eye-lift': 'eye-cream-box',
  'dark-spot-collagen-cream': 'dark-spot-4',
  'collagen-anti-aging-cream': 'face-lifting-1',
  'repair-hair-mask': 'hair-mask-2',
  'foot-peel-mask': 'foot-peel-6',
  'argan-shampoo': 'shampoo-1',
  'argan-conditioner': 'conditioner-1',
  'scalp-hair-serum': 'scalp-serum-1',
  'lash-brow-serum': 'lash-box',
  'color-dye-shampoo': 'color-shampoo-1',
};

/**
 * What the formula itself looks like, shown when a card is hovered. One
 * texture shot per product type, all on the same stone ground as the cards.
 */
const TEXTURES = {
  'dark-spot-beauty-package': 'texture-cream',
  'argan-repair-package': 'texture-nude',
  'argan-color-package': 'texture-color',
  'argan-shampoo-conditioner': 'texture-shampoo',
  'argan-shampoo': 'texture-shampoo',
  'argan-conditioner': 'texture-conditioner',
  'lash-brow-serum': 'texture-gel',
  'retinal-eye-lift': 'texture-cream',
  'dark-spot-collagen-cream': 'texture-cream',
  'collagen-anti-aging-cream': 'texture-cream',
  'color-dye-shampoo': 'texture-color',
  'scalp-hair-serum': 'texture-serum',
  'repair-hair-mask': 'texture-nude',
  'foot-peel-mask': 'texture-aqua',
};

/**
 * @param {{ slug?: string }} product
 * @returns {string|undefined} manifest name of the product's texture shot
 */
export function textureImage(product) {
  const name = TEXTURES[product?.slug];
  return name && imageMeta[name] ? name : undefined;
}

/**
 * @param {{ slug?: string, images?: string[] }} product
 * @returns {string|undefined} the manifest name of the primary image
 */
export function primaryImage(product) {
  return PACKSHOTS[product?.slug] ?? product?.images?.[0];
}

/**
 * The close-up version of the main photo for shop tiles: the product cropped
 * tight and centred in a 4:5 frame (made by scripts/crop-card-images.py).
 * Falls back to the main photo where no close-up exists, e.g. lifestyle shots.
 *
 * @param {{ slug?: string, images?: string[] }} product
 * @returns {string|undefined}
 */
export function cardImage(product) {
  const name = primaryImage(product);
  const closeUp = name && `${name}-card`;
  return closeUp && imageMeta[closeUp] ? closeUp : name;
}
