import { PackageSearch } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge } from '@/components/common/Badge';
import { Breadcrumb } from '@/components/common/Breadcrumb';
import { Button } from '@/components/common/Button';
import { SeoHead } from '@/components/common/SeoHead';
import { getSupabaseClient } from '@/lib/supabase';
import { getOrderByNumber, listLocalOrders } from '@/services/orderService';
import { formatCurrencyInr } from '@/utils/format';

interface RemoteOrderEvent {
  statusCode: string;
  title: string;
  description: string;
  location: string;
  occurredAt: string;
}

interface RemoteOrderStatus {
  order_number: string;
  status: string;
  is_test_order: boolean;
  total_inr: number;
  city: string;
  state: string;
  created_at: string;
  payment_method?: string;
  payment_status?: string;
  shipping_provider?: string;
  tracking_number?: string;
  tracking_url?: string;
  shipment_status?: string;
  shipped_at?: string | null;
  delivered_at?: string | null;
  events?: RemoteOrderEvent[];
}

export function TrackOrderPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialOrder = searchParams.get('order') ?? '';
  const [query, setQuery] = useState(initialOrder);
  const [email, setEmail] = useState('');
  const [searchedNumber, setSearchedNumber] = useState(initialOrder);
  const [remoteMatch, setRemoteMatch] = useState<RemoteOrderStatus | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  const matchedOrder = searchedNumber ? getOrderByNumber(searchedNumber) : undefined;
  const recentLocalOrders = listLocalOrders().slice(0, 3);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const clean = query.trim().toUpperCase();
    setSearchedNumber(clean);
    setRemoteMatch(null);

    if (clean) {
      setSearchParams({ order: clean });
    } else {
      setSearchParams({});
      return;
    }

    const supabase = getSupabaseClient();
    if (supabase && email.trim()) {
      setIsSearching(true);
      try {
        const { data } = await supabase.rpc('lookup_order_status', {
          p_order_number: clean,
          p_email: email.trim(),
        });
        if (Array.isArray(data) && data.length > 0) {
          setRemoteMatch(data[0] as RemoteOrderStatus);
        }
      } finally {
        setIsSearching(false);
      }
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-6 py-10 lg:px-16 lg:py-16">
      <SeoHead
        title="Track Order"
        description="Look up your NINE7EVEN® order status."
        canonicalPath="/track-order"
        noIndex
      />
      <div className="mb-8 space-y-2">
        <Breadcrumb items={[{ label: 'HOME', to: '/' }, { label: 'TRACK ORDER' }]} />
        <h1 className="font-display text-3xl font-black uppercase tracking-tight text-brand-black">
          TRACK ORDER
        </h1>
        <p className="text-sm text-brand-muted">
          Enter your test order number (e.g. N7-TEST-123456) to inspect its current status.
        </p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="mb-8 flex flex-col gap-3 sm:flex-row">
        <label htmlFor="track-order-input" className="sr-only">
          Order number
        </label>
        <input
          id="track-order-input"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="N7-TEST-XXXXXX"
          className="min-w-0 flex-1 rounded-xs border border-brand-border bg-brand-white px-4 py-3 text-sm uppercase text-brand-black placeholder:text-brand-muted focus:border-brand-black focus:outline-none"
        />
        <label htmlFor="track-order-email" className="sr-only">
          Email address (for live order lookup)
        </label>
        <input
          id="track-order-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email (optional)"
          className="min-w-0 flex-1 rounded-xs border border-brand-border bg-brand-white px-4 py-3 text-sm text-brand-black placeholder:text-brand-muted focus:border-brand-black focus:outline-none"
        />
        <Button type="submit" variant="primary" size="md" disabled={isSearching}>
          <PackageSearch className="h-4 w-4" aria-hidden="true" />
          <span>{isSearching ? 'Checking...' : 'Track'}</span>
        </Button>
      </form>

      {searchedNumber && !matchedOrder && !remoteMatch && !isSearching && (
        <div className="mb-8 border border-brand-border bg-brand-surface p-6">
          <p className="font-display text-sm font-bold uppercase text-brand-black">
            No order found for &ldquo;{searchedNumber}&rdquo;
          </p>
          <p className="mt-1 text-xs text-brand-muted">
            Check the order number and email from your confirmation screen.
          </p>
        </div>
      )}

      {!matchedOrder && remoteMatch && (
        <div className="mb-10 space-y-4 border border-brand-border bg-brand-surface p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-black uppercase text-brand-black">
              {remoteMatch.order_number}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              {remoteMatch.is_test_order && <Badge tone="outline">Test Order</Badge>}
              {remoteMatch.payment_method && (
                <Badge tone="outline">
                  {remoteMatch.payment_method.toUpperCase()} ·{' '}
                  {remoteMatch.payment_status ?? 'pending'}
                </Badge>
              )}
              <Badge tone="dark">{remoteMatch.status}</Badge>
            </div>
          </div>
          <p className="text-xs text-brand-muted">
            Destination: {remoteMatch.city}, {remoteMatch.state} · Placed:{' '}
            {new Date(remoteMatch.created_at).toLocaleDateString()}
          </p>
          <p className="font-display text-sm font-black">
            Total: {formatCurrencyInr(remoteMatch.total_inr)}
          </p>

          {(remoteMatch.tracking_number || remoteMatch.shipment_status) && (
            <div className="space-y-1 border-t border-brand-border pt-3 text-xs">
              <p className="font-display font-bold uppercase text-brand-black">
                Shipment Status: {remoteMatch.shipment_status ?? 'unfulfilled'}
              </p>
              {remoteMatch.shipping_provider && (
                <p className="text-brand-muted">
                  Carrier: {remoteMatch.shipping_provider}
                  {remoteMatch.tracking_number ? ` · AWB ${remoteMatch.tracking_number}` : ''}
                </p>
              )}
              {remoteMatch.tracking_url && (
                <a
                  href={remoteMatch.tracking_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block font-display font-bold uppercase underline underline-offset-4"
                >
                  Open Carrier Tracking →
                </a>
              )}
            </div>
          )}

          {Array.isArray(remoteMatch.events) && remoteMatch.events.length > 0 && (
            <div className="space-y-2 border-t border-brand-border pt-3">
              <p className="font-display text-[11px] font-extrabold uppercase text-brand-muted">
                Tracking Milestones
              </p>
              <ul className="space-y-2 text-xs">
                {remoteMatch.events.map((ev, i) => (
                  <li
                    key={`${ev.statusCode}-${i}`}
                    className="flex flex-wrap items-center justify-between gap-2 border-l-2 border-brand-black pl-3"
                  >
                    <div>
                      <p className="font-semibold text-brand-black">{ev.title}</p>
                      {(ev.description || ev.location) && (
                        <p className="text-brand-muted">
                          {[ev.description, ev.location].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>
                    <span className="text-[11px] text-brand-muted">
                      {new Date(ev.occurredAt).toLocaleString()}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {matchedOrder && (
        <div className="mb-10 space-y-4 border border-brand-border bg-brand-surface p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-black uppercase text-brand-black">
              {matchedOrder.orderNumber}
            </h2>
            <div className="flex items-center gap-2">
              {matchedOrder.isTestOrder && <Badge tone="outline">Test Order</Badge>}
              <Badge tone="dark">{matchedOrder.status}</Badge>
            </div>
          </div>

          <p className="text-xs text-brand-muted">
            Customer: {matchedOrder.customer.fullName} · Destination: {matchedOrder.customer.city},{' '}
            {matchedOrder.customer.state}
          </p>

          <ul className="divide-y divide-brand-border text-sm">
            {matchedOrder.items.map((item) => (
              <li key={item.variantId} className="flex justify-between py-2">
                <span>
                  {item.name} ({item.size} · {item.colorName}) × {item.quantity}
                </span>
                <span className="font-display font-bold">
                  {formatCurrencyInr(item.unitPriceInr * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          <div className="flex justify-between border-t border-brand-border pt-3 font-display text-sm font-black">
            <span>Total</span>
            <span>{formatCurrencyInr(matchedOrder.totalInr)}</span>
          </div>
        </div>
      )}

      {recentLocalOrders.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-xs font-extrabold uppercase tracking-[0.08em] text-brand-muted">
            RECENT TEST ORDERS IN THIS BROWSER
          </h2>
          <div className="divide-y divide-brand-border border border-brand-border">
            {recentLocalOrders.map((order) => (
              <div
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-display font-bold text-brand-black">{order.orderNumber}</p>
                  <p className="text-xs text-brand-muted">
                    {new Date(order.createdAt).toLocaleDateString()} · {order.status.toUpperCase()}
                  </p>
                </div>
                <Link
                  to={`/order-confirmation/${order.orderNumber}`}
                  className="font-display text-xs font-bold uppercase underline underline-offset-4 hover:opacity-75"
                >
                  View Summary
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
