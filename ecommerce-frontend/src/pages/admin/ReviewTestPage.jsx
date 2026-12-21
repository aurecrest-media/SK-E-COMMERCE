import { Link } from 'react-router-dom';
import { ROUTES } from '@/lib/constants';
import AdminReviewsPage from './AdminReviewsPage';

/** The approval page on a test link, without signing in. Never in the live build. */
export default function ReviewTestPage() {
  return (
    <div className="bg-surface-sunken min-h-dvh">
      <p className="bg-gold-100 text-gold-700 px-4 py-3 text-center text-sm font-medium">
        Test link. Reviews here stay on this phone or computer and never reach the live store.{' '}
        <Link to={ROUTES.SHOP} className="font-semibold underline">
          Back to the shop
        </Link>
      </p>
      <main id="main" className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
        <AdminReviewsPage />
      </main>
    </div>
  );
}
