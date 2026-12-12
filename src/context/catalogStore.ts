import { createContext } from 'react';
import type { CatalogDataSource } from '@/services/catalogService';
import type { CampaignBanner, Collection, Product, StorefrontSettings } from '@/types';

export interface CatalogContextValue {
  collections: Collection[];
  products: Product[];
  storefrontSettings: StorefrontSettings;
  campaigns: CampaignBanner[];
  isLoading: boolean;
  dataSource: CatalogDataSource;
  refreshCatalog: () => Promise<void>;
  getProductBySlug: (slug: string) => Product | undefined;
  getCollectionBySlug: (slug: string) => Collection | undefined;
  getCollectionCoverImage: (collection: Collection) => string;
  getRelatedProducts: (product: Product, count?: number) => Product[];
}

export const CatalogContext = createContext<CatalogContextValue | null>(null);
