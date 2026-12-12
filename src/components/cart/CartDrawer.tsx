import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/common/Button';
import { useCart } from '@/hooks/useCart';
import { useCatalog } from '@/hooks/useCatalog';
import { useReducedMotionPref } from '@/hooks/useReducedMotionPref';
import { trackViewCart } from '@/services/analytics';
import { formatCurrencyInr } from '@/utils/format';

export function CartDrawer() {
  const {
    items,
    itemCount,
    subtotalInr,
    discountInr,
    shippingInr,
    giftWrap,
    giftWrapFeeInr,
    totalInr,
    hasUnavailableItems,
    isDrawerOpen,
    closeDrawer,
    addItem,
    updateQuantity,
    removeItem,
  } = useCart();
  const { storefrontSettings, products } = useCatalog();
  const navigate = useNavigate();
  const reducedMotion = useReducedMotionPref();
  const freeThreshold = storefrontSettings.freeShippingThresholdInr;
  const discountedSubtotal = Math.max(0, subtotalInr - discountInr);
  const amountToFreeShipping = Math.max(0, freeThreshold - discountedSubtotal);

  const recommendedUpgrades = useMemo(() => {
    const inCartIds = new Set(items.map((i) => i.productId));
    return products
      .filter(
        (p) => p.isAvailable && !inCartIds.has(p.id) && p.variants.some((v) => v.stockQuantity > 0)
      )
      .slice(0, 2);
  }, [items, products]);

  const trackedOpenRef = useRef(false);

  useEffect(() => {
    if (!isDrawerOpen) {
      trackedOpenRef.current = false;
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeDrawer();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDrawerOpen, closeDrawer]);

  useEffect(() => {
    if (!isDrawerOpen || trackedOpenRef.current || items.length === 0) return;
    trackedOpenRef.current = true;
    trackViewCart({
      valueInr: subtotalInr,
      items: items.map((i) => ({
        productId: i.productId,
        name: i.name,
        variant: `${i.colorName} / ${i.size}`,
        priceInr: i.priceInr,
        quantity: i.quantity,
      })),
    });
  }, [isDrawerOpen, items, subtotalInr]);

  const handleCheckout = () => {
    closeDrawer();
    navigate('/checkout');
  };

  return (
    <AnimatePresence>
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            aria-hidden="true"
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={closeDrawer}
            className="fixed inset-0 bg-black/45"
          />

          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Shopping bag drawer"
            initial={reducedMotion ? false : { x: '100%' }}
            animate={{ x: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { x: '100%' }}
            transition={{ duration: 0.25, ease: [0.19, 1, 0.22, 1] }}
            className="relative z-10 flex h-full w-full max-w-md flex-col bg-brand-white text-brand-black shadow-2xl overscroll-contain"
          >
            <div className="flex h-16 items-center justify-between border-b border-brand-border px-6">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                <h2 className="font-display text-sm font-extrabold tracking-wider uppercase">
                  YOUR BAG ({itemCount})
                </h2>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close shopping bag"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center text-brand-black hover:opacity-70"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
                  <p className="font-display text-lg font-bold uppercase text-brand-black">
                    Your bag is empty
                  </p>
                  <p className="max-w-xs text-sm text-brand-muted">
                    Browse Drop 09 and add sample pieces to preview your bag and test checkout.
                  </p>
                  <Button
                    variant="primary"
                    onClick={() => {
                      closeDrawer();
                      navigate('/shop');
                    }}
                  >
                    Shop Collection
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  {hasUnavailableItems && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-xs border border-brand-black/20 bg-brand-offwhite p-3 text-xs text-brand-black"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        Some items in your bag are unavailable or out of stock. Remove them before
                        proceeding to checkout.
                      </span>
                    </div>
                  )}

                  <ul className="divide-y divide-brand-border">
                    {items.map((item) => (
                      <li key={item.variantId} className="flex gap-4 py-4">
                        <Link
                          to={`/products/${item.slug}`}
                          onClick={closeDrawer}
                          className="h-24 w-20 shrink-0 overflow-hidden bg-brand-surface"
                        >
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            width={160}
                            height={192}
                            className="h-full w-full object-cover"
                          />
                        </Link>

                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <Link
                                to={`/products/${item.slug}`}
                                onClick={closeDrawer}
                                className="font-display truncate text-sm font-bold text-brand-black hover:underline"
                              >
                                {item.name}
                              </Link>
                              <button
                                type="button"
                                onClick={() => removeItem(item.variantId)}
                                aria-label={`Remove ${item.name}`}
                                className="cursor-pointer p-0.5 text-brand-muted hover:text-brand-black"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                            <p className="mt-0.5 text-xs text-brand-muted">
                              SIZE: {item.size} · COLOR: {item.colorName}
                            </p>
                            {item.availabilityIssue && (
                              <p className="mt-1 text-[11px] font-medium text-brand-charcoal">
                                {item.availabilityIssue}
                              </p>
                            )}
                          </div>

                          <div className="mt-2 flex items-center justify-between">
                            <div className="inline-flex items-center gap-3 border border-brand-border px-2 py-1">
                              <button
                                type="button"
                                disabled={!item.isAvailable}
                                onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                                aria-label={`Decrease quantity of ${item.name}`}
                                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center text-brand-muted hover:text-brand-black disabled:opacity-40"
                              >
                                <Minus className="h-3 w-3" aria-hidden="true" />
                              </button>
                              <span className="font-display tabular-nums text-xs font-bold">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                disabled={!item.isAvailable || item.quantity >= item.maxStock}
                                onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                                aria-label={`Increase quantity of ${item.name}`}
                                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center text-brand-muted hover:text-brand-black disabled:opacity-40"
                              >
                                <Plus className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </div>

                            <span className="font-display tabular-nums text-sm font-bold">
                              {formatCurrencyInr(item.priceInr * item.quantity)}
                            </span>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>

                  {recommendedUpgrades.length > 0 && (
                    <div className="mt-4 space-y-2.5 border-t border-brand-border pt-4">
                      <p className="font-display text-[11px] font-bold tracking-[0.14em] uppercase text-brand-muted">
                        Complete the Uniform
                      </p>
                      <div className="space-y-2">
                        {recommendedUpgrades.map((prod) => {
                          const firstAvail = prod.variants.find((v) => v.stockQuantity > 0);
                          if (!firstAvail) return null;
                          return (
                            <div
                              key={prod.id}
                              className="flex items-center justify-between gap-3 rounded-xs border border-brand-border bg-brand-surface p-2.5"
                            >
                              <Link
                                to={`/products/${prod.slug}`}
                                onClick={closeDrawer}
                                className="flex min-w-0 flex-1 items-center gap-2.5"
                              >
                                <img
                                  src={prod.images[0] || '/images/hero-mobile.png'}
                                  alt={prod.name}
                                  className="h-12 w-10 shrink-0 object-cover"
                                />
                                <div className="min-w-0">
                                  <p className="font-display truncate text-xs font-bold uppercase text-brand-black">
                                    {prod.name}
                                  </p>
                                  <p className="text-[11px] text-brand-muted">
                                    {firstAvail.size} · {formatCurrencyInr(prod.priceInr)}
                                  </p>
                                </div>
                              </Link>
                              <button
                                type="button"
                                onClick={() => addItem(prod, firstAvail, 1)}
                                className="font-display shrink-0 cursor-pointer rounded-xs border border-brand-black bg-brand-white px-2.5 py-1.5 text-[10px] font-bold uppercase text-brand-black hover:bg-brand-black hover:text-brand-white"
                              >
                                + Add
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {items.length > 0 && (
              <div className="space-y-4 border-t border-brand-border bg-brand-surface p-6">
                {freeThreshold > 0 && (
                  <div className="space-y-1.5 border-b border-brand-border pb-3">
                    <p className="text-[11px] font-medium text-brand-charcoal">
                      {amountToFreeShipping === 0
                        ? 'Complimentary shipping unlocked.'
                        : `Add ${formatCurrencyInr(amountToFreeShipping)} more for complimentary shipping.`}
                    </p>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-brand-border">
                      <div
                        className="h-full bg-brand-black transition-all duration-300"
                        style={{
                          width: `${Math.min(100, Math.round((discountedSubtotal / freeThreshold) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-brand-muted">
                    <span>Subtotal</span>
                    <span className="font-display font-bold text-brand-black">
                      {formatCurrencyInr(subtotalInr)}
                    </span>
                  </div>
                  {discountInr > 0 && (
                    <div className="flex justify-between text-brand-charcoal">
                      <span>Preview Discount</span>
                      <span className="font-display font-bold">
                        -{formatCurrencyInr(discountInr)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-brand-muted">
                    <span>Shipping</span>
                    <span className="font-display font-bold text-brand-black">
                      {shippingInr === 0 ? 'FREE' : formatCurrencyInr(shippingInr)}
                    </span>
                  </div>
                  {giftWrap && (
                    <div className="flex justify-between text-brand-muted">
                      <span>Gift Wrapping</span>
                      <span className="font-display font-bold text-brand-black">
                        {giftWrapFeeInr === 0 ? 'Complimentary' : formatCurrencyInr(giftWrapFeeInr)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-brand-border pt-2">
                    <span className="font-display font-bold text-brand-black">Total</span>
                    <span className="font-display tabular-nums text-lg font-black text-brand-black">
                      {formatCurrencyInr(totalInr)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Link
                    to="/cart"
                    onClick={closeDrawer}
                    className="font-display inline-flex h-12 items-center justify-center rounded-xs border border-brand-black bg-brand-white text-xs font-bold tracking-[0.06em] uppercase text-brand-black transition-colors hover:bg-brand-offwhite"
                  >
                    View Bag
                  </Link>
                  <Button
                    variant="primary"
                    size="md"
                    disabled={hasUnavailableItems || itemCount === 0}
                    onClick={handleCheckout}
                    className="w-full"
                  >
                    Checkout
                  </Button>
                </div>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
