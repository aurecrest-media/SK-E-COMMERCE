import { createRequire } from 'node:module';
import { route, siteUrl } from '../_lib/http.js';
import { loadCatalogOverrides } from '../_lib/catalog.js';

/**
 * GET /feeds/google.xml (rewritten to /api/feeds/google)
 *
 * Product feed for Google Merchant Center free listings, as RSS 2.0 with the
 * g: namespace. Names and copy come from src/data/marketplace-listings.json
 * (clean channel copy, no organic or growth claims); price and stock come
 * from the same live values checkout uses, so the feed always matches what
 * the product page charges.
 *
 * Only products marked "ready" are listed. Crossed-out "was" prices are left
 * out on purpose until they are confirmed as real past prices.
 */

const require = createRequire(import.meta.url);
const catalog = require('../../src/data/products.json');
const listings = require('../../src/data/marketplace-listings.json');

const xml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const price = (cents) => `${(cents / 100).toFixed(2)} USD`;
const slugify = (value) =>
  String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/**
 * One feed item per product, or one per shade or size when the product has
 * them (Google groups those with item_group_id).
 */
export function feedItems(origin, overrides) {
  const items = [];
  for (const product of catalog) {
    const listing = listings.products[String(product.id)];
    if (!listing || listing.status !== 'ready') continue;

    const live = overrides.get(String(product.id));
    if (live && !live.active) continue;
    const cents = live && Number.isFinite(live.price) ? live.price : product.price;
    if (!Number.isFinite(cents)) continue;
    const inStock = live ? live.inStock : product.stock > 0;

    const base = {
      id: String(product.id),
      title: listing.title,
      description: listing.description,
      link: `${origin}/shop/${product.slug}`,
      image: `${origin}/og/feed/${product.slug}.jpg`,
      availability: inStock ? 'in_stock' : 'out_of_stock',
      price: price(cents),
      brand: listings.brand,
      gtin: listing.gtin || '',
      productType: listing.productType,
      bundle: Boolean(listing.bundle),
    };

    const colors = product.variants?.colors ?? [];
    const sizes = product.variants?.sizes ?? [];
    if (colors.length > 0) {
      for (const color of colors) {
        items.push({
          ...base,
          id: `${base.id}-${slugify(color)}`,
          title: `${base.title}, ${color}`,
          group: base.id,
          color,
          gtin: listing.gtins?.[color] ?? '',
        });
      }
    } else if (sizes.length > 0) {
      for (const size of sizes) {
        items.push({
          ...base,
          id: `${base.id}-${slugify(size)}`,
          title: `${base.title}, ${size}`,
          group: base.id,
          size,
          gtin: listing.gtins?.[size] ?? '',
        });
      }
    } else {
      items.push(base);
    }
  }
  return items;
}

export function renderFeed(origin, items) {
  const entries = items.map((item) =>
    [
      '    <item>',
      `      <g:id>${xml(item.id)}</g:id>`,
      `      <title>${xml(item.title)}</title>`,
      `      <description>${xml(item.description)}</description>`,
      `      <link>${xml(item.link)}</link>`,
      `      <g:image_link>${xml(item.image)}</g:image_link>`,
      `      <g:availability>${item.availability}</g:availability>`,
      `      <g:price>${item.price}</g:price>`,
      '      <g:condition>new</g:condition>',
      `      <g:brand>${xml(item.brand)}</g:brand>`,
      item.gtin
        ? `      <g:gtin>${xml(item.gtin)}</g:gtin>`
        : '      <g:identifier_exists>no</g:identifier_exists>',
      `      <g:product_type>${xml(item.productType)}</g:product_type>`,
      item.bundle ? '      <g:is_bundle>yes</g:is_bundle>' : null,
      item.group ? `      <g:item_group_id>${xml(item.group)}</g:item_group_id>` : null,
      item.color ? `      <g:color>${xml(item.color)}</g:color>` : null,
      item.size ? `      <g:size>${xml(item.size)}</g:size>` : null,
      '    </item>',
    ]
      .filter(Boolean)
      .join('\n'),
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    '  <channel>',
    '    <title>SK Envision</title>',
    `    <link>${xml(origin)}</link>`,
    '    <description>SK Envision hair and skin care</description>',
    ...entries,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}

export default route(['GET', 'HEAD'], async (req, res) => {
  const overrides = await loadCatalogOverrides();
  const origin = siteUrl(req) || 'https://skenvisiontime.com';
  const body = renderFeed(origin, feedItems(origin, overrides));
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  // Google fetches once a day; a short edge cache keeps price edits current.
  res.setHeader('CDN-Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  res.setHeader('Cache-Control', 'no-cache');
  res.end(req.method === 'HEAD' ? undefined : body);
});
