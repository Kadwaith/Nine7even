import { SAMPLE_COLLECTIONS, SAMPLE_PRODUCTS } from '@/data/sampleCatalog';
import { getSupabaseClient } from '@/lib/supabase';
import type { Collection, Product, ProductVariant } from '@/types';

export type CatalogDataSource = 'supabase' | 'sample';

export interface CatalogSnapshot {
  collections: Collection[];
  products: Product[];
  source: CatalogDataSource;
}

interface DbCollectionRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  image_url: string;
  is_visible: boolean;
  sort_order: number;
}

interface DbVariantRow {
  id: string;
  product_id: string;
  sku: string;
  size: string;
  color_name: string;
  color_hex: string;
  stock_quantity: number;
}

interface DbProductRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  fit_and_size: string | null;
  fabric_and_care: string | null;
  price_inr: number;
  compare_at_price_inr: number | null;
  collection_id: string | null;
  category: string;
  images: string[];
  is_featured: boolean;
  is_new_arrival: boolean;
  is_best_seller: boolean;
  is_available: boolean;
  is_sample: boolean;
  created_at: string;
  product_variants?: DbVariantRow[];
}

function mapCollection(row: DbCollectionRow): Collection {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    imageUrl: row.image_url,
    isVisible: row.is_visible,
    sortOrder: row.sort_order,
  };
}

function mapVariant(row: DbVariantRow): ProductVariant {
  return {
    id: row.id,
    sku: row.sku,
    size: row.size,
    colorName: row.color_name,
    colorHex: row.color_hex,
    stockQuantity: row.stock_quantity,
  };
}

function mapProduct(row: DbProductRow): Product {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    fitAndSize: row.fit_and_size ?? undefined,
    fabricAndCare: row.fabric_and_care ?? undefined,
    priceInr: row.price_inr,
    compareAtPriceInr: row.compare_at_price_inr ?? undefined,
    collectionId: row.collection_id ?? '',
    category: row.category,
    images: Array.isArray(row.images) ? row.images : [],
    variants: Array.isArray(row.product_variants) ? row.product_variants.map(mapVariant) : [],
    isFeatured: row.is_featured,
    isNewArrival: row.is_new_arrival,
    isBestSeller: row.is_best_seller,
    isAvailable: row.is_available,
    isSample: row.is_sample,
    createdAt: row.created_at,
  };
}

/**
 * Fetches storefront catalog from Supabase when configured and populated,
 * falling back cleanly to the clearly labelled local sample catalog.
 */
export async function fetchStorefrontCatalog(): Promise<CatalogSnapshot> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      collections: SAMPLE_COLLECTIONS,
      products: SAMPLE_PRODUCTS,
      source: 'sample',
    };
  }

  try {
    const [colRes, prodRes] = await Promise.all([
      supabase
        .from('collections')
        .select('id, slug, name, description, image_url, is_visible, sort_order')
        .eq('is_visible', true)
        .order('sort_order', { ascending: true }),
      supabase
        .from('products')
        .select(
          'id, slug, name, description, fit_and_size, fabric_and_care, price_inr, compare_at_price_inr, collection_id, category, images, is_featured, is_new_arrival, is_best_seller, is_available, is_sample, created_at, product_variants(id, product_id, sku, size, color_name, color_hex, stock_quantity)'
        )
        .eq('is_available', true)
        .order('created_at', { ascending: false }),
    ]);

    if (colRes.error || prodRes.error) {
      return {
        collections: SAMPLE_COLLECTIONS,
        products: SAMPLE_PRODUCTS,
        source: 'sample',
      };
    }

    const dbCollections = (colRes.data as DbCollectionRow[]).map(mapCollection);
    const dbProducts = (prodRes.data as DbProductRow[]).map(mapProduct);

    // If database is brand new and unseeded, keep sample preview intact on storefront
    if (dbCollections.length === 0 && dbProducts.length === 0) {
      return {
        collections: SAMPLE_COLLECTIONS,
        products: SAMPLE_PRODUCTS,
        source: 'sample',
      };
    }

    return {
      collections: dbCollections.length > 0 ? dbCollections : SAMPLE_COLLECTIONS,
      products: dbProducts,
      source: 'supabase',
    };
  } catch {
    return {
      collections: SAMPLE_COLLECTIONS,
      products: SAMPLE_PRODUCTS,
      source: 'sample',
    };
  }
}

/**
 * Admin-only catalog fetch: returns ALL collections and products (including hidden/unavailable).
 */
export async function fetchAdminCatalog(): Promise<CatalogSnapshot> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const [colRes, prodRes] = await Promise.all([
    supabase
      .from('collections')
      .select('id, slug, name, description, image_url, is_visible, sort_order')
      .order('sort_order', { ascending: true }),
    supabase
      .from('products')
      .select(
        'id, slug, name, description, fit_and_size, fabric_and_care, price_inr, compare_at_price_inr, collection_id, category, images, is_featured, is_new_arrival, is_best_seller, is_available, is_sample, created_at, product_variants(id, product_id, sku, size, color_name, color_hex, stock_quantity)'
      )
      .order('created_at', { ascending: false }),
  ]);

  if (colRes.error) throw new Error(colRes.error.message);
  if (prodRes.error) throw new Error(prodRes.error.message);

  return {
    collections: (colRes.data as DbCollectionRow[]).map(mapCollection),
    products: (prodRes.data as DbProductRow[]).map(mapProduct),
    source: 'supabase',
  };
}

export interface SaveCollectionInput {
  id?: string;
  slug: string;
  name: string;
  description: string;
  imageUrl: string;
  isVisible: boolean;
  sortOrder: number;
}

export async function saveAdminCollection(input: SaveCollectionInput): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const payload = {
    slug: input.slug.trim().toLowerCase(),
    name: input.name.trim(),
    description: input.description.trim(),
    image_url: input.imageUrl.trim(),
    is_visible: input.isVisible,
    sort_order: input.sortOrder,
  };

  const { error } = input.id
    ? await supabase.from('collections').update(payload).eq('id', input.id)
    : await supabase.from('collections').insert(payload);

  if (error) throw new Error(error.message);
}

export async function deleteAdminCollection(id: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const { error } = await supabase.from('collections').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export interface SaveVariantInput {
  id?: string;
  sku: string;
  size: string;
  colorName: string;
  colorHex: string;
  stockQuantity: number;
}

export interface SaveProductInput {
  id?: string;
  slug: string;
  name: string;
  description: string;
  fitAndSize?: string;
  fabricAndCare?: string;
  priceInr: number;
  compareAtPriceInr?: number;
  collectionId?: string;
  category: string;
  images: string[];
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
  isAvailable: boolean;
  isSample: boolean;
  variants: SaveVariantInput[];
}

export async function saveAdminProduct(input: SaveProductInput): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const productPayload = {
    slug: input.slug.trim().toLowerCase(),
    name: input.name.trim(),
    description: input.description.trim(),
    fit_and_size: input.fitAndSize?.trim() || null,
    fabric_and_care: input.fabricAndCare?.trim() || null,
    price_inr: Math.max(0, Math.round(input.priceInr)),
    compare_at_price_inr:
      typeof input.compareAtPriceInr === 'number' && input.compareAtPriceInr > 0
        ? Math.round(input.compareAtPriceInr)
        : null,
    collection_id: input.collectionId || null,
    category: input.category.trim(),
    images: input.images.filter((url) => url.trim().length > 0),
    is_featured: input.isFeatured,
    is_new_arrival: input.isNewArrival,
    is_best_seller: input.isBestSeller,
    is_available: input.isAvailable,
    is_sample: input.isSample,
  };

  let productId = input.id;

  if (productId) {
    const { error } = await supabase.from('products').update(productPayload).eq('id', productId);
    if (error) throw new Error(error.message);

    // Replace variants cleanly to match submitted list
    const { error: delVarErr } = await supabase
      .from('product_variants')
      .delete()
      .eq('product_id', productId);
    if (delVarErr) throw new Error(delVarErr.message);
  } else {
    const { data, error } = await supabase
      .from('products')
      .insert(productPayload)
      .select('id')
      .single();
    if (error || !data) throw new Error(error?.message ?? 'Failed to create product.');
    productId = (data as { id: string }).id;
  }

  if (input.variants.length > 0) {
    const variantRows = input.variants.map((v) => ({
      product_id: productId,
      sku: v.sku.trim().toUpperCase(),
      size: v.size.trim().toUpperCase(),
      color_name: v.colorName.trim(),
      color_hex: v.colorHex.trim() || '#0A0A0A',
      stock_quantity: Math.max(0, Math.floor(v.stockQuantity)),
    }));
    const { error: varErr } = await supabase.from('product_variants').insert(variantRows);
    if (varErr) throw new Error(varErr.message);
  }

  return productId;
}

export async function deleteAdminProduct(id: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const { error } = await supabase.from('products').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function updateVariantStock(variantId: string, stockQuantity: number): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const { error } = await supabase
    .from('product_variants')
    .update({ stock_quantity: Math.max(0, Math.floor(stockQuantity)) })
    .eq('id', variantId);
  if (error) throw new Error(error.message);
}

export async function uploadProductImage(file: File): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const ext = file.name.split('.').pop()?.toLowerCase() || 'png';
  const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const filePath = `products/${safeName}`;

  const { error } = await supabase.storage.from('product-images').upload(filePath, file, {
    cacheControl: '3600',
    upsert: false,
  });

  if (error) throw new Error(error.message);

  const { data } = supabase.storage.from('product-images').getPublicUrl(filePath);
  return data.publicUrl;
}
