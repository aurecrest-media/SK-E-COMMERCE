import { useCallback, useMemo } from 'react';
import { useAsync } from '@/hooks/useAsync';
import { usePageMeta } from '@/hooks/usePageMeta';
import { organizationLd, websiteLd } from '@/lib/seo';
import { getProducts, getSiteContent } from '@/services/productService';
import {
  BenefitsStrip,
  BrandStory,
  FeaturedProducts,
  Hero,
  HolidayPair,
  OfferMarquee,
  SectionHeader,
  ShopByCategory,
  ShopTheLook,
  WideVideo,
} from '@/features/marketing';
import { RouteFallback } from '@/components/layout/RouteFallback';
import { ErrorPanel } from '@/components/ui/ErrorPanel';
import { Container } from '@/components/layout/Container';
import {
  CONTACT,
  FREE_SHIPPING_THRESHOLD,
  SHOW_STORE_FINDER,
  SOCIAL_LINKS,
  productPath,
} from '@/lib/constants';
import { discountPercent, formatCurrency } from '@/lib/formatCurrency';
import { useT } from '@/features/i18n';
import { StoresBand } from '@/features/stores';
import { JournalSection } from '@/features/journal';

const FEATURED_COUNT = 8;

/**
 * The homepage: SK Envision's own rotating photos, the offer ticker, gifts,
 * the brand story, the holiday sets, categories and the journal.
 */
export default function HomePage() {
  const { t, language } = useT();
  const fetchContent = useCallback(() => getSiteContent(language), [language]);
  const fetchProducts = useCallback(() => getProducts(language), [language]);

  const content = useAsync(fetchContent);
  const products = useAsync(fetchProducts);

  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  usePageMeta({
    path: '/',
    jsonLd: [
      organizationLd(origin, {
        phone: CONTACT.PHONE,
        email: CONTACT.EMAIL,
        sameAs: SOCIAL_LINKS.map((link) => link.href),
      }),
      websiteLd(origin),
    ],
  });

  // Best sellers first, then the biggest absolute savings.
  const featured = useMemo(() => {
    if (!products.data) return [];
    return [...products.data]
      .sort(
        (a, b) =>
          Number(b.isBestSeller) - Number(a.isBestSeller) ||
          (b.compareAtPrice ?? b.price) - b.price - ((a.compareAtPrice ?? a.price) - a.price),
      )
      .slice(0, FEATURED_COUNT);
  }, [products.data]);

  // The biggest saving across the sets, so the copy never overstates it.
  const maxSetSavings = Math.max(
    0,
    ...(products.data ?? [])
      .filter((product) => product.categories.includes('packages'))
      .map((product) => discountPercent(product.price, product.compareAtPrice)),
  );

  if (content.loading) return <RouteFallback />;

  if (content.error || !content.data) {
    return (
      <Container className="py-20">
        <ErrorPanel title={t('home.loadError')} error={content.error} onRetry={content.refetch} />
      </Container>
    );
  }

  const site = content.data;
  const marquee = [
    t('home.marquee.welcome'),
    t('announcements.freeShipping', {
      amount: formatCurrency(FREE_SHIPPING_THRESHOLD, { compact: true }),
    }),
    maxSetSavings > 0 && t('home.marquee.sets', { percent: maxSetSavings }),
    t('home.marquee.limited'),
  ].filter(Boolean);

  return (
    <>
      <Hero />
      <OfferMarquee messages={marquee} />

      <FeaturedProducts
        products={featured}
        isLoading={products.loading}
        error={products.error}
        onRetry={products.refetch}
      />

      {/* Leslie's argan routine video (Dec 2026), right after the bestsellers. */}
      <Container as="section" width="wide" aria-labelledby="routine-video-heading" className="pb-16 lg:pb-20">
        <SectionHeader
          id="routine-video-heading"
          eyebrow={t('home.video.eyebrow')}
          title={t('home.video.title')}
          link={{ to: productPath('argan-shampoo-conditioner'), label: t('home.video.link') }}
        />
        <WideVideo
          src="/videos/shampoo-routine.mp4"
          poster="/videos/shampoo-routine-poster.jpg"
          label={t('home.video.label')}
        />
      </Container>

      <HolidayPair maxSavings={maxSetSavings} />
      <ShopTheLook products={products.data ?? []} />
      {/* Leslie's brand intro (Dec 2026): a silent loop. Phones get a square crop
          of the logo so it fills the screen width. */}
      <Container width="wide" className="pb-4">
        <WideVideo
          src="/videos/brand-intro.mp4"
          poster="/videos/brand-intro-poster.jpg"
          phone={{
            src: '/videos/brand-intro-square.mp4',
            poster: '/videos/brand-intro-square-poster.jpg',
            ratio: 'aspect-square',
          }}
          decorative
        />
      </Container>

      {/* John, Dec 11: the brand story sits between the gift cards and the categories. */}
      <BrandStory />
      <ShopByCategory />
      <JournalSection />
      {SHOW_STORE_FINDER && <StoresBand />}
      <BenefitsStrip benefits={site.benefits} />
    </>
  );
}
