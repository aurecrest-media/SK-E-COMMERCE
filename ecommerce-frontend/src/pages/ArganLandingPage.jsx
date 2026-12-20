import { useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiCheck } from 'react-icons/fi';
import { Button } from '@/components/ui/Button';
import { Image } from '@/components/ui/Image';
import { Skeleton } from '@/components/ui/Skeleton';
import { Container } from '@/components/layout/Container';
import { useAsync } from '@/hooks/useAsync';
import { usePageMeta } from '@/hooks/usePageMeta';
import { FREE_SHIPPING_THRESHOLD, ROUTES, SHIPPING_FLAT_RATE } from '@/lib/constants';
import { formatCurrency } from '@/lib/formatCurrency';
import { trackViewedProduct } from '@/lib/klaviyo';
import { statsProductView } from '@/lib/siteStats';
import { adViewItem } from '@/lib/adTags';
import { getProducts } from '@/services/productService';
import { useCart } from '@/features/cart';
import { ProductReviews } from '@/features/catalog';
import { useT } from '@/features/i18n';

const PACKAGE_SLUG = 'argan-repair-package';
/** The three products in the package, in the order you use them. */
const INCLUDED = [
  { slug: 'argan-shampoo', image: 'argan-shampoo-0' },
  { slug: 'argan-conditioner', image: 'argan-conditioner-0' },
  { slug: 'repair-hair-mask', image: 'repair-hair-mask-0' },
];

/**
 * The creator video at the top (vertical, 9:16). Leave null to show the
 * package photo; set { src, poster } once Leslie's or Scott's video is in
 * /public/video (the frame turns 9:16 for it), e.g. { src: '/video/argan-ugc.mp4', poster: '/video/argan-ugc.jpg' }.
 */
const HERO_VIDEO = null;

/**
 * Landing page for creator (UGC) videos: skenvisiontime.com/argan.
 * Phone first, one product, one action. Kept out of the menus and out of
 * search (noindex) until it is approved. The utm_* tags on the link are kept
 * by RootLayout and saved with the order (see src/lib/attribution.js).
 */
export default function ArganLandingPage() {
  const { t, language } = useT();
  const navigate = useNavigate();
  const { items, addItem, closeDrawer } = useCart();
  const fetchCatalog = useCallback(() => getProducts(language), [language]);
  const { data: catalog, loading } = useAsync(fetchCatalog);

  const product = catalog?.find((p) => p.slug === PACKAGE_SLUG);
  const isSoldOut = product ? product.stock <= 0 : false;

  usePageMeta({
    title: product?.title ?? t('landing.argan.eyebrow'),
    description: t('landing.argan.subtitle'),
    path: '/argan',
    image: `/og/${PACKAGE_SLUG}.jpg`,
    noindex: true,
  });

  const productId = product?.id;
  useEffect(() => {
    if (!productId) return;
    trackViewedProduct({ id: productId });
    adViewItem({ id: productId });
    statsProductView(productId);
  }, [productId]);

  const buyNow = () => {
    if (!product || isSoldOut) return;
    if (!items.some((item) => item.productId === product.id)) addItem(product, { qty: 1 });
    closeDrawer();
    navigate(ROUTES.CHECKOUT);
  };
  const addToBag = () => product && !isSoldOut && addItem(product, { qty: 1 });

  const amount = formatCurrency(FREE_SHIPPING_THRESHOLD, { compact: true });
  const price = product ? formatCurrency(product.price) : null;

  const buyButtons = (className) => (
    <div className={className}>
      <Button size="lg" isFullWidth onClick={buyNow} disabled={!product || isSoldOut}>
        {isSoldOut ? t('landing.argan.soldOut') : t('landing.argan.buyNow')}
      </Button>
      {!isSoldOut && (
        <Button
          size="lg"
          variant="secondary"
          isFullWidth
          onClick={addToBag}
          disabled={!product}
          className="mt-3"
        >
          {t('landing.argan.addToBag')}
        </Button>
      )}
    </div>
  );

  return (
    <div className="pb-24 lg:pb-0">
      {/* Video (or the package photo) first, then the offer. */}
      <Container width="wide" className="pt-6 pb-14 lg:pt-12 lg:pb-20">
        <div className="mx-auto grid max-w-5xl items-center gap-8 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)] md:gap-14">
          <div className="rounded-panel bg-surface-raised shadow-lifted mx-auto w-full max-w-[18rem] overflow-hidden sm:max-w-xs md:max-w-sm">
            {HERO_VIDEO ? (
              <video
                src={HERO_VIDEO.src}
                poster={HERO_VIDEO.poster}
                className="aspect-[9/16] w-full object-cover"
                autoPlay
                muted
                loop
                playsInline
                controls
              />
            ) : (
              <Image
                name="holiday-hair-roses"
                alt={t('landing.argan.mediaAlt')}
                sizes="(min-width: 768px) 24rem, 90vw"
                ratio="aspect-[4/5]"
                priority
              />
            )}
          </div>

          <div className="text-center md:text-left">
            <p className="text-gold-600 text-[0.6875rem] font-semibold tracking-[0.2em] uppercase">
              {t('landing.argan.eyebrow')}
            </p>
            <h1 className="font-display mt-3 text-4xl leading-tight tracking-tight sm:text-5xl">
              {t('landing.argan.title')}
            </h1>
            <p className="text-content-muted mt-4 text-base sm:text-lg">
              {t('landing.argan.subtitle')}
            </p>

            <div className="mt-6">
              {loading || !price ? (
                <Skeleton className="mx-auto h-8 w-28 md:mx-0" />
              ) : (
                <p className="font-display text-3xl">{price}</p>
              )}
              <p className="text-content-subtle mt-1 text-xs">{t('landing.argan.priceNote')}</p>
            </div>

            {buyButtons('mx-auto mt-6 max-w-sm md:mx-0')}

            <ul className="text-content-muted mx-auto mt-6 max-w-sm space-y-2 text-left text-sm md:mx-0">
              {[
                t('landing.argan.trustShipping', { amount }),
                t('landing.argan.trustReturns'),
              ].map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <FiCheck aria-hidden="true" className="text-gold-600 mt-0.5 size-4 shrink-0" />
                  {line}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Container>

      {/* Why it works */}
      <section className="bg-surface-raised border-border border-y py-14 lg:py-20">
        <Container width="wide">
          <h2 className="font-display text-display-sm text-center">
            {t('landing.argan.benefitsTitle')}
          </h2>
          <ul className="mx-auto mt-10 grid max-w-5xl gap-8 md:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <li key={n} className="text-center">
                <span className="font-display text-gold-600 text-2xl">0{n}</span>
                <h3 className="font-display mt-2 text-xl">{t(`landing.argan.benefit${n}Title`)}</h3>
                <p className="text-content-muted mt-2 text-sm">
                  {t(`landing.argan.benefit${n}Body`)}
                </p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* What's included */}
      <Container width="wide" className="py-14 lg:py-20">
        <h2 className="font-display text-display-sm text-center">
          {t('landing.argan.includedTitle')}
        </h2>
        <ul className="mx-auto mt-10 grid max-w-4xl grid-cols-3 gap-3 sm:gap-8">
          {INCLUDED.map((item) => {
            const included = catalog?.find((p) => p.slug === item.slug);
            return (
              <li key={item.slug} className="text-center">
                <Image
                  name={item.image}
                  alt=""
                  sizes="(min-width: 640px) 16rem, 30vw"
                  ratio="aspect-square"
                  fit="contain"
                  isTransparent
                  className="rounded-card bg-surface-raised"
                />
                <p className="mt-3 text-sm font-medium sm:text-base">{included?.title ?? ''}</p>
              </li>
            );
          })}
        </ul>
      </Container>

      {/* How to use, beside a second photo */}
      <section className="bg-surface-raised border-border border-y">
        <Container width="wide" className="py-14 lg:py-20">
          <div className="mx-auto grid max-w-5xl items-center gap-10 md:grid-cols-2">
            <Image
              name="holiday-haircare-collection"
              alt={t('landing.argan.photoAlt')}
              sizes="(min-width: 768px) 32rem, 100vw"
              ratio="aspect-[4/3]"
              className="rounded-panel overflow-hidden"
            />
            <div>
              <h2 className="font-display text-display-sm">{t('landing.argan.howTitle')}</h2>
              <ol className="mt-6 space-y-5">
                {[1, 2, 3].map((n) => (
                  <li key={n} className="flex gap-4">
                    <span className="bg-gold-100 text-gold-700 grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold">
                      {n}
                    </span>
                    <p className="text-content-muted pt-1 text-sm sm:text-base">
                      {t(`landing.argan.step${n}`)}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </Container>
      </section>

      {/* Real reviews of the products in the package (labelled by product). */}
      <Container width="wide" className="pt-14">
        {product && <ProductReviews productId={product.id} products={catalog ?? []} />}
      </Container>

      {/* FAQ */}
      <Container width="narrow" className="pb-14">
        <h2 className="font-display text-display-sm text-center">{t('landing.argan.faqTitle')}</h2>
        <div className="border-border divide-border mt-8 divide-y border-y">
          {[1, 2, 3, 4, 5].map((n) => (
            <details key={n} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                {t(`landing.argan.faq${n}Q`)}
                <span
                  aria-hidden="true"
                  className="text-gold-600 text-xl transition-transform group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="text-content-muted mt-3 text-sm">
                {t(`landing.argan.faq${n}A`, {
                  rate: formatCurrency(SHIPPING_FLAT_RATE),
                  amount,
                })}
              </p>
            </details>
          ))}
        </div>
      </Container>

      {/* Last call */}
      <section className="bg-surface-inverse text-content-inverse py-14 text-center lg:py-20">
        <Container width="narrow">
          <h2 className="font-display text-display-sm">{t('landing.argan.ctaTitle')}</h2>
          {price && <p className="font-display mt-3 text-2xl">{price}</p>}
          <div className="mx-auto mt-6 max-w-sm">
            <Button
              size="lg"
              variant="secondary"
              isFullWidth
              onClick={buyNow}
              disabled={!product || isSoldOut}
            >
              {isSoldOut ? t('landing.argan.soldOut') : t('landing.argan.buyNow')}
            </Button>
          </div>
        </Container>
      </section>

      {/* Phones: price and Buy now stay in reach while scrolling. */}
      <div className="border-border bg-surface/95 fixed inset-x-0 bottom-0 z-30 border-t px-4 py-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-md items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{product?.title ?? ''}</p>
            <p className="text-content-muted text-sm">{price ?? ''}</p>
          </div>
          <Button size="md" onClick={buyNow} disabled={!product || isSoldOut}>
            {isSoldOut ? t('landing.argan.soldOut') : t('landing.argan.buyNow')}
          </Button>
        </div>
      </div>
    </div>
  );
}
