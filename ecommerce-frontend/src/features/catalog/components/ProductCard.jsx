import { Link } from 'react-router-dom';
import { Image } from '@/components/ui/Image';
import { Rating } from '@/components/ui/Rating';
import { useLiveReviews } from '@/hooks/useLiveReviews';
import { cn } from '@/lib/cn';
import { productPath } from '@/lib/constants';
import { discountPercent, formatCurrency, hasPrice } from '@/lib/formatCurrency';
import { withLiveRating } from '@/lib/liveRating';
import { cardImage as getCardImage } from '@/lib/productImage';
import { useCart } from '@/features/cart';
import { useT } from '@/features/i18n';
import { WishlistToggle } from '@/features/wishlist';

/**
 * Every packshot sits on the same warm stone ground. Multiply blending turns
 * each photo's own white backdrop into that stone, which is what makes a mixed
 * set of supplier images read as one consistent family. The close-up crops
 * already carry their own small margin, so the frame adds only a little.
 */
const PACKSHOT = 'p-[3%] mix-blend-multiply';

const GRID_SIZES = '(min-width: 1024px) 25vw, 50vw';

// SK's own buy button: a filled espresso pill that warms to argan amber.
const PILL =
  'relative z-10 inline-flex h-8 shrink-0 items-center justify-center rounded-full bg-brand-800 px-3.5 sm:h-9 sm:px-4 text-[0.625rem] sm:text-[0.6875rem] font-semibold tracking-[0.12em] uppercase text-content-inverse transition-colors hover:bg-gold-600 disabled:pointer-events-none disabled:opacity-40';

// Tags in SK's amber: a solid one for bestsellers, a soft one for savings.
const TAG = 'rounded-full px-2.5 py-1 text-[0.6875rem] font-semibold';

/**
 * Catalog tile: packshot on stone. The photo stays put on hover: the texture
 * cross-fade was taken out because it showed as white squares (Leslie, Dec 17).
 * Products with a size or colour axis send the shopper to the detail page to
 * choose, rather than guessing a variant on their behalf.
 *
 * @param {object} props
 * @param {object} props.product
 * @param {boolean} [props.isPriority] eager-load the image (first row only)
 * @param {boolean} [props.isFlush] edge-to-edge grid tile: no rounding, more padding
 */
export function ProductCard({ product, isPriority = false, isFlush = false }) {
  const { addItem } = useCart();
  const { t } = useT();
  const { rating, reviewCount } = withLiveRating(product, useLiveReviews());

  const saving = discountPercent(product.price, product.compareAtPrice);
  // A single size is no choice: the tile adds it straight to the bag.
  const onlySize = product.variants.sizes.length === 1 ? product.variants.sizes[0] : null;
  const hasVariants =
    (product.variants.sizes.length > 0 && !onlySize) || product.variants.colors.length > 0;
  const isOutOfStock = product.stock <= 0;
  const isPriced = hasPrice(product);
  const href = productPath(product.slug);
  const cardImage = getCardImage(product);

  return (
    <article
      className={cn(
        'group bg-surface-sunken ring-border hover:ring-gold-300 relative isolate flex h-full flex-col overflow-hidden ring-1 transition-shadow [-webkit-touch-callout:none] ring-inset',
        isFlush ? 'p-4 sm:p-6' : 'rounded-card p-4 sm:p-5',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="flex flex-wrap gap-1.5">
          {product.isBestSeller && (
            <span className={cn(TAG, 'bg-gold-600 text-content-inverse')}>
              <span aria-hidden="true">✦ </span>
              {t('product.bestseller')}
            </span>
          )}
          {saving > 0 && (
            <span className={cn(TAG, 'bg-gold-50 text-gold-700 ring-gold-200 ring-1 ring-inset')}>
              {t('product.savings', { percent: saving })}
            </span>
          )}
          {isOutOfStock && (
            <span className={cn(TAG, 'bg-surface-raised text-content-muted')}>
              {t('product.soldOut')}
            </span>
          )}
        </span>
        <span className="relative z-10 -mt-1 -mr-1">
          <WishlistToggle product={product} />
        </span>
      </div>

      <Link to={href} tabIndex={-1} aria-hidden="true" className="relative mt-2 block">
        <Image
          name={cardImage}
          alt=""
          sizes={GRID_SIZES}
          ratio="aspect-[4/5]"
          fit="contain"
          priority={isPriority}
          isTransparent
          imgClassName={PACKSHOT}
        />
      </Link>

      <div className="mt-5 flex flex-1 flex-col gap-1.5">
        <span aria-hidden="true" className="bg-gold-400 mb-1 block h-px w-6" />
        <p className="text-gold-600 line-clamp-1 text-[0.6875rem] font-semibold tracking-[0.14em] uppercase">
          {product.subtitle}
        </p>
        <h3 className="font-display text-[1.0625rem] leading-snug font-medium sm:text-lg">
          {/* Stretched link: the whole tile is clickable, with one accessible name. */}
          <Link to={href} className="after:absolute after:inset-0 after:content-['']">
            {product.title}
          </Link>
        </h3>

        {reviewCount > 0 && <Rating value={rating} reviewCount={reviewCount} size="sm" />}

        <div className="mt-auto flex items-end justify-between gap-2 pt-3 sm:gap-3">
          <p className="flex min-w-0 flex-col sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-2">
            <span className="text-sm font-semibold sm:text-[0.9375rem]">
              {isPriced ? formatCurrency(product.price) : t('product.priceSoon')}
            </span>
            {product.compareAtPrice && (
              <span className="text-content-subtle text-xs">
                {t('product.value', { price: formatCurrency(product.compareAtPrice) })}
              </span>
            )}
          </p>

          {!isPriced ? null : hasVariants ? (
            <Link to={href} className={PILL}>
              {t('product.select')}
            </Link>
          ) : (
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => addItem(product, { qty: 1, size: onlySize })}
              aria-label={t('product.addToCartLabel', { title: product.title })}
              className={PILL}
            >
              {isOutOfStock ? t('product.soldOut') : t('product.add')}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
