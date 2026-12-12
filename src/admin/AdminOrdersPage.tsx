import { Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { OrderAutomationPanel } from '@/admin/orders/OrderAutomationPanel';
import { Badge } from '@/components/common/Badge';
import {
  listAdminOrders,
  updateAdminOrderStatus,
  type StoredTestOrder,
} from '@/services/orderService';
import type { OrderStatus } from '@/types';
import { cn } from '@/utils/cn';
import { formatCurrencyInr } from '@/utils/format';

const STATUS_OPTIONS: OrderStatus[] = [
  'pending',
  'confirmed',
  'packed',
  'shipped',
  'delivered',
  'cancelled',
];

export function AdminOrdersPage() {
  const [orders, setOrders] = useState<StoredTestOrder[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const list = await listAdminOrders();
      setOrders(list);
      setSelectedOrderId((prev) => prev ?? list[0]?.id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load orders.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void listAdminOrders()
      .then((list) => {
        if (!active) return;
        setOrders(list);
        setSelectedOrderId((prev) => prev ?? list[0]?.id ?? null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load orders.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setUpdatingId(orderId);
    setError(null);
    setNotice(null);
    try {
      await updateAdminOrderStatus(orderId, nextStatus);
      setNotice(`Order status updated to "${nextStatus}".`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update order status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const normalizedQuery = searchTerm.trim().toLowerCase();
  const filteredOrders = orders.filter((o) => {
    const statusOk = statusFilter === 'all' ? true : o.status === statusFilter;
    if (!statusOk) return false;
    if (!normalizedQuery) return true;
    return (
      o.orderNumber.toLowerCase().includes(normalizedQuery) ||
      o.customer.fullName.toLowerCase().includes(normalizedQuery) ||
      o.customer.email.toLowerCase().includes(normalizedQuery)
    );
  });

  const selectedOrder =
    filteredOrders.find((o) => o.id === selectedOrderId) ?? filteredOrders[0] ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-black uppercase tracking-tight text-brand-black">
            Orders
          </h1>
          <p className="mt-1 text-sm text-brand-muted">
            Inspect incoming test orders, customer details, and update fulfillment statuses.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['all', ...STATUS_OPTIONS] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={cn(
                'font-display cursor-pointer rounded-xs border px-3 py-1.5 text-[11px] font-bold uppercase transition-colors',
                statusFilter === status
                  ? 'border-brand-black bg-brand-black text-brand-white'
                  : 'border-brand-border bg-brand-white text-brand-black hover:border-brand-black'
              )}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div role="alert" className="border border-brand-black bg-brand-white p-4 text-xs">
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="border border-brand-black bg-brand-offwhite p-4 text-xs font-medium"
        >
          {notice}
        </div>
      )}

      <div className="relative max-w-md">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-brand-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search by order #, customer name or email..."
          aria-label="Search orders"
          className="w-full rounded-xs border border-brand-border bg-brand-white py-2 pr-3 pl-9 text-sm focus:border-brand-black focus:outline-none"
        />
      </div>

      {isLoading ? (
        <div className="py-10 text-xs tracking-[0.2em] uppercase text-brand-muted">
          Loading orders...
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="border border-brand-border bg-brand-white p-8 text-sm text-brand-muted">
          No orders match this status filter yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_1fr]">
          <div className="overflow-x-auto border border-brand-border bg-brand-white">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-brand-border bg-brand-surface font-display text-[11px] font-extrabold uppercase text-brand-black">
                  <th className="p-3">Order</th>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Total</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {filteredOrders.map((order) => {
                  const isSelected = selectedOrder?.id === order.id;
                  return (
                    <tr
                      key={order.id}
                      onClick={() => setSelectedOrderId(order.id)}
                      className={cn(
                        'cursor-pointer transition-colors hover:bg-brand-surface',
                        isSelected && 'bg-brand-offwhite'
                      )}
                    >
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <span className="font-display font-bold text-brand-black">
                            {order.orderNumber}
                          </span>
                          {order.isTestOrder && <Badge tone="muted">Test</Badge>}
                        </div>
                        <p className="text-xs text-brand-muted">
                          {new Date(order.createdAt).toLocaleDateString()}
                        </p>
                      </td>
                      <td className="p-3">
                        <p className="font-medium text-brand-black">{order.customer.fullName}</p>
                        <p className="text-xs text-brand-muted">{order.customer.city}</p>
                      </td>
                      <td className="p-3 font-display font-bold">
                        {formatCurrencyInr(order.totalInr)}
                      </td>
                      <td className="p-3">
                        <Badge tone="outline">{order.status}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {selectedOrder && (
            <aside className="h-fit space-y-5 border border-brand-border bg-brand-white p-6">
              <div className="flex items-start justify-between gap-2 border-b border-brand-border pb-4">
                <div>
                  <h2 className="font-display text-lg font-black uppercase text-brand-black">
                    {selectedOrder.orderNumber}
                  </h2>
                  <p className="text-xs text-brand-muted">
                    {new Date(selectedOrder.createdAt).toLocaleString()}
                  </p>
                </div>
                {selectedOrder.isTestOrder && <Badge tone="muted">Test Order</Badge>}
              </div>

              <div className="space-y-1 text-xs">
                <p className="font-display font-extrabold uppercase text-brand-black">
                  Update Status
                </p>
                <select
                  aria-label="Order status"
                  disabled={updatingId === selectedOrder.id}
                  value={selectedOrder.status}
                  onChange={(e) =>
                    void handleStatusChange(selectedOrder.id, e.target.value as OrderStatus)
                  }
                  className="font-display mt-1 w-full rounded-xs border border-brand-black bg-brand-white px-3 py-2 text-xs font-bold uppercase focus:outline-none"
                >
                  {STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {status.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-3 border-t border-brand-border pt-4 text-xs">
                <div className="space-y-1">
                  <p className="font-display font-extrabold uppercase text-brand-black">
                    Delivery Destination
                  </p>
                  <p className="font-medium text-brand-black">
                    {selectedOrder.shippingAddress?.fullName ?? selectedOrder.customer.fullName}
                  </p>
                  <p className="text-brand-muted">{selectedOrder.customer.email}</p>
                  <p className="text-brand-muted">
                    {selectedOrder.shippingAddress?.phone ?? selectedOrder.customer.phone}
                  </p>
                  <p className="pt-0.5 text-brand-muted">
                    {selectedOrder.shippingAddress?.addressLine1 ??
                      selectedOrder.customer.addressLine1}
                    {(selectedOrder.shippingAddress?.addressLine2 ??
                    selectedOrder.customer.addressLine2)
                      ? `, ${
                          selectedOrder.shippingAddress?.addressLine2 ??
                          selectedOrder.customer.addressLine2
                        }`
                      : ''}
                    <br />
                    {selectedOrder.shippingAddress?.city ?? selectedOrder.customer.city},{' '}
                    {selectedOrder.shippingAddress?.state ?? selectedOrder.customer.state}{' '}
                    {selectedOrder.shippingAddress?.postalCode ?? selectedOrder.customer.postalCode}
                    , {selectedOrder.shippingAddress?.country ?? selectedOrder.customer.country}
                  </p>
                </div>

                {selectedOrder.billingAddress && (
                  <div className="space-y-1 border-t border-brand-border/60 pt-2.5">
                    <p className="font-display font-extrabold uppercase text-brand-black">
                      Billing Address
                      {selectedOrder.sameAsBilling !== false ? ' (Same as Delivery)' : ''}
                    </p>
                    <p className="font-medium text-brand-black">
                      {selectedOrder.billingAddress.fullName}
                    </p>
                    <p className="text-brand-muted">{selectedOrder.billingAddress.phone}</p>
                    <p className="text-brand-muted">
                      {selectedOrder.billingAddress.addressLine1}
                      {selectedOrder.billingAddress.addressLine2
                        ? `, ${selectedOrder.billingAddress.addressLine2}`
                        : ''}
                      <br />
                      {selectedOrder.billingAddress.city}, {selectedOrder.billingAddress.state}{' '}
                      {selectedOrder.billingAddress.postalCode},{' '}
                      {selectedOrder.billingAddress.country}
                    </p>
                  </div>
                )}

                {selectedOrder.giftWrap && (
                  <div className="space-y-1 border border-brand-black bg-brand-offwhite p-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-display font-extrabold uppercase text-brand-black">
                        Gift Wrapping Requested
                      </span>
                      <span className="font-mono-tech font-bold text-brand-black">
                        {(selectedOrder.giftWrapFeeInr ?? 0) === 0
                          ? 'Complimentary'
                          : formatCurrencyInr(selectedOrder.giftWrapFeeInr ?? 0)}
                      </span>
                    </div>
                    {selectedOrder.giftMessage && (
                      <p className="italic text-brand-charcoal">
                        Gift note: &ldquo;{selectedOrder.giftMessage}&rdquo;
                      </p>
                    )}
                  </div>
                )}

                {selectedOrder.customer.notes && (
                  <p className="pt-1 italic text-brand-charcoal">
                    Note: {selectedOrder.customer.notes}
                  </p>
                )}
              </div>

              <div className="space-y-2 border-t border-brand-border pt-4 text-xs">
                <p className="font-display font-extrabold uppercase text-brand-black">
                  Items ({selectedOrder.items.reduce((sum, i) => sum + i.quantity, 0)})
                </p>
                <ul className="divide-y divide-brand-border">
                  {selectedOrder.items.map((item, idx) => (
                    <li key={`${item.variantId}-${idx}`} className="flex justify-between py-2">
                      <span>
                        {item.name} ({item.size} · {item.colorName}) × {item.quantity}
                      </span>
                      <span className="font-display font-bold">
                        {formatCurrencyInr(item.unitPriceInr * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="space-y-1 border-t border-brand-border pt-3">
                  <div className="flex justify-between text-brand-muted">
                    <span>Subtotal</span>
                    <span>{formatCurrencyInr(selectedOrder.subtotalInr)}</span>
                  </div>
                  {selectedOrder.discountInr > 0 && (
                    <div className="flex justify-between text-brand-charcoal">
                      <span>Discount</span>
                      <span>-{formatCurrencyInr(selectedOrder.discountInr)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-brand-muted">
                    <span>Shipping</span>
                    <span>
                      {selectedOrder.shippingInr === 0
                        ? 'FREE'
                        : formatCurrencyInr(selectedOrder.shippingInr)}
                    </span>
                  </div>
                  {selectedOrder.giftWrap && (
                    <div className="flex justify-between text-brand-muted">
                      <span>Gift Wrapping</span>
                      <span>
                        {(selectedOrder.giftWrapFeeInr ?? 0) === 0
                          ? 'Complimentary'
                          : formatCurrencyInr(selectedOrder.giftWrapFeeInr ?? 0)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between pt-1 font-display text-sm font-black text-brand-black">
                    <span>Total</span>
                    <span>{formatCurrencyInr(selectedOrder.totalInr)}</span>
                  </div>
                </div>
              </div>

              <OrderAutomationPanel
                key={selectedOrder.id}
                order={selectedOrder}
                onOrderMutated={load}
              />
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
