import { useEffect, useState } from 'react';
import { loadLiveReviews } from '@/services/reviewService';

const NONE = {};

/**
 * Approved reviews by product id. Empty on the first render, so the page
 * matches the server HTML, then filled once they have loaded.
 * @returns {Record<string, object[]>}
 */
export function useLiveReviews() {
  const [reviews, setReviews] = useState(NONE);
  useEffect(() => {
    let isCurrent = true;
    loadLiveReviews().then((loaded) => {
      if (isCurrent) setReviews(loaded);
    });
    return () => {
      isCurrent = false;
    };
  }, []);
  return reviews;
}
