import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiCheckCircle, FiShoppingBag } from 'react-icons/fi';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Rating } from '@/components/ui/Rating';
import { useT } from '@/features/i18n';
import { useHydrated } from '@/hooks/useHydrated';
import { useLiveReviews } from '@/hooks/useLiveReviews';
import { productPath, QUERY_KEYS } from '@/lib/constants';
import { withLiveRating } from '@/lib/liveRating';
import PRODUCTS from '@/data/products.json';
import REVIEWS from '@/data/reviews.json';
import { ReviewForm } from './ReviewForm';

const PAGE = 6;

/**
 * Listings that share an item with another listing, so a shopper can read
 * what people said about that item wherever it is sold (John, Dec 11). Each
 * shared review is labelled with the product it was written for and never
 * counts toward this listing's own stars or review count.
 * Dark Spot Beauty Package = dark spot cream, collagen cream and eye cream.
 */
const SHARED_REVIEWS = {
  2621: ['2628'], // shampoo on its own: the shampoo & conditioner duo
  26: ['2628'], // conditioner on its own: the duo
  2628: ['26'], // duo: the conditioner on its own
  9001: ['2628', '26', '28'], // repair package: duo, conditioner, hair mask
  9002: ['2628', '26', '1773'], // color package: duo, conditioner, color shampoo
  5091: ['1958', '1550', '2394'], // dark spot set: its three creams
};

/**
 * Reviews approved in /admin > Reviews, then the customer reviews moved over
 * from the old WordPress store, in each reviewer's original words with their
 * original stars and date. Of the old ones, duplicates,
 * copied marketplace text, other brands' reviews and medical claims were left
 * out when they were moved (Nov 2026). "Verified buyer" only where the old
 * store marked the review verified.
 *
 * No note on where the reviews came from (John, Dec 15); each review from
 * another listing keeps its "Review of" label, which is the disclosure.
 *
 * With `canWrite`, shoppers can add one: the button, or a link ending in
 * ?review=1 (the review emails), opens the form.
 *
 * @param {{ productId: string, products?: object[], canWrite?: boolean }} props
 */
export function ProductReviews({ productId, products = [], canWrite = false }) {
  const { t, language } = useT();
  const [shown, setShown] = useState(PAGE);
  const [params, setParams] = useSearchParams();
  const isHydrated = useHydrated();
  const live = useLiveReviews();
  const reviewsOf = (id) =>
    [...(live[id] ?? []), ...(REVIEWS[id] ?? [])].sort((a, b) => b.date.localeCompare(a.date));
  const own = reviewsOf(productId);
  const shared = (SHARED_REVIEWS[productId] ?? []).flatMap((sourceId) =>
    reviewsOf(sourceId).map((review) => ({ ...review, sourceId })),
  );
  const reviews = [...own, ...shared];
  if (!reviews.length && !canWrite) return null;

  const setIsWriting = (isWriting) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (isWriting) next.set(QUERY_KEYS.REVIEW, '1');
        else next.delete(QUERY_KEYS.REVIEW);
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  };

  // Translated titles when the catalog has loaded, English ones until then, so a
  // shared review is never shown without the product it was written for.
  const byId = new Map([...PRODUCTS, ...products].map((product) => [product.id, product]));
  const product = byId.get(productId);
  // The same sum the stars beside the product name use.
  const rated = withLiveRating(product, live);
  const formatDate = (iso) =>
    new Intl.DateTimeFormat(language, { year: 'numeric', month: 'long', day: 'numeric' }).format(
      new Date(`${iso}T12:00:00Z`),
    );

  return (
    <section aria-labelledby="product-reviews" className="border-border mb-16 border-t pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h2 id="product-reviews" className="font-display text-display-sm">
            {t('product.reviewsTitle')}
          </h2>
          {rated?.reviewCount > 0 && (
            <Rating value={rated.rating} reviewCount={rated.reviewCount} size="md" />
          )}
          {!reviews.length && (
            <p className="text-content-muted text-sm">{t('product.reviewsNone')}</p>
          )}
        </div>
        {canWrite && (
          <Button variant="outline" onClick={() => setIsWriting(true)}>
            {t('product.reviewWrite')}
          </Button>
        )}
      </div>

      <ul className="mt-8 grid gap-x-10 gap-y-8 md:grid-cols-2">
        {reviews.slice(0, shown).map((review) => {
          const source = review.sourceId && byId.get(review.sourceId);
          return (
            <li
              key={`${review.sourceId ?? productId}-${review.id}`}
              className="border-border space-y-2 border-b pb-8"
            >
              <Rating value={review.rating} />
              {source && (
                <p className="text-gold-600 text-[0.6875rem] font-semibold tracking-[0.14em] uppercase">
                  {t('product.reviewOf')}{' '}
                  <Link to={productPath(source.slug)} className="underline underline-offset-4">
                    {source.title}
                  </Link>
                </p>
              )}
              <p className="text-content-muted leading-relaxed whitespace-pre-line">
                {review.text}
              </p>
              <p className="text-content-subtle flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span className="text-content font-medium">{review.name}</span>
                {review.verified && (
                  <span className="text-brand-700 inline-flex items-center gap-1">
                    <FiCheckCircle aria-hidden="true" className="size-3.5" />
                    {t('product.reviewVerified')}
                  </span>
                )}
                {review.source === 'store' && (
                  <span className="inline-flex items-center gap-1">
                    <FiShoppingBag aria-hidden="true" className="size-3.5" />
                    {t('product.reviewInStore')}
                  </span>
                )}
                <time dateTime={review.date}>{formatDate(review.date)}</time>
              </p>
            </li>
          );
        })}
      </ul>

      {shown < reviews.length && (
        <div className="mt-8 flex justify-center">
          <Button variant="outline" onClick={() => setShown((count) => count + PAGE)}>
            {t('product.reviewsMore')}
          </Button>
        </div>
      )}

      {canWrite && (
        <Modal
          isOpen={isHydrated && params.has(QUERY_KEYS.REVIEW)}
          onClose={() => setIsWriting(false)}
          title={t('product.reviewWrite')}
          titleId="write-review"
          description={product?.title}
        >
          <ReviewForm productId={productId} onDone={() => setIsWriting(false)} />
        </Modal>
      )}
    </section>
  );
}
