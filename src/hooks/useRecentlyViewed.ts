import { useCallback, useEffect, useState } from 'react';
import { useCatalog } from '@/hooks/useCatalog';
import type { Product } from '@/types';

const RECENTLY_VIEWED_KEY = 'nine7even_recently_viewed_v1';

function readIds(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENTLY_VIEWED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function useRecentlyViewed(excludeProductId?: string) {
  const { products } = useCatalog();
  const [ids, setIds] = useState<string[]>(readIds);

  const recordView = useCallback((productId: string) => {
    setIds((prev) => {
      const next = [productId, ...prev.filter((id) => id !== productId)].slice(0, 8);
      try {
        window.localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const handleStorage = () => setIds(readIds());
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const recentlyViewedProducts: Product[] = ids
    .filter((id) => id !== excludeProductId)
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p))
    .slice(0, 4);

  return { recentlyViewedProducts, recordView };
}
