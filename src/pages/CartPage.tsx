import { AlertTriangle, ArrowLeft, Minus, Plus, ShoppingBag, Tag, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/common/Button';
import { SeoHead } from '@/components/common/SeoHead';
import { useCart } from '@/hooks/useCart';
import { useCatalog } from '@/hooks/useCatalog';
import { trackViewCart } from '@/services/analytics';
import { formatCurrencyInr } from '@/utils/format';

export function CartPage() {
  const {
    items,
    itemCount,
    subtotalInr,
    promoCode,
    discountInr,
    shippingInr,
    giftWrap,
    giftWrapFeeInr,
    giftWrapConfiguredFeeInr,
    giftWrapAvailable,
    giftMessage,
    totalInr,
    hasUnavailableItems,
    updateQuantity,
    removeItem,
    applyPromoCode,
    removePromoCode,
    setGiftWrap,
    setGiftMessage,
  } = useCart();
  const { storefrontSettings } = useCatalog();
  const navigate = useNavigate();

  const [promoInput, setPromoInput] = useState('');
  const [promoFeedback, setPromoFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (items.length > 0) {
      trackViewCart({
        valueInr: totalInr,
        items: items.map((item) => ({
          productId: item.productId,
          name: item.name,
          variant: `${item.colorName} / ${item.size}`,
          priceInr: item.priceInr,
          quantity: item.quantity,
        })),
      });
    }
  }, [items, totalInr]);

  const handlePromoSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const res = applyPromoCode(promoInput);
    setPromoFeedback(res);
    if (res.ok) {
      setPromoInput('');
    }
  };

  return (
    <div className="mx-auto max-w-360 px-6 py-8 lg:px-16 lg:py-12">
      <SeoHead
        title="Shopping Bag"
        description="Review items in your NINE7EVEN® shopping bag."
        canonicalPath="/cart"
        noIndex
      />
      <div className="mb-8 flex items-center justify-between border-b border-brand-border pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center text-brand-black hover:opacity-70"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <h1 className="font-display text-2xl font-extrabold uppercase tracking-tight text-brand-black lg:text-3xl">
            CART ({itemCount})
          </h1>
        </div>
        <ShoppingBag className="h-5 w-5 text-brand-black" aria-hidden="true" />
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-start gap-4 border border-brand-border bg-brand-surface p-8 sm:p-12">
          <h2 className="font-display text-xl font-bold uppercase text-brand-black">
            Your bag is empty
          </h2>
          <p className="max-w-md text-sm text-brand-muted">
            Explore Drop 09 and add pieces from our archive to begin your order.
          </p>
          <Link to="/shop">
            <Button variant="primary">Explore Shop</Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_400px]">
          <div className="space-y-6">
            {hasUnavailableItems && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xs border border-brand-black/20 bg-brand-offwhite p-4 text-sm text-brand-black"
              >
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-display font-bold uppercase">Action Needed</p>
                  <p className="mt-0.5 text-xs text-brand-charcoal">
                    One or more items in your bag are out of stock or unavailable. Please remove
                    them before proceeding to checkout.
                  </p>
                </div>
              </div>
            )}

            <ul className="divide-y divide-brand-border">
              {items.map((item) => (
                <li key={item.variantId} className="flex items-center gap-4 py-5">
                  <Link
                    to={`/products/${item.slug}`}
                    className="h-25 w-20 shrink-0 overflow-hidden rounded-xs bg-brand-surface"
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={`/products/${item.slug}`}
                        className="font-display truncate text-sm font-extrabold text-brand-black hover:underline"
                      >
                        {item.name}
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeItem(item.variantId)}
                        aria-label={`Remove ${item.name} from bag`}
                        className="cursor-pointer p-1 text-brand-muted transition-colors hover:text-brand-black"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <p className="text-xs text-brand-muted">
                      SIZE: {item.size} &nbsp; COLOR: {item.colorName}
                    </p>

                    {item.availabilityIssue && (
                      <p className="text-xs font-medium text-brand-charcoal">
                        {item.availabilityIssue}
                      </p>
                    )}

                    <div className="mt-1 flex items-center justify-between">
                      <div className="inline-flex items-center gap-3 rounded-xs border border-brand-border px-2.5 py-1">
                        <button
                          type="button"
                          disabled={!item.isAvailable}
                          onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                          aria-label={`Decrease quantity for ${item.name}`}
                          className="cursor-pointer text-brand-muted hover:text-brand-black disabled:opacity-40"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <span className="font-display text-xs font-bold text-brand-black">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={!item.isAvailable || item.quantity >= item.maxStock}
                          onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                          aria-label={`Increase quantity for ${item.name}`}
                          className="cursor-pointer text-brand-muted hover:text-brand-black disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <p className="font-display text-[15px] font-extrabold text-brand-black">
                        {formatCurrencyInr(item.priceInr * item.quantity)}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            {/* Promo Code Bar matching Figma 2:526 */}
            <form onSubmit={handlePromoSubmit} className="space-y-2 pt-2">
              <div className="flex gap-3">
                <label htmlFor="cart-promo-code" className="sr-only">
                  Enter promo code
                </label>
                <input
                  id="cart-promo-code"
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  placeholder="ENTER PROMO CODE"
                  className="min-w-0 flex-1 rounded-xs bg-brand-surface px-4 py-3 text-xs tracking-wider uppercase text-brand-black placeholder:text-brand-muted focus:ring-1 focus:ring-brand-black focus:outline-none"
                />
                <Button type="submit" variant="primary" size="md" className="shrink-0">
                  APPLY
                </Button>
              </div>
              {promoCode && (
                <div className="flex items-center justify-between rounded-xs bg-brand-offwhite px-3 py-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-brand-black">
                    <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                    Code {promoCode} applied (-{formatCurrencyInr(discountInr)})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      removePromoCode();
                      setPromoFeedback(null);
                    }}
                    className="cursor-pointer font-medium underline hover:opacity-75"
                  >
                    Remove
                  </button>
                </div>
              )}
              {promoFeedback && (
                <p
                  role="status"
                  className={
                    promoFeedback.ok ? 'text-xs text-brand-black' : 'text-xs text-brand-muted'
                  }
                >
                  {promoFeedback.message}
                </p>
              )}
            </form>
          </div>

          <aside className="h-fit space-y-5 rounded-xs bg-brand-surface p-6">
            <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-brand-black">
              ORDER SUMMARY
            </h2>
            <div className="space-y-3 border-b border-brand-border pb-4 text-sm">
              <div className="flex justify-between text-brand-muted">
                <span>Subtotal</span>
                <span className="font-display font-bold text-brand-black">
                  {formatCurrencyInr(subtotalInr)}
                </span>
              </div>
              {discountInr > 0 && (
                <div className="flex justify-between text-brand-charcoal">
                  <span>Promo ({promoCode})</span>
                  <span className="font-display font-bold">-{formatCurrencyInr(discountInr)}</span>
                </div>
              )}
              <div className="flex justify-between text-brand-muted">
                <span>Shipping</span>
                <span className="font-display font-bold text-brand-black">
                  {shippingInr === 0 ? 'FREE' : formatCurrencyInr(shippingInr)}
                </span>
              </div>
              {giftWrapAvailable && (
                <div className="border-t border-brand-border/70 pt-3">
                  <label className="flex cursor-pointer items-start gap-2.5 text-xs">
                    <input
                      type="checkbox"
                      checked={giftWrap}
                      onChange={(e) => setGiftWrap(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-brand-black"
                    />
                    <span className="flex-1 leading-relaxed text-brand-black">
                      <span className="font-semibold">This is a gift — Add gift wrapping.</span>{' '}
                      <span className="font-mono-tech text-[11px] text-brand-muted">
                        (
                        {giftWrapConfiguredFeeInr === 0
                          ? 'Complimentary'
                          : `+${formatCurrencyInr(giftWrapConfiguredFeeInr)}`}
                        )
                      </span>
                    </span>
                  </label>
                  {giftWrap && (
                    <div className="mt-2 pl-6">
                      <label htmlFor="cart-gift-message" className="sr-only">
                        Optional gift note
                      </label>
                      <input
                        id="cart-gift-message"
                        type="text"
                        maxLength={240}
                        value={giftMessage}
                        onChange={(e) => setGiftMessage(e.target.value)}
                        placeholder="Optional gift note..."
                        className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-1.5 text-xs focus:border-brand-black focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              )}
              {giftWrap && (
                <div className="flex justify-between text-brand-muted">
                  <span>Gift Wrapping</span>
                  <span className="font-display font-bold text-brand-black">
                    {giftWrapFeeInr === 0 ? 'Complimentary' : formatCurrencyInr(giftWrapFeeInr)}
                  </span>
                </div>
              )}
            </div>
            <div className="flex items-baseline justify-between">
              <span className="font-display text-base font-bold text-brand-black">Total</span>
              <span className="font-display text-xl font-black text-brand-black">
                {formatCurrencyInr(totalInr)}
              </span>
            </div>
            <p className="text-xs text-brand-muted">
              Free shipping on orders above{' '}
              {formatCurrencyInr(storefrontSettings.freeShippingThresholdInr)}.{' '}
              {storefrontSettings.promoBannerEnabled && storefrontSettings.promoBannerCode ? (
                <>
                  Active code:{' '}
                  <strong className="text-brand-black">{storefrontSettings.promoBannerCode}</strong>
                  .
                </>
              ) : (
                <>
                  Demo promo code: <strong className="text-brand-black">NINE10</strong>.
                </>
              )}
            </p>
            <Button
              variant="primary"
              size="lg"
              disabled={hasUnavailableItems || itemCount === 0}
              onClick={() => navigate('/checkout')}
              className="w-full"
            >
              PROCEED TO CHECKOUT
            </Button>
          </aside>
        </div>
      )}
    </div>
  );
}
