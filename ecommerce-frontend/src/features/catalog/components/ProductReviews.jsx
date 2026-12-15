import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiCheckCircle } from 'react-icons/fi';
import { Button } from '@/components/ui/Button';
import { Rating } from '@/components/ui/Rating';
import { useT } from '@/features/i18n';
import { productPath } from '@/lib/constants';
import PRODUCTS from '@/data/products.json';
import REVIEWS from '@/data/reviews.json';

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
 * Customer reviews moved over from the old WordPress store, in each
 * reviewer's original words with their original stars and date. Duplicates,
 * copied marketplace text, other brands' reviews and medical claims were left
 * out when they were moved (Nov 2026). "Verified buyer" only where the old
 * store marked the review verified.
 *
 * `hideNote` drops the line about where the reviews came from (the Argan
 * landing page, John's ask Dec 15); each shared review keeps its "Review of"
 * label either way.
 *
 * @param {{ productId: string, products?: object[], hideNote?: boolean }} props
 */
export function ProductReviews({ productId, products = [], hideNote = false }) {
  const { t, language } = useT();
  const [shown, setShown] = useState(PAGE);
  const own = REVIEWS[productId] ?? [];
  const shared = (SHARED_REVIEWS[productId] ?? []).flatMap((sourceId) =>
    (REVIEWS[sourceId] ?? []).map((review) => ({ ...review, sourceId })),
  );
  const reviews = [...own, ...shared];
  if (!reviews.length) return null;

  // Translated titles when the catalog has loaded, English ones until then, so a
  // shared review is never shown without the product it was written for.
  const byId = new Map([...PRODUCTS, ...products].map((product) => [product.id, product]));
  const average = own.length
    ? own.reduce((sum, review) => sum + review.rating, 0) / own.length
    : null;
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
          {average !== null && <Rating value={average} reviewCount={own.length} size="md" />}
        </div>
        {!hideNote && (
          <p className="text-content-subtle max-w-md text-sm">
            {t('product.reviewsSource')}
            {shared.length > 0 && ` ${t('product.reviewsShared')}`}
          </p>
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
    </section>
  );
}
