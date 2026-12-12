import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { WishlistContext, type WishlistContextValue } from '@/context/wishlistStore';

const WISHLIST_STORAGE_KEY = 'nine7even_wishlist_v1';

function loadInitialWishlist(): string[] {
  try {
    const raw = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string' && id.trim().length > 0);
  } catch {
    return [];
  }
}

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [productIds, setProductIds] = useState<string[]>(loadInitialWishlist);

  useEffect(() => {
    try {
      window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(productIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [productIds]);

  const isWishlisted = useCallback(
    (productId: string) => productIds.includes(productId),
    [productIds]
  );

  const toggleWishlist = useCallback((productId: string) => {
    setProductIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [productId, ...prev]
    );
  }, []);

  const clearWishlist = useCallback(() => {
    setProductIds([]);
  }, []);

  const value = useMemo<WishlistContextValue>(
    () => ({
      productIds,
      wishlistCount: productIds.length,
      isWishlisted,
      toggleWishlist,
      clearWishlist,
    }),
    [productIds, isWishlisted, toggleWishlist, clearWishlist]
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}
