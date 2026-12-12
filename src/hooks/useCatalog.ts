import { useContext } from 'react';
import { CatalogContext, type CatalogContextValue } from '@/context/catalogStore';

export function useCatalog(): CatalogContextValue {
  const ctx = useContext(CatalogContext);
  if (!ctx) {
    throw new Error('useCatalog must be used within a CatalogProvider');
  }
  return ctx;
}
