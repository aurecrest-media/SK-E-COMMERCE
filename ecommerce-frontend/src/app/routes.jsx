import { lazy } from 'react';
import { Navigate } from 'react-router-dom';
import { RootLayout } from '@/components/layout/RootLayout';
import { AdminLayout } from '@/features/admin';
import { ProtectedRoute } from '@/features/auth';
import { ROUTES, SHOW_STORE_FINDER } from '@/lib/constants';
import { REVIEW_TEST_MODE } from '@/lib/reviewTestMode';
import { RouteError } from './RouteError';

/**
 * Route-level code splitting. Each page is its own chunk, so the landing route
 * never ships the checkout flow. Pages use default exports purely so they can
 * be lazy-loaded like this.
 */
const HomePage = lazy(() => import('@/pages/HomePage'));
const ShopPage = lazy(() => import('@/pages/ShopPage'));
const ProductDetailPage = lazy(() => import('@/pages/ProductDetailPage'));
const CartPage = lazy(() => import('@/pages/CartPage'));
const WishlistPage = lazy(() => import('@/pages/WishlistPage'));
const AboutPage = lazy(() => import('@/pages/AboutPage'));
const StoresPage = lazy(() => import('@/pages/StoresPage'));
const ContactPage = lazy(() => import('@/pages/ContactPage'));
const SignInPage = lazy(() => import('@/pages/SignInPage'));
const SignUpPage = lazy(() => import('@/pages/SignUpPage'));
const CheckoutLayout = lazy(() => import('@/pages/CheckoutLayout'));
const OrdersPage = lazy(() => import('@/pages/OrdersPage'));
const OrderConfirmationPage = lazy(() => import('@/pages/OrderConfirmationPage'));
const CollectionPage = lazy(() => import('@/pages/CollectionPage'));
const GiftGuidePage = lazy(() => import('@/pages/GiftGuidePage'));
const ArganLandingPage = lazy(() => import('@/pages/ArganLandingPage'));
const QuizPage = lazy(() => import('@/pages/QuizPage'));
const JournalPage = lazy(() => import('@/pages/JournalPage'));
const JournalPostPage = lazy(() => import('@/pages/JournalPostPage'));
const PolicyPage = lazy(() => import('@/pages/PolicyPage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));
const AdminOrdersPage = lazy(() => import('@/pages/admin/AdminOrdersPage'));
const AdminOrderPage = lazy(() => import('@/pages/admin/AdminOrderPage'));
const AdminCustomersPage = lazy(() => import('@/pages/admin/AdminCustomersPage'));
const AdminMessagesPage = lazy(() => import('@/pages/admin/AdminMessagesPage'));
const AdminProductsPage = lazy(() => import('@/pages/admin/AdminProductsPage'));
const AdminReviewsPage = lazy(() => import('@/pages/admin/AdminReviewsPage'));
const ReviewTestPage = lazy(() => import('@/pages/admin/ReviewTestPage'));
const AdminAnalyticsPage = lazy(() => import('@/pages/admin/AdminAnalyticsPage'));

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
