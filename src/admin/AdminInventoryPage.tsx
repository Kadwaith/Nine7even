import { Save } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge } from '@/components/common/Badge';
import { useCatalog } from '@/hooks/useCatalog';
import { fetchAdminCatalog, updateVariantStock } from '@/services/catalogService';
import type { Product } from '@/types';
import { cn } from '@/utils/cn';

type InventoryFilter = 'all' | 'low' | 'out';

export function AdminInventoryPage() {
  const { refreshCatalog } = useCatalog();
  const [products, setProducts] = useState<Product[]>([]);
  const [filter, setFilter] = useState<InventoryFilter>('all');
  const [draftStock, setDraftStock] = useState<Record<string, number>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const snapshot = await fetchAdminCatalog();
      setProducts(snapshot.products);
      const initial: Record<string, number> = {};
      for (const product of snapshot.products) {
        for (const variant of product.variants) {
          initial[variant.id] = variant.stockQuantity;
        }
      }
      setDraftStock(initial);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load inventory.');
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
        const initial: Record<string, number> = {};
        for (const product of snapshot.products) {
          for (const variant of product.variants) {
            initial[variant.id] = variant.stockQuantity;
          }
        }
        setDraftStock(initial);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load inventory.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const rows = products.flatMap((product) =>
    product.variants.map((variant) => ({
      productName: product.name,
      category: product.category,
      ...variant,
    }))
  );

  const filteredRows = rows.filter((row) => {
    if (filter === 'low') return row.stockQuantity > 0 && row.stockQuantity <= 5;
    if (filter === 'out') return row.stockQuantity === 0;
    return true;
  });

  const handleSaveStock = async (variantId: string) => {
    const nextQty = Math.max(0, Math.floor(draftStock[variantId] ?? 0));
    setSavingId(variantId);
    setError(null);
    try {
      await updateVariantStock(variantId, nextQty);
      await load();
      await refreshCatalog();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update stock.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-black uppercase tracking-tight text-brand-black">
            Inventory
          </h1>
          <p className="mt-1 text-sm text-brand-muted">
            Monitor variant stock levels and update available quantities.
          </p>
        </div>

        <div className="flex gap-2">
          {(
            [
              { id: 'all', label: `All (${rows.length})` },
              {
                id: 'low',
                label: `Low Stock (${rows.filter((r) => r.stockQuantity > 0 && r.stockQuantity <= 5).length})`,
              },
              {
                id: 'out',
                label: `Out of Stock (${rows.filter((r) => r.stockQuantity === 0).length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={cn(
                'font-display cursor-pointer rounded-xs border px-3 py-2 text-xs font-bold uppercase transition-colors',
                filter === tab.id
                  ? 'border-brand-black bg-brand-black text-brand-white'
                  : 'border-brand-border bg-brand-white text-brand-black hover:border-brand-black'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div role="alert" className="border border-brand-black bg-brand-white p-4 text-xs">
          {error}
        </div>
      )}

      {isLoading ? (
        <div className="py-10 text-xs tracking-[0.2em] uppercase text-brand-muted">
          Loading inventory...
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="border border-brand-border bg-brand-white p-8 text-sm text-brand-muted">
          No variants match this inventory filter.
        </div>
      ) : (
        <div className="overflow-x-auto border border-brand-border bg-brand-white">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-brand-border bg-brand-surface font-display text-[11px] font-extrabold uppercase text-brand-black">
                <th className="p-3">SKU</th>
                <th className="p-3">Product</th>
                <th className="p-3">Variant</th>
                <th className="p-3">Status</th>
                <th className="p-3">Stock</th>
                <th className="p-3 text-right">Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {filteredRows.map((row) => {
                const currentDraft = draftStock[row.id] ?? row.stockQuantity;
                const dirty = currentDraft !== row.stockQuantity;
                return (
                  <tr key={row.id}>
                    <td className="p-3 font-mono text-xs text-brand-muted">{row.sku}</td>
                    <td className="p-3 font-medium text-brand-black">{row.productName}</td>
                    <td className="p-3 text-xs text-brand-muted">
                      {row.colorName} / {row.size}
                    </td>
                    <td className="p-3">
                      <Badge
                        tone={
                          row.stockQuantity === 0
                            ? 'dark'
                            : row.stockQuantity <= 5
                              ? 'outline'
                              : 'muted'
                        }
                      >
                        {row.stockQuantity === 0
                          ? 'Out of Stock'
                          : row.stockQuantity <= 5
                            ? 'Low Stock'
                            : 'In Stock'}
                      </Badge>
                    </td>
                    <td className="p-3">
                      <input
                        type="number"
                        min={0}
                        aria-label={`Stock quantity for ${row.sku}`}
                        value={currentDraft}
                        onChange={(e) =>
                          setDraftStock((prev) => ({
                            ...prev,
                            [row.id]: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="w-20 rounded-xs border border-brand-border px-2.5 py-1.5 text-sm focus:border-brand-black focus:outline-none"
                      />
                    </td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        disabled={!dirty || savingId === row.id}
                        onClick={() => void handleSaveStock(row.id)}
                        className="font-display inline-flex cursor-pointer items-center gap-1.5 rounded-xs bg-brand-black px-3 py-1.5 text-[11px] font-bold uppercase text-brand-white transition-opacity hover:bg-brand-charcoal disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <Save className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{savingId === row.id ? 'Saving...' : 'Save'}</span>
                      </button>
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
