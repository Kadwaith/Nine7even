import { CheckCircle2, Clock, ShieldAlert } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { SeoHead } from '@/components/common/SeoHead';
import { getOrderByNumber } from '@/services/orderService';
import { formatCurrencyInr } from '@/utils/format';

export function OrderConfirmationPage() {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const order = orderNumber ? getOrderByNumber(orderNumber) : undefined;

  if (!order) {
    return (
      <section className="mx-auto max-w-3xl px-6 py-16 lg:px-16">
        <div className="space-y-4 border border-brand-border bg-brand-surface p-8">
          <h1 className="font-display text-2xl font-black uppercase text-brand-black">
            Order record not found
          </h1>
          <p className="text-sm text-brand-muted">
            We couldn&apos;t find an order matching &ldquo;{orderNumber}&rdquo; in this browser. Use
            Track Order with your Order Number and checkout email to look up live studio status.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to="/track-order">
              <Button variant="primary">Track Order</Button>
            </Link>
            <Link to="/shop">
              <Button variant="outline">Return to Shop</Button>
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const isOnlinePending = order.paymentMethod === 'online' && order.paymentStatus !== 'paid';
  const isCod = order.paymentMethod === 'cod';

  return (
    <div className="mx-auto max-w-3xl px-6 py-12 lg:px-16 lg:py-16">
      <SeoHead
        title={`Order ${order.orderNumber}`}
        description="Order confirmation and delivery summary for NINE7EVEN®."
        canonicalPath={`/order-confirmation/${order.orderNumber}`}
        noIndex
      />
      <div className="space-y-8 border border-brand-border bg-brand-white p-6 sm:p-10">
        <div className="space-y-3 border-b border-brand-border pb-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 font-display text-xs font-extrabold tracking-[0.12em] uppercase text-brand-black">
              {isOnlinePending ? (
                <Clock className="h-4 w-4" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              )}
              {order.isTestOrder
                ? 'Test Order Recorded'
                : isOnlinePending
                  ? 'Order Recorded · Payment Pending Verification'
                  : isCod
                    ? 'COD Order Confirmed'
                    : 'Order Confirmed'}
            </span>
            <Badge tone={order.isTestOrder ? 'muted' : isOnlinePending ? 'outline' : 'dark'}>
              {order.isTestOrder
                ? 'Demo Mode · No Charge'
                : isOnlinePending
                  ? 'Online · Verification Pending'
                  : isCod
                    ? 'Cash on Delivery (COD)'
                    : 'Verified'}
            </Badge>
          </div>

          <h1 className="font-display text-2xl font-black uppercase tracking-tight text-brand-black sm:text-3xl">
            Order {order.orderNumber}
          </h1>

          <p className="text-sm text-brand-muted">
            Confirmation summary for {order.customer.fullName} ({order.customer.email}).
          </p>
        </div>

        {order.isTestOrder ? (
          <div
            role="note"
            className="flex items-start gap-3 rounded-xs bg-brand-offwhite p-4 text-xs leading-relaxed text-brand-charcoal"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-brand-black" aria-hidden="true" />
            <span>
              This is a <strong>test order</strong> saved for storefront verification. No payment
              was processed and no live shipment has been scheduled.
            </span>
          </div>
        ) : isOnlinePending ? (
          <div
            role="note"
            className="flex items-start gap-3 rounded-xs border border-brand-black/20 bg-brand-offwhite p-4 text-xs leading-relaxed text-brand-charcoal"
          >
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brand-black" aria-hidden="true" />
            <span>
              Your order is awaiting <strong>server-side payment verification</strong>. Your GST Tax
              Invoice and dispatch notification will automatically issue once the payment provider
              webhook confirms settlement.
            </span>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <div className="space-y-1.5 text-sm">
            <h2 className="font-display text-xs font-extrabold uppercase tracking-wider text-brand-black">
              DELIVERY ADDRESS
            </h2>
            {(() => {
              const del = order.shippingAddress ?? order.customer;
              return (
                <>
                  <p className="font-medium text-brand-black">{del.fullName}</p>
                  <p className="text-brand-muted">{del.addressLine1}</p>
                  {del.addressLine2 && <p className="text-brand-muted">{del.addressLine2}</p>}
                  <p className="text-brand-muted">
                    {del.city}, {del.state} {del.postalCode}
                  </p>
                  <p className="text-brand-muted">{del.country}</p>
                  <p className="text-brand-muted">{del.phone}</p>
                </>
              );
            })()}
          </div>

          <div className="space-y-1.5 text-sm">
            <h2 className="font-display text-xs font-extrabold uppercase tracking-wider text-brand-black">
              BILLING ADDRESS
            </h2>
            {(() => {
              const bill = order.billingAddress ?? order.customer;
              return (
                <>
                  <p className="font-medium text-brand-black">{bill.fullName}</p>
                  <p className="text-brand-muted">{bill.addressLine1}</p>
                  {bill.addressLine2 && <p className="text-brand-muted">{bill.addressLine2}</p>}
                  <p className="text-brand-muted">
                    {bill.city}, {bill.state} {bill.postalCode}
                  </p>
                  <p className="text-brand-muted">{bill.country}</p>
                  <p className="text-brand-muted">{bill.phone}</p>
                </>
              );
            })()}
          </div>

          <div className="space-y-1.5 text-sm">
            <h2 className="font-display text-xs font-extrabold uppercase tracking-wider text-brand-black">
              ORDER STATUS
            </h2>
            <p className="font-display font-bold uppercase text-brand-black">{order.status}</p>
            <p className="text-xs text-brand-muted">
              Placed: {new Date(order.createdAt).toLocaleString()}
            </p>
            {order.giftWrap && (
              <div className="pt-1">
                <Badge tone="dark">Gift Wrapped</Badge>
                {order.giftMessage && (
                  <p className="mt-1 text-xs italic text-brand-charcoal">
                    &ldquo;{order.giftMessage}&rdquo;
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-3 border-t border-brand-border pt-6">
          <h2 className="font-display text-xs font-extrabold uppercase tracking-wider text-brand-black">
            ITEMS ({order.items.reduce((sum, item) => sum + item.quantity, 0)})
          </h2>
          <ul className="divide-y divide-brand-border text-sm">
            {order.items.map((item) => (
              <li key={item.variantId} className="flex justify-between py-2.5">
                <div>
                  <p className="font-medium text-brand-black">{item.name}</p>
                  <p className="text-xs text-brand-muted">
                    {item.size} · {item.colorName} × {item.quantity}
                  </p>
                </div>
                <span className="font-display font-bold text-brand-black">
                  {formatCurrencyInr(item.unitPriceInr * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          <div className="space-y-1.5 border-t border-brand-border pt-4 text-sm">
            <div className="flex justify-between text-brand-muted">
              <span>Subtotal</span>
              <span>{formatCurrencyInr(order.subtotalInr)}</span>
            </div>
            {order.discountInr > 0 && (
              <div className="flex justify-between text-brand-charcoal">
                <span>Discount ({order.promoCode})</span>
                <span>-{formatCurrencyInr(order.discountInr)}</span>
              </div>
            )}
            <div className="flex justify-between text-brand-muted">
              <span>Shipping</span>
              <span>{order.shippingInr === 0 ? 'FREE' : formatCurrencyInr(order.shippingInr)}</span>
            </div>
            {order.giftWrap && (
              <div className="flex justify-between text-brand-muted">
                <span>Gift Wrapping</span>
                <span>
                  {(order.giftWrapFeeInr ?? 0) === 0
                    ? 'Complimentary'
                    : formatCurrencyInr(order.giftWrapFeeInr ?? 0)}
                </span>
              </div>
            )}
            <div className="flex justify-between pt-2 font-display text-base font-black text-brand-black">
              <span>
                {order.isTestOrder
                  ? 'Total (Unpaid Test Order)'
                  : isCod
                    ? 'Total Payable on Delivery (COD)'
                    : isOnlinePending
                      ? 'Total (Awaiting Payment Verification)'
                      : 'Total'}
              </span>
              <span>{formatCurrencyInr(order.totalInr)}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link to={`/track-order?order=${encodeURIComponent(order.orderNumber)}`}>
            <Button variant="secondary">
              {order.isTestOrder ? 'Track Test Order' : 'Track Order'}
            </Button>
          </Link>
          <Link to="/shop">
            <Button variant="primary">Continue Shopping</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
