/**
 * Test links only. On a Vercel preview build the review form and the approval
 * page keep everything in the visitor's own browser, so they can be tried
 * without touching the live store's database. Off in every production build,
 * and off on the live domain whatever the build says.
 */
export const REVIEW_TEST_MODE =
  import.meta.env.VITE_REVIEW_TEST_MODE === '1' &&
  typeof window !== 'undefined' &&
  !/(^|\.)skenvisiontime\.com$/i.test(window.location.hostname);
