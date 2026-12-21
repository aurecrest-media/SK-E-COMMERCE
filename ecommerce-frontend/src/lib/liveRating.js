/**
 * Adds a product's newly approved reviews to the stars and count it already
 * has from src/data/reviews.json. Safe to call twice on the same product.
 *
 * @template {{id: string, rating: number, reviewCount: number}|null|undefined} T
 * @param {T} product
 * @param {Record<string, {rating: number}[]>} live approved reviews by product id
 * @returns {T}
 */
export function withLiveRating(product, live) {
  const added = product && !product.hasLiveRating ? live[product.id] : null;
  if (!added?.length) return product;
  const reviewCount = product.reviewCount + added.length;
  const stars =
    product.rating * product.reviewCount + added.reduce((sum, review) => sum + review.rating, 0);
  return {
    ...product,
    rating: Math.round((stars / reviewCount) * 10) / 10,
    reviewCount,
    hasLiveRating: true,
  };
}
