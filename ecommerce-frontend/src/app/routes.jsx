import { lazy } from 'react';
import { Navigate } from 'react-router-dom';
import { RootLayout } from '@/components/layout/RootLayout';
import { AdminLayout } from '@/features/admin';
import { ProtectedRoute } from '@/features/auth';
import { ROUTES, SHOW_STORE_FINDER } from '@/lib/constants';
import { REVIEW_TEST_MODE } from '@/lib/reviewTestMode';
import { RouteError } from './RouteError';

/**
 * React.lazy for a page. After a new deploy, a tab opened on the old build asks
 * for page files that no longer exist; main.jsx then reloads the page and the
 * import resolves with nothing. Waiting here (instead of handing React an empty
 * module) keeps the loading skeleton on screen until the reload lands, so the
 * shopper never sees the "This route failed to load" error flash.
 *
 * @param {() => Promise<{default: import('react').ComponentType}>} load
 */
const lazyPage = (load) =>
  lazy(() => load().then((module) => module ?? new Promise(() => {})));

/**
 * Route-level code splitting. Each page is its own chunk, so the landing route
 * never ships the checkout flow. Pages use default exports purely so they can
 * be lazy-loaded like this.
 */
const HomePage = lazyPage(() => import('@/pages/HomePage'));
const ShopPage = lazyPage(() => import('@/pages/ShopPage'));
const ProductDetailPage = lazyPage(() => import('@/pages/ProductDetailPage'));
const CartPage = lazyPage(() => import('@/pages/CartPage'));
const WishlistPage = lazyPage(() => import('@/pages/WishlistPage'));
const AboutPage = lazyPage(() => import('@/pages/AboutPage'));
const StoresPage = lazyPage(() => import('@/pages/StoresPage'));
const ContactPage = lazyPage(() => import('@/pages/ContactPage'));
const SignInPage = lazyPage(() => import('@/pages/SignInPage'));
const SignUpPage = lazyPage(() => import('@/pages/SignUpPage'));
const CheckoutLayout = lazyPage(() => import('@/pages/CheckoutLayout'));
const OrdersPage = lazyPage(() => import('@/pages/OrdersPage'));
const OrderConfirmationPage = lazyPage(() => import('@/pages/OrderConfirmationPage'));
const CollectionPage = lazyPage(() => import('@/pages/CollectionPage'));
const GiftGuidePage = lazyPage(() => import('@/pages/GiftGuidePage'));
const ArganLandingPage = lazyPage(() => import('@/pages/ArganLandingPage'));
const QuizPage = lazyPage(() => import('@/pages/QuizPage'));
const JournalPage = lazyPage(() => import('@/pages/JournalPage'));
const JournalPostPage = lazyPage(() => import('@/pages/JournalPostPage'));
const PolicyPage = lazyPage(() => import('@/pages/PolicyPage'));
const NotFoundPage = lazyPage(() => import('@/pages/NotFoundPage'));
const AdminOrdersPage = lazyPage(() => import('@/pages/admin/AdminOrdersPage'));
const AdminOrderPage = lazyPage(() => import('@/pages/admin/AdminOrderPage'));
const AdminCustomersPage = lazyPage(() => import('@/pages/admin/AdminCustomersPage'));
const AdminMessagesPage = lazyPage(() => import('@/pages/admin/AdminMessagesPage'));
const AdminProductsPage = lazyPage(() => import('@/pages/admin/AdminProductsPage'));
const AdminReviewsPage = lazyPage(() => import('@/pages/admin/AdminReviewsPage'));
const ReviewTestPage = lazyPage(() => import('@/pages/admin/ReviewTestPage'));
const AdminAnalyticsPage = lazyPage(() => import('@/pages/admin/AdminAnalyticsPage'));

/**
 * Shared by the browser router (router.jsx) and build-time rendering
 * (entry-server.jsx), so both render exactly the same tree.
 */
export const routes = [
  {
    path: ROUTES.HOME,
    element: <RootLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'shop', element: <ShopPage /> },
      { path: 'shop/:slug', element: <ProductDetailPage /> },
      { path: 'collections/:slug', element: <CollectionPage /> },
      { path: 'gift-guide', element: <GiftGuidePage /> },
      // Creator video landing page; not in the menus, noindex (Dec 15).
      { path: 'argan', element: <ArganLandingPage /> },
      { path: 'quiz/:quizId', element: <QuizPage /> },
      { path: 'journal', element: <JournalPage /> },
      { path: 'journal/:slug', element: <JournalPostPage /> },
      { path: 'cart', element: <CartPage /> },
      { path: 'wishlist', element: <WishlistPage /> },
      { path: 'about', element: <AboutPage /> },
      ...(SHOW_STORE_FINDER ? [{ path: 'stores', element: <StoresPage /> }] : []),
      { path: 'contact', element: <ContactPage /> },
      { path: 'shipping', element: <PolicyPage slug="shipping" /> },
      { path: 'returns', element: <PolicyPage slug="returns" /> },
      { path: 'privacy', element: <PolicyPage slug="privacy" /> },
      { path: 'terms', element: <PolicyPage slug="terms" /> },
      { path: 'accessibility', element: <PolicyPage slug="accessibility" /> },
      { path: 'sign-in', element: <SignInPage /> },
      { path: 'sign-up', element: <SignUpPage /> },

      // Guest checkout: hitting Checkout goes straight to the shipping address
      // rather than bouncing through sign-in. Signing in is an optional
      // convenience, not a gate on buying something.
      {
        path: 'checkout',
        children: [
          { index: true, element: <Navigate to="shipping" replace /> },
          // One element for all three steps: the layout owns the form state
          // and renders the step named in the URL, which keeps the whole flow
          // in a single chunk and the data in one place.
          { path: ':step', element: <CheckoutLayout /> },
        ],
      },
      // A guest must be able to see the confirmation for the order they just
      // placed, so only the history *list* is behind auth.
      { path: 'orders/:orderId', element: <OrderConfirmationPage /> },

      {
        element: <ProtectedRoute />,
        children: [{ path: 'orders', element: <OrdersPage /> }],
      },

      { path: '*', element: <NotFoundPage /> },
    ],
  },

  // Test links only: approve test reviews without an admin account.
  ...(REVIEW_TEST_MODE
    ? [
        {
          path: ROUTES.ADMIN_REVIEWS_TEST,
          element: <ReviewTestPage />,
          errorElement: <RouteError />,
        },
      ]
    : []),

  // Private admin area for packing and shipping orders. Signing in is checked
  // here; who is an admin is checked by every /api/admin call (ADMIN_EMAILS).
  {
    path: ROUTES.ADMIN,
    element: <ProtectedRoute />,
    errorElement: <RouteError />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          { index: true, element: <Navigate to="orders" replace /> },
          { path: 'orders', element: <AdminOrdersPage /> },
          { path: 'orders/:number', element: <AdminOrderPage /> },
          { path: 'messages', element: <AdminMessagesPage /> },
          { path: 'customers', element: <AdminCustomersPage /> },
          { path: 'products', element: <AdminProductsPage /> },
          { path: 'reviews', element: <AdminReviewsPage /> },
          { path: 'analytics', element: <AdminAnalyticsPage /> },
        ],
      },
    ],
  },
];
