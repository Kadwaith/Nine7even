import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { RouteAnalyticsTracker } from '@/components/common/RouteAnalyticsTracker';
import { ScrollToTop } from '@/components/common/ScrollToTop';
import { CartProvider } from '@/context/CartContext';
import { CatalogProvider } from '@/context/CatalogContext';
import { CustomerAuthProvider } from '@/context/CustomerAuthContext';
import { QuickViewProvider } from '@/context/QuickViewContext';
import { WishlistProvider } from '@/context/WishlistContext';
import { AdminLayout } from '@/layouts/AdminLayout';
import { StorefrontLayout } from '@/layouts/StorefrontLayout';
import { CollectionPage } from '@/pages/CollectionPage';
import { HomePage } from '@/pages/HomePage';
import { ProductDetailPage } from '@/pages/ProductDetailPage';

const AdminDashboardPage = lazy(() =>
  import('@/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const AdminProductsPage = lazy(() =>
  import('@/admin/AdminProductsPage').then((m) => ({ default: m.AdminProductsPage }))
);
const AdminCollectionsPage = lazy(() =>
  import('@/admin/AdminCollectionsPage').then((m) => ({ default: m.AdminCollectionsPage }))
);
const AdminInventoryPage = lazy(() =>
  import('@/admin/AdminInventoryPage').then((m) => ({ default: m.AdminInventoryPage }))
);
const AdminOrdersPage = lazy(() =>
  import('@/admin/AdminOrdersPage').then((m) => ({ default: m.AdminOrdersPage }))
);
const AdminStorefrontPage = lazy(() =>
  import('@/admin/AdminStorefrontPage').then((m) => ({ default: m.AdminStorefrontPage }))
);
const AdminTestimonialsPage = lazy(() =>
  import('@/admin/AdminTestimonialsPage').then((m) => ({ default: m.AdminTestimonialsPage }))
);
const AdminCommunityPage = lazy(() =>
  import('@/admin/AdminCommunityPage').then((m) => ({ default: m.AdminCommunityPage }))
);
const AdminFinancePage = lazy(() =>
  import('@/admin/AdminFinancePage').then((m) => ({ default: m.AdminFinancePage }))
);

const CartPage = lazy(() => import('@/pages/CartPage').then((m) => ({ default: m.CartPage })));
const CheckoutPage = lazy(() =>
  import('@/pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage }))
);
const ContactPage = lazy(() =>
  import('@/pages/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const InfoPage = lazy(() => import('@/pages/InfoPage').then((m) => ({ default: m.InfoPage })));
const NotFoundPage = lazy(() =>
  import('@/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);
const OrderConfirmationPage = lazy(() =>
  import('@/pages/OrderConfirmationPage').then((m) => ({ default: m.OrderConfirmationPage }))
);
const SearchPage = lazy(() =>
  import('@/pages/SearchPage').then((m) => ({ default: m.SearchPage }))
);
const SizeGuidePage = lazy(() =>
  import('@/pages/SizeGuidePage').then((m) => ({ default: m.SizeGuidePage }))
);
const TrackOrderPage = lazy(() =>
  import('@/pages/TrackOrderPage').then((m) => ({ default: m.TrackOrderPage }))
);
const WishlistPage = lazy(() =>
  import('@/pages/WishlistPage').then((m) => ({ default: m.WishlistPage }))
);
const AccountPage = lazy(() =>
  import('@/pages/AccountPage').then((m) => ({ default: m.AccountPage }))
);
const AuthCallbackPage = lazy(() =>
  import('@/pages/AuthCallbackPage').then((m) => ({ default: m.AuthCallbackPage }))
);
const CollectivePage = lazy(() =>
  import('@/pages/CollectivePage').then((m) => ({ default: m.CollectivePage }))
);
const CommunityPage = lazy(() =>
  import('@/pages/CommunityPage').then((m) => ({ default: m.CommunityPage }))
);
const BrandStoryPage = lazy(() =>
  import('@/pages/BrandStoryPage').then((m) => ({ default: m.BrandStoryPage }))
);
const FaqPage = lazy(() => import('@/pages/FaqPage').then((m) => ({ default: m.FaqPage })));
const CreatorPortalPage = lazy(() =>
  import('@/pages/CreatorPortalPage').then((m) => ({ default: m.CreatorPortalPage }))
);
const CreatorPublicProfilePage = lazy(() =>
  import('@/pages/CreatorPublicProfilePage').then((m) => ({
    default: m.CreatorPublicProfilePage,
  }))
);

function RouteFallback() {
  return (
    <div className="mx-auto flex max-w-360 items-center justify-center px-6 py-24 text-xs tracking-[0.2em] uppercase text-brand-muted">
      Loading...
    </div>
  );
}

export function App() {
  return (
    <CatalogProvider>
      <CustomerAuthProvider>
        <CartProvider>
          <WishlistProvider>
            <BrowserRouter>
              <QuickViewProvider>
                <ScrollToTop />
                <RouteAnalyticsTracker />
                <Suspense fallback={<RouteFallback />}>
                  <Routes>
                    <Route element={<StorefrontLayout />}>
                      <Route path="/" element={<HomePage />} />
                      <Route path="/shop" element={<CollectionPage />} />
                      <Route path="/products" element={<CollectionPage />} />
                      <Route path="/collections/:slug" element={<CollectionPage />} />
                      <Route path="/products/:slug" element={<ProductDetailPage />} />
                      <Route path="/search" element={<SearchPage />} />
                      <Route path="/wishlist" element={<WishlistPage />} />
                      <Route path="/account" element={<AccountPage />} />
                      <Route path="/auth/callback" element={<AuthCallbackPage />} />
                      <Route path="/collective" element={<CollectivePage />} />
                      <Route path="/community" element={<CommunityPage />} />
                      <Route path="/brand-story" element={<BrandStoryPage />} />
                      <Route path="/faq" element={<FaqPage />} />
                      <Route path="/collective/creator" element={<CreatorPortalPage />} />
                      <Route
                        path="/collective/creators/:handle"
                        element={<CreatorPublicProfilePage />}
                      />
                      <Route path="/cart" element={<CartPage />} />
                      <Route path="/checkout" element={<CheckoutPage />} />
                      <Route
                        path="/order-confirmation/:orderNumber"
                        element={<OrderConfirmationPage />}
                      />
                      <Route path="/size-guide" element={<SizeGuidePage />} />
                      <Route path="/track-order" element={<TrackOrderPage />} />
                      <Route path="/about" element={<BrandStoryPage />} />
                      <Route path="/contact" element={<ContactPage />} />
                      <Route
                        path="/shipping-delivery"
                        element={
                          <InfoPage
                            title="Shipping & Delivery"
                            eyebrow="Logistics"
                            canonicalPath="/shipping-delivery"
                            body="Standard studio orders dispatch within 2–3 business days across India with real-time courier tracking once shipped."
                          />
                        }
                      />
                      <Route
                        path="/returns-exchanges"
                        element={
                          <InfoPage
                            title="Returns & Exchanges"
                            eyebrow="Care & Policy"
                            canonicalPath="/returns-exchanges"
                            body="7-day exchange window for unworn garments with original NINE7EVEN® tags and packaging intact."
                          />
                        }
                      />
                      <Route
                        path="/privacy-policy"
                        element={
                          <InfoPage
                            title="Privacy Policy"
                            eyebrow="Legal"
                            canonicalPath="/privacy-policy"
                            body="NINE7EVEN® respects customer privacy. Personal profile details, saved addresses, and analytics consent choices remain strictly protected."
                          />
                        }
                      />
                      <Route
                        path="/terms-of-use"
                        element={
                          <InfoPage
                            title="Terms of Use"
                            eyebrow="Legal"
                            canonicalPath="/terms-of-use"
                            body="Terms governing purchases, pricing, sizing, intellectual property, and support on NINE7EVEN®."
                          />
                        }
                      />
                      <Route path="*" element={<NotFoundPage />} />
                    </Route>

                    <Route path="/admin" element={<AdminLayout />}>
                      <Route index element={<AdminDashboardPage />} />
                      <Route path="dashboard" element={<Navigate to="/admin" replace />} />
                      <Route path="products" element={<AdminProductsPage />} />
                      <Route path="collections" element={<AdminCollectionsPage />} />
                      <Route path="inventory" element={<AdminInventoryPage />} />
                      <Route path="orders" element={<AdminOrdersPage />} />
                      <Route path="storefront" element={<AdminStorefrontPage />} />
                      <Route path="testimonials" element={<AdminTestimonialsPage />} />
                      <Route path="community" element={<AdminCommunityPage />} />
                      <Route path="finance" element={<AdminFinancePage />} />
                    </Route>
                  </Routes>
                </Suspense>
              </QuickViewProvider>
            </BrowserRouter>
          </WishlistProvider>
        </CartProvider>
      </CustomerAuthProvider>
    </CatalogProvider>
  );
}

export default App;
