import { AlertTriangle, ArrowRight, Boxes, FolderKanban, Package, ShoppingBag } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/common/Badge';
import { fetchAdminCatalog } from '@/services/catalogService';
import { listAdminOrders, type StoredTestOrder } from '@/services/orderService';
import type { Collection, Product } from '@/types';
import { formatCurrencyInr } from '@/utils/format';

export function AdminDashboardPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [orders, setOrders] = useState<StoredTestOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const [catalog, orderList] = await Promise.all([fetchAdminCatalog(), listAdminOrders()]);
        if (!active) return;
        setProducts(catalog.products);
        setCollections(catalog.collections);
        setOrders(orderList);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load dashboard data.');
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  if (isLoading) {
    return (
      <div className="py-12 text-xs tracking-[0.2em] uppercase text-brand-muted">
        Loading dashboard metrics...
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="border border-brand-black bg-brand-white p-6 text-sm">
        <p className="font-display font-bold uppercase text-brand-black">Dashboard Error</p>
        <p className="mt-1 text-brand-muted">{error}</p>
      </div>
    );
  }

  const allVariants = products.flatMap((p) =>
    p.variants.map((v) => ({ productName: p.name, productId: p.id, ...v }))
  );
  const lowStockVariants = allVariants.filter((v) => v.stockQuantity <= 5);
  const totalStockUnits = allVariants.reduce((sum, v) => sum + v.stockQuantity, 0);
  const totalOrderVolumeInr = orders.reduce((sum, o) => sum + o.totalInr, 0);
  const recentOrders = orders.slice(0, 5);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-black uppercase tracking-tight text-brand-black sm:text-3xl">
          Dashboard Overview
        </h1>
        <p className="mt-1 text-sm text-brand-muted">
          Live metrics computed from stored Supabase catalog, inventory, and order records.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="border border-brand-border bg-brand-white p-6">
          <div className="flex items-center justify-between text-brand-muted">
            <span className="font-display text-xs font-extrabold uppercase">Total Products</span>
            <Package className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="font-display mt-3 text-3xl font-black text-brand-black">
            {products.length}
          </p>
          <p className="mt-1 text-xs text-brand-muted">
            {products.filter((p) => p.isAvailable).length} available ·{' '}
            {products.filter((p) => p.isFeatured).length} featured
          </p>
        </div>

        <div className="border border-brand-border bg-brand-white p-6">
          <div className="flex items-center justify-between text-brand-muted">
            <span className="font-display text-xs font-extrabold uppercase">Collections</span>
            <FolderKanban className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="font-display mt-3 text-3xl font-black text-brand-black">
            {collections.length}
          </p>
          <p className="mt-1 text-xs text-brand-muted">
            {collections.filter((c) => c.isVisible).length} visible on storefront
          </p>
        </div>

        <div className="border border-brand-border bg-brand-white p-6">
          <div className="flex items-center justify-between text-brand-muted">
            <span className="font-display text-xs font-extrabold uppercase">Inventory Units</span>
            <Boxes className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="font-display mt-3 text-3xl font-black text-brand-black">
            {totalStockUnits}
          </p>
          <p className="mt-1 text-xs text-brand-muted">
            {lowStockVariants.length} low-stock variants (&le; 5)
          </p>
        </div>

        <div className="border border-brand-border bg-brand-white p-6">
          <div className="flex items-center justify-between text-brand-muted">
            <span className="font-display text-xs font-extrabold uppercase">Orders Recorded</span>
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="font-display mt-3 text-3xl font-black text-brand-black">{orders.length}</p>
          <p className="mt-1 text-xs text-brand-muted">
            Order total: {formatCurrencyInr(totalOrderVolumeInr)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Recent Orders */}
        <section className="border border-brand-border bg-brand-white p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-brand-black">
              Recent Orders
            </h2>
            <Link
              to="/admin/orders"
              className="font-display inline-flex items-center gap-1 text-xs font-bold uppercase text-brand-muted hover:text-brand-black"
            >
              <span>Manage</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {recentOrders.length === 0 ? (
            <p className="py-6 text-sm text-brand-muted">No orders recorded yet.</p>
          ) : (
            <ul className="divide-y divide-brand-border">
              {recentOrders.map((order) => (
                <li key={order.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-brand-black">
                        {order.orderNumber}
                      </span>
                      {order.isTestOrder && <Badge tone="muted">Test</Badge>}
                    </div>
                    <p className="text-xs text-brand-muted">
                      {order.customer.fullName} · {new Date(order.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-display font-bold text-brand-black">
                      {formatCurrencyInr(order.totalInr)}
                    </p>
                    <p className="text-[11px] uppercase text-brand-muted">{order.status}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Low Stock Alerts */}
        <section className="border border-brand-border bg-brand-white p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-brand-black">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              <span>Low-Stock Alerts (&le; 5)</span>
            </h2>
            <Link
              to="/admin/inventory"
              className="font-display inline-flex items-center gap-1 text-xs font-bold uppercase text-brand-muted hover:text-brand-black"
            >
              <span>Update Stock</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {lowStockVariants.length === 0 ? (
            <p className="py-6 text-sm text-brand-muted">
              All variants have healthy stock (&gt; 5).
            </p>
          ) : (
            <ul className="divide-y divide-brand-border">
              {lowStockVariants.slice(0, 6).map((variant) => (
                <li
                  key={variant.id}
                  className="flex items-center justify-between gap-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-medium text-brand-black">{variant.productName}</p>
                    <p className="text-xs text-brand-muted">
                      {variant.sku} · {variant.colorName} / {variant.size}
                    </p>
                  </div>
                  <Badge tone={variant.stockQuantity === 0 ? 'dark' : 'outline'}>
                    {variant.stockQuantity === 0 ? 'Out of Stock' : `${variant.stockQuantity} left`}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
