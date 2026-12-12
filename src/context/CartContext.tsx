import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { CartContext, type CartContextValue, type ValidatedCartItem } from '@/context/cartStore';
import { useCatalog } from '@/hooks/useCatalog';
import { trackAddToCart, trackRemoveFromCart } from '@/services/analytics';
import type { CartItem, Product, ProductVariant } from '@/types';

const STORAGE_KEY = 'nine7even_cart_v1';
const PROMO_STORAGE_KEY = 'nine7even_promo_v1';
const GIFT_WRAP_STORAGE_KEY = 'nine7even_gift_v1';

function loadInitialGiftState(): { giftWrap: boolean; giftMessage: string } {
  try {
    const raw = window.localStorage.getItem(GIFT_WRAP_STORAGE_KEY);
    if (!raw) return { giftWrap: false, giftMessage: '' };
    const parsed = JSON.parse(raw) as { giftWrap?: unknown; giftMessage?: unknown };
    return {
      giftWrap: Boolean(parsed.giftWrap),
      giftMessage: typeof parsed.giftMessage === 'string' ? parsed.giftMessage : '',
    };
  } catch {
    return { giftWrap: false, giftMessage: '' };
  }
}

const DEMO_PROMO_CODES: Record<string, { percent: number; label: string }> = {
  NINE10: { percent: 10, label: '10% preview discount' },
  DROP09: { percent: 15, label: '15% Drop 09 preview discount' },
};

function loadInitialCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItem =>
        Boolean(item) &&
        typeof item.variantId === 'string' &&
        typeof item.productId === 'string' &&
        typeof item.quantity === 'number' &&
        Number.isFinite(item.quantity) &&
        item.quantity >= 1
    );
  } catch {
    return [];
  }
}

function loadInitialPromo(): string | null {
  try {
    const raw = window.localStorage.getItem(PROMO_STORAGE_KEY);
    const cleaned = raw?.trim().toUpperCase();
    return cleaned || null;
  } catch {
    return null;
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { products, storefrontSettings } = useCatalog();
  const [rawItems, setRawItems] = useState<CartItem[]>(loadInitialCart);
  const [promoCode, setPromoCode] = useState<string | null>(loadInitialPromo);
  const [giftState, setGiftState] = useState(loadInitialGiftState);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [lastAddedNotice, setLastAddedNotice] = useState<string | null>(null);

  const availablePromos = useMemo(() => {
    const map: Record<string, { percent: number; label: string }> = { ...DEMO_PROMO_CODES };
    const cmsCode = storefrontSettings.promoBannerCode.trim().toUpperCase();
    const cmsDiscount = storefrontSettings.promoBannerDiscountPercent;
    if (storefrontSettings.promoBannerEnabled && cmsCode && cmsDiscount > 0) {
      map[cmsCode] = {
        percent: cmsDiscount,
        label: `${cmsDiscount}% seasonal offer`,
      };
    }
    return map;
  }, [
    storefrontSettings.promoBannerEnabled,
    storefrontSettings.promoBannerCode,
    storefrontSettings.promoBannerDiscountPercent,
  ]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rawItems));
    } catch {
      // Ignore storage quota errors in restricted environments
    }
  }, [rawItems]);

  useEffect(() => {
    try {
      if (promoCode) {
        window.localStorage.setItem(PROMO_STORAGE_KEY, promoCode);
      } else {
        window.localStorage.removeItem(PROMO_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [promoCode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(GIFT_WRAP_STORAGE_KEY, JSON.stringify(giftState));
    } catch {
      // Ignore storage errors
    }
  }, [giftState]);

  useEffect(() => {
    if (!lastAddedNotice) return;
    const timer = window.setTimeout(() => setLastAddedNotice(null), 3200);
    return () => window.clearTimeout(timer);
  }, [lastAddedNotice]);

  // Validate stored cart items against current catalog & stock limits
  const items = useMemo<ValidatedCartItem[]>(() => {
    return rawItems.map((item) => {
      const product = products.find((p) => p.id === item.productId);
      const variant = product?.variants.find((v) => v.id === item.variantId);

      if (!product || !product.isAvailable) {
        return {
          ...item,
          isAvailable: false,
          maxStock: 0,
          availabilityIssue: 'This product is no longer available.',
        };
      }

      if (!variant || variant.stockQuantity <= 0) {
        return {
          ...item,
          isAvailable: false,
          maxStock: 0,
          availabilityIssue: `${item.colorName} / ${item.size} is currently out of stock.`,
        };
      }

      const clampedQuantity = Math.max(
        1,
        Math.min(Math.floor(item.quantity), variant.stockQuantity)
      );
      return {
        ...item,
        priceInr: product.priceInr,
        quantity: clampedQuantity,
        isAvailable: true,
        maxStock: variant.stockQuantity,
        availabilityIssue:
          item.quantity > variant.stockQuantity
            ? `Quantity adjusted to available stock (${variant.stockQuantity}).`
            : undefined,
      };
    });
  }, [rawItems, products]);

  const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);

  const addItem = useCallback((product: Product, variant: ProductVariant, quantity = 1) => {
    const safeQty = Math.floor(quantity);
    if (
      !product.isAvailable ||
      variant.stockQuantity <= 0 ||
      !Number.isFinite(safeQty) ||
      safeQty < 1
    ) {
      return;
    }

    setRawItems((prev) => {
      const existing = prev.find((item) => item.variantId === variant.id);
      if (existing) {
        const nextQty = Math.min(existing.quantity + safeQty, variant.stockQuantity);
        return prev.map((item) =>
          item.variantId === variant.id ? { ...item, quantity: nextQty } : item
        );
      }

      const nextItem: CartItem = {
        productId: product.id,
        variantId: variant.id,
        slug: product.slug,
        name: product.name,
        size: variant.size,
        colorName: variant.colorName,
        priceInr: product.priceInr,
        imageUrl: product.images[0] ?? '',
        quantity: Math.min(safeQty, variant.stockQuantity),
      };
      return [...prev, nextItem];
    });

    setLastAddedNotice(`Added ${product.name} (${variant.size}) to bag`);
    trackAddToCart({
      productId: product.id,
      name: product.name,
      category: product.category,
      variant: `${variant.colorName} / ${variant.size}`,
      priceInr: product.priceInr,
      quantity: Math.min(safeQty, variant.stockQuantity),
    });
  }, []);

  const quickAddProduct = useCallback(
    (product: Product) => {
      const preferred =
        product.variants.find((v) => v.size === 'M' && v.stockQuantity > 0) ??
        product.variants.find((v) => v.stockQuantity > 0);
      if (preferred) {
        addItem(product, preferred, 1);
      }
    },
    [addItem]
  );

  const updateQuantity = useCallback(
    (variantId: string, quantity: number) => {
      const safeQty = Math.floor(quantity);
      if (!Number.isFinite(safeQty) || safeQty <= 0) {
        setRawItems((prev) => prev.filter((item) => item.variantId !== variantId));
        return;
      }

      setRawItems((prev) =>
        prev.map((item) => {
          if (item.variantId !== variantId) return item;
          const product = products.find((p) => p.id === item.productId);
          const variant = product?.variants.find((v) => v.id === item.variantId);
          const maxStock = variant?.stockQuantity ?? item.quantity;
          return { ...item, quantity: Math.min(safeQty, Math.max(1, maxStock)) };
        })
      );
    },
    [products]
  );

  const removeItem = useCallback(
    (variantId: string) => {
      const removed = items.find((item) => item.variantId === variantId);
      if (removed) {
        trackRemoveFromCart({
          productId: removed.productId,
          name: removed.name,
          variant: `${removed.colorName} / ${removed.size}`,
          priceInr: removed.priceInr,
          quantity: removed.quantity,
        });
      }
      setRawItems((prev) => prev.filter((item) => item.variantId !== variantId));
    },
    [items]
  );

  const applyPromoCode = useCallback(
    (code: string) => {
      const normalized = code.trim().toUpperCase();
      if (!normalized) {
        return { ok: false, message: 'Enter a promo code first.' };
      }
      const promo = availablePromos[normalized];
      if (!promo) {
        return {
          ok: false,
          message: 'Invalid code. Try demo code NINE10 (10% off) or an active campaign code.',
        };
      }
      setPromoCode(normalized);
      return { ok: true, message: `Applied ${normalized} (${promo.label}).` };
    },
    [availablePromos]
  );

  const removePromoCode = useCallback(() => {
    setPromoCode(null);
  }, []);

  const clearCart = useCallback(() => {
    setRawItems([]);
    setPromoCode(null);
    setGiftState({ giftWrap: false, giftMessage: '' });
  }, []);

  const setGiftWrap = useCallback((enabled: boolean) => {
    setGiftState((prev) => ({
      ...prev,
      giftWrap: enabled,
      giftMessage: enabled ? prev.giftMessage : '',
    }));
  }, []);

  const setGiftMessage = useCallback((message: string) => {
    setGiftState((prev) => ({ ...prev, giftMessage: message.slice(0, 240) }));
  }, []);

  const dismissNotice = useCallback(() => {
    setLastAddedNotice(null);
  }, []);

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + (item.isAvailable ? item.quantity : 0), 0),
    [items]
  );

  const subtotalInr = useMemo(
    () =>
      items.reduce((sum, item) => sum + (item.isAvailable ? item.priceInr * item.quantity : 0), 0),
    [items]
  );

  const discountInr = useMemo(() => {
    if (!promoCode || subtotalInr <= 0) return 0;
    const promo = availablePromos[promoCode];
    if (!promo) return 0;
    return Math.round((subtotalInr * promo.percent) / 100);
  }, [promoCode, subtotalInr, availablePromos]);

  const discountedSubtotal = Math.max(0, subtotalInr - discountInr);

  const shippingInr = useMemo(() => {
    if (discountedSubtotal <= 0) return 0;
    return discountedSubtotal >= storefrontSettings.freeShippingThresholdInr
      ? 0
      : storefrontSettings.standardShippingInr;
  }, [
    discountedSubtotal,
    storefrontSettings.freeShippingThresholdInr,
    storefrontSettings.standardShippingInr,
  ]);

  const giftWrapAvailable = storefrontSettings.giftWrapEnabled !== false;
  const giftWrapConfiguredFeeInr = Math.max(0, Math.floor(storefrontSettings.giftWrapFeeInr ?? 0));
  const giftWrap = giftWrapAvailable && giftState.giftWrap;
  const giftWrapFeeInr = giftWrap && discountedSubtotal > 0 ? giftWrapConfiguredFeeInr : 0;

  const totalInr = discountedSubtotal + shippingInr + giftWrapFeeInr;

  const hasUnavailableItems = useMemo(() => items.some((item) => !item.isAvailable), [items]);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      itemCount,
      subtotalInr,
      promoCode,
      discountInr,
      shippingInr,
      giftWrap,
      giftWrapFeeInr,
      giftWrapConfiguredFeeInr,
      giftWrapAvailable,
      giftMessage: giftState.giftMessage,
      totalInr,
      hasUnavailableItems,
      isDrawerOpen,
      lastAddedNotice,
      openDrawer,
      closeDrawer,
      addItem,
      quickAddProduct,
      updateQuantity,
      removeItem,
      applyPromoCode,
      removePromoCode,
      setGiftWrap,
      setGiftMessage,
      clearCart,
      dismissNotice,
    }),
    [
      items,
      itemCount,
      subtotalInr,
      promoCode,
      discountInr,
      shippingInr,
      giftWrap,
      giftWrapFeeInr,
      giftWrapConfiguredFeeInr,
      giftWrapAvailable,
      giftState.giftMessage,
      totalInr,
      hasUnavailableItems,
      isDrawerOpen,
      lastAddedNotice,
      openDrawer,
      closeDrawer,
      addItem,
      quickAddProduct,
      updateQuantity,
      removeItem,
      applyPromoCode,
      removePromoCode,
      setGiftWrap,
      setGiftMessage,
      clearCart,
      dismissNotice,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
