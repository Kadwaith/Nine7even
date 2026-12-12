import { useCallback, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { QuickViewModal } from '@/components/product/QuickViewModal';
import { QuickViewContext, type QuickViewContextValue } from '@/context/quickViewStore';
import type { Product } from '@/types';

export function QuickViewProvider({ children }: { children: ReactNode }) {
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);

  const openQuickView = useCallback((product: Product) => {
    setActiveProduct(product);
  }, []);

  const closeQuickView = useCallback(() => {
    setActiveProduct(null);
  }, []);

  const value = useMemo<QuickViewContextValue>(
    () => ({ activeProduct, openQuickView, closeQuickView }),
    [activeProduct, openQuickView, closeQuickView]
  );

  return (
    <QuickViewContext.Provider value={value}>
      {children}
      <QuickViewModal product={activeProduct} onClose={closeQuickView} />
    </QuickViewContext.Provider>
  );
}
