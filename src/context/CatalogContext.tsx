import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { CatalogContext, type CatalogContextValue } from '@/context/catalogStore';
import { SAMPLE_COLLECTIONS, SAMPLE_PRODUCTS } from '@/data/sampleCatalog';
import { fetchStorefrontCatalog, type CatalogDataSource } from '@/services/catalogService';
import {
  DEFAULT_STOREFRONT_SETTINGS,
  fetchStorefrontContent,
} from '@/services/storefrontContentService';
import type { CampaignBanner, Collection, Product, StorefrontSettings } from '@/types';
import { slugifyTerm } from '@/utils/slug';

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [collections, setCollections] = useState<Collection[]>(SAMPLE_COLLECTIONS);
  const [products, setProducts] = useState<Product[]>(SAMPLE_PRODUCTS);
  const [storefrontSettings, setStorefrontSettings] = useState<StorefrontSettings>(
    DEFAULT_STOREFRONT_SETTINGS
  );
  const [campaigns, setCampaigns] = useState<CampaignBanner[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [dataSource, setDataSource] = useState<CatalogDataSource>('sample');

  const refreshCatalog = useCallback(async () => {
    setIsLoading(true);
    try {
      const [snapshot, content] = await Promise.all([
        fetchStorefrontCatalog(),
        fetchStorefrontContent(),
      ]);
      setCollections(snapshot.collections);
      setProducts(snapshot.products);
      setDataSource(snapshot.source);
      setStorefrontSettings(content.settings);
      setCampaigns(content.campaigns);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([fetchStorefrontCatalog(), fetchStorefrontContent()]).then(
      ([snapshot, content]) => {
        if (!active) return;
        setCollections(snapshot.collections);
        setProducts(snapshot.products);
        setDataSource(snapshot.source);
        setStorefrontSettings(content.settings);
        setCampaigns(content.campaigns);
      }
    );
    return () => {
      active = false;
    };
  }, []);

  const getProductBySlug = useCallback(
    (slug: string) => products.find((p) => p.slug === slug),
    [products]
  );

  const getCollectionBySlug = useCallback(
    (slug: string) => collections.find((c) => c.slug === slug),
    [collections]
  );

  const getCollectionCoverImage = useCallback(
    (collection: Collection) => {
      if (collection.imageUrl.trim()) {
        return collection.imageUrl;
      }
      const colSlug = slugifyTerm(collection.slug || collection.name);
      const matchingProduct = products.find(
        (p) =>
          p.images.length > 0 &&
          (p.collectionId === collection.id || slugifyTerm(p.category) === colSlug)
      );
      if (matchingProduct?.images[0]) {
        return matchingProduct.images[0];
      }
      return '/images/cat-oversized.png';
    },
    [products]
  );

  const getRelatedProducts = useCallback(
    (product: Product, count = 4) => {
      const sameCategory = products.filter(
        (p) => p.id !== product.id && p.category === product.category
      );
      const others = products.filter((p) => p.id !== product.id && p.category !== product.category);
      return [...sameCategory, ...others].slice(0, count);
    },
    [products]
  );

  const value = useMemo<CatalogContextValue>(
    () => ({
      collections,
      products,
      storefrontSettings,
      campaigns,
      isLoading,
      dataSource,
      refreshCatalog,
      getProductBySlug,
      getCollectionBySlug,
      getCollectionCoverImage,
      getRelatedProducts,
    }),
    [
      collections,
      products,
      storefrontSettings,
      campaigns,
      isLoading,
      dataSource,
      refreshCatalog,
      getProductBySlug,
      getCollectionBySlug,
      getCollectionCoverImage,
      getRelatedProducts,
    ]
  );

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}
