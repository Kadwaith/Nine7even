import { ArrowLeft, ArrowRight, Pencil, Plus, Star, Trash2, Upload, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { useCatalog } from '@/hooks/useCatalog';
import {
  type SaveProductInput,
  type SaveVariantInput,
  deleteAdminProduct,
  fetchAdminCatalog,
  saveAdminProduct,
  uploadProductImage,
} from '@/services/catalogService';
import type { Collection, Product } from '@/types';
import { formatCurrencyInr } from '@/utils/format';

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const DEFAULT_VARIANTS: SaveVariantInput[] = [
  { sku: 'N7-NEW-BLK-S', size: 'S', colorName: 'Black', colorHex: '#0A0A0A', stockQuantity: 10 },
  { sku: 'N7-NEW-BLK-M', size: 'M', colorName: 'Black', colorHex: '#0A0A0A', stockQuantity: 10 },
  { sku: 'N7-NEW-BLK-L', size: 'L', colorName: 'Black', colorHex: '#0A0A0A', stockQuantity: 10 },
];

function createEmptyForm(collections: Collection[]): SaveProductInput {
  return {
    slug: '',
    name: '',
    description: '',
    fitAndSize: '',
    fabricAndCare: '',
    priceInr: 1499,
    compareAtPriceInr: undefined,
    collectionId: collections[0]?.id ?? '',
    category: 'T-Shirts',
    images: [],
    isFeatured: false,
    isNewArrival: true,
    isBestSeller: false,
    isAvailable: true,
    isSample: false,
    variants: DEFAULT_VARIANTS.map((v) => ({ ...v })),
  };
}

export function AdminProductsPage() {
  const { refreshCatalog } = useCatalog();
  const [products, setProducts] = useState<Product[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<SaveProductInput>(() => createEmptyForm([]));
  const [imageUrlDraft, setImageUrlDraft] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const snapshot = await fetchAdminCatalog();
      setProducts(snapshot.products);
      setCollections(snapshot.collections);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load products.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetchAdminCatalog()
      .then((snapshot) => {
        if (!active) return;
        setProducts(snapshot.products);
        setCollections(snapshot.collections);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load products.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openCreate = () => {
    setForm(createEmptyForm(collections));
    setImageUrlDraft('');
    setFormOpen(true);
  };

  const openEdit = (product: Product) => {
    setForm({
      id: product.id,
      slug: product.slug,
      name: product.name,
      description: product.description,
      fitAndSize: product.fitAndSize ?? '',
      fabricAndCare: product.fabricAndCare ?? '',
      priceInr: product.priceInr,
      compareAtPriceInr: product.compareAtPriceInr,
      collectionId: product.collectionId || '',
      category: product.category,
      images: [...product.images],
      isFeatured: product.isFeatured,
      isNewArrival: product.isNewArrival,
      isBestSeller: product.isBestSeller,
      isAvailable: product.isAvailable,
      isSample: Boolean(product.isSample),
      variants: product.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        size: v.size,
        colorName: v.colorName,
        colorHex: v.colorHex,
        stockQuantity: v.stockQuantity,
      })),
    });
    setImageUrlDraft('');
    setFormOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setIsUploading(true);
    setError(null);
    try {
      const uploadedUrls = await Promise.all(files.map((file) => uploadProductImage(file)));
      setForm((prev) => ({ ...prev, images: [...prev.images, ...uploadedUrls] }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const moveImage = (index: number, direction: -1 | 1) => {
    setForm((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.images.length) return prev;
      const next = [...prev.images];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return { ...prev, images: next };
    });
  };

  const handleAddImageUrl = () => {
    const trimmed = imageUrlDraft.trim();
    if (!trimmed) return;
    setForm((prev) => ({ ...prev, images: [...prev.images, trimmed] }));
    setImageUrlDraft('');
  };

  const updateVariant = <K extends keyof SaveVariantInput>(
    index: number,
    field: K,
    value: SaveVariantInput[K]
  ) => {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.map((v, i) => (i === index ? { ...v, [field]: value } : v)),
    }));
  };

  const addVariantRow = () => {
    setForm((prev) => ({
      ...prev,
      variants: [
        ...prev.variants,
        {
          sku: `N7-${(prev.slug || 'ITEM').slice(0, 6).toUpperCase()}-${prev.variants.length + 1}`,
          size: 'M',
          colorName: 'Black',
          colorHex: '#0A0A0A',
          stockQuantity: 10,
        },
      ],
    }));
  };

  const removeVariantRow = (index: number) => {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.filter((_, i) => i !== index),
    }));
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!form.name.trim() || !form.slug.trim()) {
      setError('Product name and slug are required.');
      return;
    }
    if (form.variants.length === 0) {
      setError('Add at least one size/color variant.');
      return;
    }

    setIsSaving(true);
    try {
      await saveAdminProduct(form);
      setFormOpen(false);
      await load();
      await refreshCatalog();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuickToggle = async (product: Product, field: 'isAvailable' | 'isFeatured') => {
    try {
      await saveAdminProduct({
        id: product.id,
        slug: product.slug,
        name: product.name,
        description: product.description,
        fitAndSize: product.fitAndSize,
        fabricAndCare: product.fabricAndCare,
        priceInr: product.priceInr,
        compareAtPriceInr: product.compareAtPriceInr,
        collectionId: product.collectionId,
        category: product.category,
        images: product.images,
        isFeatured: field === 'isFeatured' ? !product.isFeatured : product.isFeatured,
        isNewArrival: product.isNewArrival,
        isBestSeller: product.isBestSeller,
        isAvailable: field === 'isAvailable' ? !product.isAvailable : product.isAvailable,
        isSample: Boolean(product.isSample),
        variants: product.variants,
      });
      await load();
      await refreshCatalog();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update product.');
    }
  };

  const handleDelete = async (product: Product) => {
    if (!window.confirm(`Delete "${product.name}"? This cannot be undone.`)) {
      return;
    }
    try {
      await deleteAdminProduct(product.id);
      await load();
      await refreshCatalog();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete product.');
    }
  };

  const filteredProducts = products.filter((p) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-black uppercase tracking-tight text-brand-black">
            Products
          </h1>
          <p className="mt-1 text-sm text-brand-muted">
            Create, edit, upload imagery, and manage variants and availability.
          </p>
        </div>

        <Button variant="primary" size="md" onClick={openCreate}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>New Product</span>
        </Button>
      </div>

      {error && (
        <div role="alert" className="border border-brand-black bg-brand-white p-4 text-xs">
          {error}
        </div>
      )}

      {formOpen && (
        <form
          onSubmit={handleSave}
          className="space-y-6 border border-brand-black bg-brand-white p-6"
        >
          <div className="flex items-center justify-between border-b border-brand-border pb-3">
            <h2 className="font-display text-sm font-extrabold uppercase">
              {form.id ? 'Edit Product' : 'Create Product'}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Close product form"
              className="cursor-pointer p-1 text-brand-muted hover:text-brand-black"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="font-display mb-1 block text-xs font-bold uppercase">
                Product Name *
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => {
                  const name = e.target.value;
                  setForm((prev) => ({
                    ...prev,
                    name,
                    slug: prev.id ? prev.slug : slugify(name),
                  }));
                }}
                placeholder="Essential Oversized Tee"
                className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
              />
            </div>

            <div>
              <label className="font-display mb-1 block text-xs font-bold uppercase">Slug *</label>
              <input
                type="text"
                value={form.slug}
                onChange={(e) => setForm((prev) => ({ ...prev, slug: e.target.value }))}
                placeholder="essential-oversized-tee"
                className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
              />
            </div>

            <div>
              <label className="font-display mb-1 block text-xs font-bold uppercase">
                Price (₹ INR) *
              </label>
              <input
                type="number"
                min={0}
                value={form.priceInr}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    priceInr: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
              />
            </div>

            <div>
              <label className="font-display mb-1 block text-xs font-bold uppercase">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
              >
                <option value="T-Shirts">T-Shirts</option>
                <option value="Polos">Polos</option>
                <option value="Oversized">Oversized</option>
                <option value="Hoodies">Hoodies</option>
                <option value="Pants">Pants</option>
              </select>
            </div>

            <div>
              <label className="font-display mb-1 block text-xs font-bold uppercase">
                Collection
              </label>
              <select
                value={form.collectionId ?? ''}
                onChange={(e) => setForm((prev) => ({ ...prev, collectionId: e.target.value }))}
                className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
              >
                <option value="">Unassigned</option>
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-5 text-xs">
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={form.isAvailable}
                  onChange={(e) => setForm((prev) => ({ ...prev, isAvailable: e.target.checked }))}
                  className="accent-brand-black"
                />
                <span>Available</span>
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={form.isFeatured}
                  onChange={(e) => setForm((prev) => ({ ...prev, isFeatured: e.target.checked }))}
                  className="accent-brand-black"
                />
                <span>Featured</span>
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={form.isNewArrival}
                  onChange={(e) => setForm((prev) => ({ ...prev, isNewArrival: e.target.checked }))}
                  className="accent-brand-black"
                />
                <span>New Drop</span>
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={form.isBestSeller}
                  onChange={(e) => setForm((prev) => ({ ...prev, isBestSeller: e.target.checked }))}
                  className="accent-brand-black"
                />
                <span>Best Seller</span>
              </label>
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="font-display mb-1 block text-xs font-bold uppercase">
                Description
              </label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-1">
              <label className="font-display mb-1 block text-xs font-bold uppercase">
                Fit &amp; Size Note
              </label>
              <input
                type="text"
                value={form.fitAndSize ?? ''}
                onChange={(e) => setForm((prev) => ({ ...prev, fitAndSize: e.target.value }))}
                className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="font-display mb-1 block text-xs font-bold uppercase">
                Fabric &amp; Care
              </label>
              <input
                type="text"
                value={form.fabricAndCare ?? ''}
                onChange={(e) => setForm((prev) => ({ ...prev, fabricAndCare: e.target.value }))}
                className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
              />
            </div>
          </div>

          {/* Images Section */}
          <div className="space-y-3 border-t border-brand-border pt-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-xs font-extrabold uppercase">Product Images</h3>
              <span className="text-[11px] text-brand-muted">
                First image is the primary storefront thumbnail. Select multiple files to upload
                together.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="font-display inline-flex cursor-pointer items-center gap-2 rounded-xs border border-brand-black px-4 py-2 text-xs font-bold uppercase hover:bg-brand-offwhite">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isUploading ? 'Uploading...' : 'Upload Images'}</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={isUploading}
                  onChange={(e) => void handleImageUpload(e)}
                  className="sr-only"
                />
              </label>

              <div className="flex flex-1 gap-2">
                <input
                  type="text"
                  value={imageUrlDraft}
                  onChange={(e) => setImageUrlDraft(e.target.value)}
                  placeholder="Or paste image URL (/images/... or https://...)"
                  className="min-w-0 flex-1 rounded-xs border border-brand-border px-3 py-2 text-xs focus:border-brand-black focus:outline-none"
                />
                <Button variant="outline" size="sm" onClick={handleAddImageUrl}>
                  Add URL
                </Button>
              </div>
            </div>

            {form.images.length > 0 && (
              <div className="flex flex-wrap gap-3">
                {form.images.map((img, idx) => (
                  <div
                    key={`${img}-${idx}`}
                    className="relative flex flex-col overflow-hidden rounded-xs border border-brand-border bg-brand-surface"
                  >
                    <div className="relative h-24 w-24">
                      <img src={img} alt="" className="h-full w-full object-cover" />
                      {idx === 0 && (
                        <span className="font-display absolute bottom-1 left-1 rounded-xs bg-brand-black px-1.5 py-0.5 text-[9px] font-bold uppercase text-brand-white">
                          Primary
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            images: prev.images.filter((_, i) => i !== idx),
                          }))
                        }
                        aria-label="Remove image"
                        className="absolute top-1 right-1 cursor-pointer rounded-full bg-brand-black p-0.5 text-brand-white"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between border-t border-brand-border bg-brand-white px-1 py-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveImage(idx, -1)}
                        aria-label="Move image left"
                        className="cursor-pointer p-0.5 text-brand-black disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <span className="text-[10px] font-medium text-brand-muted">#{idx + 1}</span>
                      <button
                        type="button"
                        disabled={idx === form.images.length - 1}
                        onClick={() => moveImage(idx, 1)}
                        aria-label="Move image right"
                        className="cursor-pointer p-0.5 text-brand-black disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Variants Section */}
          <div className="space-y-3 border-t border-brand-border pt-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xs font-extrabold uppercase">
                Variants (Sizes, Colors &amp; Stock)
              </h3>
              <Button variant="outline" size="sm" onClick={addVariantRow}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Variant</span>
              </Button>
            </div>

            <div className="space-y-2">
              {form.variants.map((variant, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-2 gap-2 border border-brand-border p-3 sm:grid-cols-[1.3fr_0.7fr_1fr_0.7fr_0.7fr_auto]"
                >
                  <input
                    type="text"
                    value={variant.sku}
                    onChange={(e) => updateVariant(idx, 'sku', e.target.value)}
                    placeholder="SKU"
                    aria-label="Variant SKU"
                    className="rounded-xs border border-brand-border px-2.5 py-1.5 font-mono text-xs"
                  />
                  <input
                    type="text"
                    value={variant.size}
                    onChange={(e) => updateVariant(idx, 'size', e.target.value)}
                    placeholder="Size (M)"
                    aria-label="Variant size"
                    className="rounded-xs border border-brand-border px-2.5 py-1.5 text-xs uppercase"
                  />
                  <input
                    type="text"
                    value={variant.colorName}
                    onChange={(e) => updateVariant(idx, 'colorName', e.target.value)}
                    placeholder="Color (Black)"
                    aria-label="Variant color name"
                    className="rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={variant.colorHex}
                    onChange={(e) => updateVariant(idx, 'colorHex', e.target.value)}
                    placeholder="#0A0A0A"
                    aria-label="Variant color hex"
                    className="rounded-xs border border-brand-border px-2.5 py-1.5 font-mono text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    value={variant.stockQuantity}
                    onChange={(e) =>
                      updateVariant(idx, 'stockQuantity', Math.max(0, Number(e.target.value) || 0))
                    }
                    aria-label="Variant stock quantity"
                    className="rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => removeVariantRow(idx)}
                    aria-label="Remove variant"
                    className="inline-flex cursor-pointer items-center justify-center p-1.5 text-brand-muted hover:text-brand-black"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-brand-border pt-4">
            <Button variant="outline" size="sm" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save Product'}
            </Button>
          </div>
        </form>
      )}

      <div className="flex items-center justify-between gap-4">
        <input
          type="search"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Filter products by name or category..."
          className="w-full max-w-sm rounded-xs border border-brand-border bg-brand-white px-4 py-2 text-sm focus:border-brand-black focus:outline-none"
        />
        <span className="text-xs text-brand-muted">{filteredProducts.length} products</span>
      </div>

      {isLoading ? (
        <div className="py-10 text-xs tracking-[0.2em] uppercase text-brand-muted">
          Loading products...
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="border border-brand-border bg-brand-white p-8 text-sm text-brand-muted">
          No products found in Supabase yet. Click &ldquo;New Product&rdquo; to add your first item.
        </div>
      ) : (
        <div className="overflow-x-auto border border-brand-border bg-brand-white">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-brand-border bg-brand-surface font-display text-[11px] font-extrabold uppercase text-brand-black">
                <th className="p-3">Product</th>
                <th className="p-3">Category</th>
                <th className="p-3">Price</th>
                <th className="p-3">Stock</th>
                <th className="p-3">Status</th>
                <th className="p-3">Featured</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {filteredProducts.map((product) => {
                const totalStock = product.variants.reduce((sum, v) => sum + v.stockQuantity, 0);
                return (
                  <tr key={product.id}>
                    <td className="p-3">
                      <div className="flex items-center gap-3">
                        {product.images[0] ? (
                          <img
                            src={product.images[0]}
                            alt=""
                            className="h-12 w-10 rounded-xs object-cover"
                          />
                        ) : (
                          <div className="h-12 w-10 rounded-xs bg-brand-surface" />
                        )}
                        <div>
                          <p className="font-medium text-brand-black">{product.name}</p>
                          <p className="text-xs text-brand-muted">/{product.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-3 text-xs text-brand-muted">{product.category}</td>
                    <td className="p-3 font-display font-bold">
                      {formatCurrencyInr(product.priceInr)}
                    </td>
                    <td className="p-3 text-xs text-brand-muted">
                      {totalStock} ({product.variants.length} variants)
                    </td>
                    <td className="p-3">
                      <button
                        type="button"
                        onClick={() => void handleQuickToggle(product, 'isAvailable')}
                        className="cursor-pointer"
                      >
                        <Badge tone={product.isAvailable ? 'dark' : 'muted'}>
                          {product.isAvailable ? 'Available' : 'Unavailable'}
                        </Badge>
                      </button>
                    </td>
                    <td className="p-3">
                      <button
                        type="button"
                        onClick={() => void handleQuickToggle(product, 'isFeatured')}
                        aria-label={`Toggle featured for ${product.name}`}
                        className="cursor-pointer p-1 text-brand-black"
                      >
                        <Star
                          className="h-4 w-4"
                          fill={product.isFeatured ? 'currentColor' : 'none'}
                          aria-hidden="true"
                        />
                      </button>
                    </td>
                    <td className="p-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(product)}
                          aria-label={`Edit ${product.name}`}
                          className="cursor-pointer p-1.5 text-brand-muted hover:text-brand-black"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(product)}
                          aria-label={`Delete ${product.name}`}
                          className="cursor-pointer p-1.5 text-brand-muted hover:text-brand-black"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
