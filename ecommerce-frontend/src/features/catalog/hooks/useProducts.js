import { useCallback, useMemo } from 'react';
import { useAsync } from '@/hooks/useAsync';
import { useLiveReviews } from '@/hooks/useLiveReviews';
import { PAGE_SIZE } from '@/lib/constants';
import { filterProducts, paginate, sortProducts } from '@/lib/filterProducts';
import { withLiveRating } from '@/lib/liveRating';
import { getProducts } from '@/services/productService';
import { useProductFilters } from './useProductFilters';
import { useT } from '@/features/i18n';

/**
 * Fetches the catalog once, then derives the visible page from the URL filters.
 *
 * @returns {{items: object[], page: number, pageCount: number, total: number,
 *            catalogSize: number, loading: boolean, error: Error|null, refetch: () => void}}
 */
export function useProducts() {
  const { language } = useT();
  const fetchProducts = useCallback(() => getProducts(language), [language]);
  const { data, loading, error, refetch } = useAsync(fetchProducts);
  const { filters } = useProductFilters();
  const live = useLiveReviews();

  // Memoised deliberately: this filters, then copies and sorts the whole
  // catalog. Without it the work repeats on every unrelated re-render of the
  // listing page (search input keystrokes, drawer open/close).
  const result = useMemo(() => {
    if (!data) return { items: [], page: 1, pageCount: 1, total: 0 };
    const rated = data.map((product) => withLiveRating(product, live));
    const matched = filterProducts(rated, filters);
    const ordered = sortProducts(matched, filters.sort);
    return paginate(ordered, filters.page, PAGE_SIZE);
  }, [data, filters, live]);

  return {
    ...result,
    catalogSize: data?.length ?? 0,
    loading,
    error,
    refetch,
  };
}
