import { env } from '@/services/env';
import type { Product } from '@/types';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const CONSENT_KEY = 'nine7even_analytics_consent_v1';
const PURCHASED_PREFIX = 'nine7even_ga4_purchased_';

let initialized = false;
let lastPagePath: string | null = null;
let lastPageAt = 0;
const recentEventMap = new Map<string, number>();

function isAnalyticsDebugMode(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1') return true;
  try {
    return new URLSearchParams(window.location.search).has('ga_debug');
  } catch {
    return false;
  }
}

function shouldSkipDuplicate(key: string, windowMs = 1200): boolean {
  const now = Date.now();
  const prev = recentEventMap.get(key);
  if (prev !== undefined && now - prev < windowMs) {
    return true;
  }
  recentEventMap.set(key, now);
  return false;
}

export type AnalyticsConsentState = 'unset' | 'granted' | 'denied';

export function isValidMeasurementId(id: string): boolean {
  return /^G-[A-Z0-9]+$/i.test(id.trim());
}

export function getAnalyticsConsent(): AnalyticsConsentState {
  try {
    const val = window.localStorage.getItem(CONSENT_KEY);
    if (val === 'granted' || val === 'denied') return val;
  } catch {
    // Ignore storage access failures
  }
  return 'unset';
}

export function setAnalyticsConsent(state: 'granted' | 'denied'): void {
  try {
    window.localStorage.setItem(CONSENT_KEY, state);
  } catch {
    // Ignore
  }
  if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
    window.gtag('consent', 'update', {
      analytics_storage: state,
    });
  }
}

/**
 * Loads Google Analytics 4 (`gtag.js`) lazily only when a valid
 * `VITE_GA4_MEASUREMENT_ID` is configured in the environment.
 * Applies Consent Mode v2 defaults before sending hits.
 */
export function initAnalytics(): void {
  if (initialized || typeof window === 'undefined') return;
  if (!isValidMeasurementId(env.ga4MeasurementId)) return;

  initialized = true;
  const measurementId = env.ga4MeasurementId.trim();
  const consent = getAnalyticsConsent();

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer?.push(arguments);
  };

  window.gtag('consent', 'default', {
    analytics_storage: consent === 'granted' ? 'granted' : 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });

  const debugMode = isAnalyticsDebugMode();
  window.gtag('js', new Date());
  if (debugMode) {
    window.gtag('set', { debug_mode: true });
  }
  window.gtag('config', measurementId, {
    send_page_view: false,
    ...(debugMode ? { debug_mode: true } : {}),
  });

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  document.head.appendChild(script);
}

function sendEvent(eventName: string, params?: Record<string, unknown>): void {
  if (typeof window === 'undefined') return;
  if (!isValidMeasurementId(env.ga4MeasurementId)) return;
  if (getAnalyticsConsent() === 'denied') return;
  if (!initialized) {
    initAnalytics();
  }
  if (typeof window.gtag === 'function') {
    const payload = isAnalyticsDebugMode() ? { ...params, debug_mode: true } : params;
    window.gtag('event', eventName, payload);
  }
}

export function trackPageView(path: string, title: string): void {
  const now = Date.now();
  if (lastPagePath === path && now - lastPageAt < 800) {
    return;
  }
  lastPagePath = path;
  lastPageAt = now;

  sendEvent('page_view', {
    page_path: path,
    page_title: title,
    page_location: `${env.siteUrl}${path}`,
  });
}

export function trackViewItemList(params: {
  listId: string;
  listName: string;
  products: Product[];
}): void {
  if (params.products.length === 0) return;
  const slice = params.products.slice(0, 12);
  const key = `view_item_list:${params.listId}:${params.listName}:${slice.map((p) => p.id).join(',')}`;
  if (shouldSkipDuplicate(key)) return;
  sendEvent('view_item_list', {
    item_list_id: params.listId,
    item_list_name: params.listName,
    items: slice.map((p, index) => ({
      item_id: p.id,
      item_name: p.name,
      item_category: p.category,
      price: p.priceInr,
      index,
    })),
  });
}

export function trackSelectItem(params: {
  listId?: string;
  listName?: string;
  product: Product;
  index?: number;
}): void {
  sendEvent('select_item', {
    item_list_id: params.listId ?? 'storefront',
    item_list_name: params.listName ?? 'Storefront Grid',
    items: [
      {
        item_id: params.product.id,
        item_name: params.product.name,
        item_category: params.product.category,
        price: params.product.priceInr,
        index: params.index ?? 0,
      },
    ],
  });
}

export function trackProductView(product: Product): void {
  if (shouldSkipDuplicate(`view_item:${product.id}`, 1800)) return;
  sendEvent('view_item', {
    currency: 'INR',
    value: product.priceInr,
    items: [
      {
        item_id: product.id,
        item_name: product.name,
        item_category: product.category,
        price: product.priceInr,
      },
    ],
  });
}

export function trackSearch(searchTerm: string): void {
  const clean = searchTerm.trim();
  if (!clean) return;
  sendEvent('search', { search_term: clean });
}

export function trackAddToCart(params: {
  productId: string;
  name: string;
  category?: string;
  variant: string;
  priceInr: number;
  quantity: number;
}): void {
  sendEvent('add_to_cart', {
    currency: 'INR',
    value: params.priceInr * params.quantity,
    items: [
      {
        item_id: params.productId,
        item_name: params.name,
        item_category: params.category ?? 'Apparel',
        item_variant: params.variant,
        price: params.priceInr,
        quantity: params.quantity,
      },
    ],
  });
}

export function trackRemoveFromCart(params: {
  productId: string;
  name: string;
  variant: string;
  priceInr: number;
  quantity: number;
}): void {
  sendEvent('remove_from_cart', {
    currency: 'INR',
    value: params.priceInr * params.quantity,
    items: [
      {
        item_id: params.productId,
        item_name: params.name,
        item_variant: params.variant,
        price: params.priceInr,
        quantity: params.quantity,
      },
    ],
  });
}

export function trackViewCart(params: {
  valueInr: number;
  items: Array<{
    productId: string;
    name: string;
    variant: string;
    priceInr: number;
    quantity: number;
  }>;
}): void {
  const key = `view_cart:${params.items.map((i) => `${i.productId}:${i.variant}:${i.quantity}`).join(',')}`;
  if (shouldSkipDuplicate(key, 1800)) return;
  sendEvent('view_cart', {
    currency: 'INR',
    value: params.valueInr,
    items: params.items.map((item) => ({
      item_id: item.productId,
      item_name: item.name,
      item_variant: item.variant,
      price: item.priceInr,
      quantity: item.quantity,
    })),
  });
}

export function trackBeginCheckout(params: {
  valueInr: number;
  coupon?: string;
  items: Array<{
    productId: string;
    name: string;
    variant: string;
    priceInr: number;
    quantity: number;
  }>;
}): void {
  const key = `begin_checkout:${params.valueInr}:${params.coupon ?? ''}:${params.items.map((i) => `${i.productId}:${i.variant}:${i.quantity}`).join(',')}`;
  if (shouldSkipDuplicate(key)) return;
  sendEvent('begin_checkout', {
    currency: 'INR',
    value: params.valueInr,
    ...(params.coupon ? { coupon: params.coupon } : {}),
    items: params.items.map((item) => ({
      item_id: item.productId,
      item_name: item.name,
      item_variant: item.variant,
      price: item.priceInr,
      quantity: item.quantity,
    })),
  });
}

export function trackAddShippingInfo(params: {
  valueInr: number;
  shippingTier: string;
  coupon?: string;
  items: Array<{
    productId: string;
    name: string;
    variant: string;
    priceInr: number;
    quantity: number;
  }>;
}): void {
  if (shouldSkipDuplicate(`add_shipping_info:${params.shippingTier}:${params.valueInr}`, 1800)) {
    return;
  }
  sendEvent('add_shipping_info', {
    currency: 'INR',
    value: params.valueInr,
    shipping_tier: params.shippingTier,
    ...(params.coupon ? { coupon: params.coupon } : {}),
    items: params.items.map((item) => ({
      item_id: item.productId,
      item_name: item.name,
      item_variant: item.variant,
      price: item.priceInr,
      quantity: item.quantity,
    })),
  });
}

export function trackAddPaymentInfo(params: {
  valueInr: number;
  paymentType: string;
  coupon?: string;
  items: Array<{
    productId: string;
    name: string;
    variant: string;
    priceInr: number;
    quantity: number;
  }>;
}): void {
  if (shouldSkipDuplicate(`add_payment_info:${params.paymentType}:${params.valueInr}`, 1800)) {
    return;
  }
  sendEvent('add_payment_info', {
    currency: 'INR',
    value: params.valueInr,
    payment_type: params.paymentType,
    ...(params.coupon ? { coupon: params.coupon } : {}),
    items: params.items.map((item) => ({
      item_id: item.productId,
      item_name: item.name,
      item_variant: item.variant,
      price: item.priceInr,
      quantity: item.quantity,
    })),
  });
}

export function trackViewPromotion(params: { promotionId: string; promotionName: string }): void {
  sendEvent('view_promotion', {
    promotion_id: params.promotionId,
    promotion_name: params.promotionName,
  });
}

export function trackSelectPromotion(params: { promotionId: string; promotionName: string }): void {
  sendEvent('select_promotion', {
    promotion_id: params.promotionId,
    promotion_name: params.promotionName,
  });
}

/**
 * Fires deduplicated GA4 `purchase` event ONLY for verified, non-test, server-trusted orders.
 * Rejects unverified or demo/test orders cleanly.
 */
export function trackVerifiedPurchase(params: {
  transactionId: string;
  isTestOrder: boolean;
  paymentStatus: string;
  valueInr: number;
  taxInr: number;
  shippingInr: number;
  coupon?: string;
  items: Array<{
    productId: string;
    name: string;
    variant: string;
    priceInr: number;
    quantity: number;
  }>;
}): boolean {
  if (params.isTestOrder) return false;
  if (!['paid', 'cod_pending'].includes(params.paymentStatus)) return false;

  const dedupeKey = `${PURCHASED_PREFIX}${params.transactionId}`;
  try {
    if (window.localStorage.getItem(dedupeKey) === '1') {
      return false;
    }
    window.localStorage.setItem(dedupeKey, '1');
  } catch {
    // Continue if storage restricted
  }

  sendEvent('purchase', {
    transaction_id: params.transactionId,
    currency: 'INR',
    value: params.valueInr,
    tax: params.taxInr,
    shipping: params.shippingInr,
    ...(params.coupon ? { coupon: params.coupon } : {}),
    items: params.items.map((item) => ({
      item_id: item.productId,
      item_name: item.name,
      item_variant: item.variant,
      price: item.priceInr,
      quantity: item.quantity,
    })),
  });
  return true;
}

export function trackRefund(params: {
  transactionId: string;
  valueInr: number;
  isTestOrder?: boolean;
}): void {
  if (params.isTestOrder) return;
  sendEvent('refund', {
    transaction_id: params.transactionId,
    currency: 'INR',
    value: params.valueInr,
  });
}

/**
 * Records completed test orders under a distinct `test_order_completed` event
 * and NEVER fires GA4's `purchase` revenue event for demo/test orders.
 */
export function trackTestOrderCompleted(params: {
  orderNumber: string;
  valueInr: number;
  itemCount: number;
}): void {
  sendEvent('test_order_completed', {
    transaction_id: params.orderNumber,
    currency: 'INR',
    test_value: params.valueInr,
    item_count: params.itemCount,
    is_test_order: true,
  });
}

export function trackContactClick(channel: 'whatsapp' | 'phone'): void {
  sendEvent('contact_click', { channel });
}

export function trackCustomEvent(eventName: string, params: Record<string, unknown> = {}): void {
  sendEvent(eventName, params);
}
