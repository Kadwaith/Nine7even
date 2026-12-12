import { useContext } from 'react';
import { QuickViewContext, type QuickViewContextValue } from '@/context/quickViewStore';

export function useQuickView(): QuickViewContextValue {
  const ctx = useContext(QuickViewContext);
  if (!ctx) {
    throw new Error('useQuickView must be used within a QuickViewProvider');
  }
  return ctx;
}
