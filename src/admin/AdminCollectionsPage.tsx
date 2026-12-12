import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { ImageUploadField } from '@/components/common/ImageUploadField';
import { useCallback, useEffect, useState } from 'react';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { useCatalog } from '@/hooks/useCatalog';
import {
  type SaveCollectionInput,
  deleteAdminCollection,
  fetchAdminCatalog,
  saveAdminCollection,
} from '@/services/catalogService';
import { uploadStorefrontAsset } from '@/services/storefrontContentService';
import type { Collection, Product } from '@/types';

const EMPTY_FORM: SaveCollectionInput = {
  slug: '',
  name: '',
  description: '',
  imageUrl: '',
  isVisible: true,
  sortOrder: 0,
};

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function AdminCollectionsPage() {
  const { refreshCatalog } = useCatalog();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<SaveCollectionInput>(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const snapshot = await fetchAdminCatalog();
      setCollections(snapshot.collections);
      setProducts(snapshot.products);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load collections.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetchAdminCatalog()
      .then((snapshot) => {
        if (!active) return;
        setCollections(snapshot.collections);
        setProducts(snapshot.products);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load collections.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openCreate = () => {
    setForm({ ...EMPTY_FORM, sortOrder: collections.length + 1 });
    setFormOpen(true);
  };

  const openEdit = (col: Collection) => {
    setForm({
      id: col.id,
      slug: col.slug,
      name: col.name,
      description: col.description,
      imageUrl: col.imageUrl,
      isVisible: col.isVisible,
      sortOrder: col.sortOrder,
    });
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    if (!form.name.trim() || !form.slug.trim()) {
      setError('Collection name and slug are required.');
      return;
    }

    setIsSaving(true);
    try {
      await saveAdminCollection(form);
      setFormOpen(false);
      setSavedNotice(`Collection "${form.name.trim()}" saved.`);
      await load();
      await refreshCatalog();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save collection.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleVisible = async (col: Collection) => {
    try {
      await saveAdminCollection({ ...col, isVisible: !col.isVisible });
      await load();
      await refreshCatalog();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update visibility.');
    }
  };

  const handleDelete = async (col: Collection) => {
    if (!window.confirm(`Delete collection "${col.name}"? Products will remain unassigned.`)) {
      return;
    }
    try {
      await deleteAdminCollection(col.id);
      setSavedNotice(`Collection "${col.name}" deleted.`);
      await load();
      await refreshCatalog();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete collection.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-black uppercase tracking-tight text-brand-black">
            Collections
          </h1>
          <p className="mt-1 text-sm text-brand-muted">
            Manage storefront collections, display order, and visibility.
          </p>
        </div>

        <Button variant="primary" size="md" onClick={openCreate}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>New Collection</span>
        </Button>
      </div>

      {error && (
        <div role="alert" className="border border-brand-black bg-brand-white p-4 text-xs">
          {error}
        </div>
      )}

      {savedNotice && (
        <div
          role="status"
          className="border border-brand-black bg-brand-offwhite p-4 text-xs font-medium"
        >
          {savedNotice}
        </div>
      )}

      <div className="relative max-w-sm">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-brand-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search collections by name or slug..."
          aria-label="Search collections"
          className="w-full rounded-xs border border-brand-border bg-brand-white py-2 pr-3 pl-9 text-sm focus:border-brand-black focus:outline-none"
        />
      </div>

      {formOpen && (
        <form
          onSubmit={handleSave}
          className="space-y-4 border border-brand-black bg-brand-white p-6"
        >
          <div className="flex items-center justify-between border-b border-brand-border pb-3">
            <h2 className="font-display text-sm font-extrabold uppercase">
              {form.id ? 'Edit Collection' : 'Create Collection'}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Close collection form"
              className="cursor-pointer p-1 text-brand-muted hover:text-brand-black"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="font-display mb-1 block text-xs font-bold uppercase">Name *</label>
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
                placeholder="Oversized"
                className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
              />
            </div>

            <div>
              <label className="font-display mb-1 block text-xs font-bold uppercase">Slug *</label>
              <input
                type="text"
                value={form.slug}
                onChange={(e) => setForm((prev) => ({ ...prev, slug: e.target.value }))}
                placeholder="oversized"
                className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="font-display mb-1 block text-xs font-bold uppercase">
                Description
              </label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <ImageUploadField
                label="Collection Cover Photo"
                value={form.imageUrl}
                onChange={(url) => setForm((prev) => ({ ...prev, imageUrl: url }))}
                onUpload={(file) => uploadStorefrontAsset(file, 'collections')}
                placeholder="/images/cat-oversized.png or https://..."
              />
            </div>

            <div>
              <label className="font-display mb-1 block text-xs font-bold uppercase">
                Sort Order
              </label>
              <input
                type="number"
                value={form.sortOrder}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, sortOrder: Number(e.target.value) || 0 }))
                }
                className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={form.isVisible}
                onChange={(e) => setForm((prev) => ({ ...prev, isVisible: e.target.checked }))}
                className="accent-brand-black"
              />
              <span>Visible on Storefront</span>
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" size="sm" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save Collection'}
            </Button>
          </div>
        </form>
      )}

      {isLoading ? (
        <div className="py-10 text-xs tracking-[0.2em] uppercase text-brand-muted">
          Loading collections...
        </div>
      ) : collections.length === 0 ? (
        <div className="border border-brand-border bg-brand-white p-8 text-sm text-brand-muted">
          No collections stored in Supabase yet. Click &ldquo;New Collection&rdquo; to create one.
        </div>
      ) : (
        <div className="overflow-x-auto border border-brand-border bg-brand-white">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-brand-border bg-brand-surface font-display text-[11px] font-extrabold uppercase text-brand-black">
                <th className="p-3">Collection</th>
                <th className="p-3">Slug</th>
                <th className="p-3">Products</th>
                <th className="p-3">Order</th>
                <th className="p-3">Visibility</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {collections
                .filter((col) => {
                  const q = searchTerm.trim().toLowerCase();
                  if (!q) return true;
                  return col.name.toLowerCase().includes(q) || col.slug.toLowerCase().includes(q);
                })
                .map((col) => {
                  const count = products.filter((p) => p.collectionId === col.id).length;
                  return (
                    <tr key={col.id}>
                      <td className="p-3 font-medium text-brand-black">{col.name}</td>
                      <td className="p-3 text-xs text-brand-muted">/{col.slug}</td>
                      <td className="p-3 text-xs text-brand-muted">{count}</td>
                      <td className="p-3 text-xs text-brand-muted">{col.sortOrder}</td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => void handleToggleVisible(col)}
                          className="cursor-pointer"
                        >
                          <Badge tone={col.isVisible ? 'dark' : 'muted'}>
                            {col.isVisible ? 'Visible' : 'Hidden'}
                          </Badge>
                        </button>
                      </td>
                      <td className="p-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(col)}
                            aria-label={`Edit ${col.name}`}
                            className="cursor-pointer p-1.5 text-brand-muted hover:text-brand-black"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(col)}
                            aria-label={`Delete ${col.name}`}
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
