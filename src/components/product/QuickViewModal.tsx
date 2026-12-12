import { AnimatePresence, motion } from 'framer-motion';
import { Check, ExternalLink, ShoppingBag, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/common/Button';
import { useCart } from '@/hooks/useCart';
import { useReducedMotionPref } from '@/hooks/useReducedMotionPref';
import type { Product } from '@/types';
import { cn } from '@/utils/cn';
import { formatCurrencyInr } from '@/utils/format';

interface QuickViewModalProps {
  product: Product | null;
  onClose: () => void;
}

export function QuickViewModal({ product, onClose }: QuickViewModalProps) {
  const reducedMotion = useReducedMotionPref();

  useEffect(() => {
    if (!product) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [product, onClose]);

  return (
    <AnimatePresence>
      {product && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            aria-hidden="true"
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`Quick view ${product.name}`}
            initial={reducedMotion ? false : { opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.19, 1, 0.22, 1] }}
            className="relative z-10 max-h-[90vh] w-full overflow-y-auto bg-brand-white shadow-2xl overscroll-contain sm:max-w-3xl"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close quick view"
              className="absolute top-3 right-3 z-20 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-brand-white/90 text-brand-black transition-colors hover:bg-brand-offwhite"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

            <QuickViewBody key={product.id} product={product} onClose={onClose} />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

function QuickViewBody({ product, onClose }: { product: Product; onClose: () => void }) {
  const { addItem, openDrawer } = useCart();

  const colors = useMemo(
    () => Array.from(new Map(product.variants.map((v) => [v.colorName, v.colorHex])).entries()),
    [product.variants]
  );

  const firstInStock =
    product.variants.find((v) => v.stockQuantity > 0) ?? product.variants[0] ?? null;

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedColor, setSelectedColor] = useState(firstInStock?.colorName ?? '');
  const [selectedSize, setSelectedSize] = useState(firstInStock?.size ?? '');
  const [added, setAdded] = useState(false);

  const sizesForColor = useMemo(() => {
    const matching = product.variants.filter((v) => v.colorName === selectedColor);
    return matching.length > 0 ? matching : product.variants;
  }, [product.variants, selectedColor]);

  const activeVariant = useMemo(
    () =>
      sizesForColor.find((v) => v.size === selectedSize) ??
      sizesForColor.find((v) => v.stockQuantity > 0) ??
      sizesForColor[0] ??
      null,
    [sizesForColor, selectedSize]
  );

  const canBuy = Boolean(product.isAvailable && activeVariant && activeVariant.stockQuantity > 0);
  const images = product.images.length > 0 ? product.images : ['/images/cat-oversized.png'];

  const handleColorSelect = (colorName: string) => {
    setSelectedColor(colorName);
    const matching = product.variants.filter((v) => v.colorName === colorName);
    const preferred =
      matching.find((v) => v.size === selectedSize && v.stockQuantity > 0) ??
      matching.find((v) => v.stockQuantity > 0) ??
      matching[0];
    if (preferred) {
      setSelectedSize(preferred.size);
    }
  };

  const handleAdd = () => {
    if (!canBuy || !activeVariant) return;
    addItem(product, activeVariant, 1);
    setAdded(true);
    window.setTimeout(() => {
      setAdded(false);
      onClose();
      openDrawer();
    }, 450);
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr]">
      {/* Image Gallery */}
      <div className="flex flex-col gap-3 bg-brand-surface p-4 sm:p-6">
        <div className="aspect-3/4 overflow-hidden rounded-xs bg-brand-white">
          <img
            src={images[selectedImageIdx] ?? images[0]}
            alt={product.name}
            className="h-full w-full object-cover"
          />
        </div>

        {images.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {images.map((img, idx) => (
              <button
                key={`${img}-${idx}`}
                type="button"
                onClick={() => setSelectedImageIdx(idx)}
                aria-label={`View image ${idx + 1}`}
                className={cn(
                  'h-14 w-12 shrink-0 cursor-pointer overflow-hidden rounded-xs border transition-colors',
                  idx === selectedImageIdx ? 'border-brand-black' : 'border-brand-border opacity-70'
                )}
              >
                <img src={img} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Product Details */}
      <div className="flex flex-col justify-between gap-6 p-6 sm:p-8">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <p className="font-display text-[11px] font-bold tracking-[0.14em] uppercase text-brand-muted">
              {product.category}
            </p>
            <h2 className="font-display text-2xl font-black uppercase tracking-tight text-brand-black">
              {product.name}
            </h2>
            <div className="flex items-baseline gap-2.5">
              <span className="font-display text-lg font-extrabold text-brand-black">
                {formatCurrencyInr(product.priceInr)}
              </span>
              {product.compareAtPriceInr && product.compareAtPriceInr > product.priceInr && (
                <span className="text-xs text-brand-grey line-through">
                  {formatCurrencyInr(product.compareAtPriceInr)}
                </span>
              )}
            </div>
          </div>

          {product.description && (
            <p className="line-clamp-3 text-xs leading-relaxed text-brand-muted">
              {product.description}
            </p>
          )}

          {/* Colors */}
          {colors.length > 0 && (
            <div className="space-y-2">
              <p className="font-display text-[11px] font-bold tracking-[0.08em] uppercase text-brand-black">
                Colour: <span className="font-normal text-brand-muted">{selectedColor}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {colors.map(([name, hex]) => {
                  const active = name === selectedColor;
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => handleColorSelect(name)}
                      aria-label={`Select color ${name}`}
                      aria-pressed={active}
                      className={cn(
                        'flex cursor-pointer items-center gap-1.5 rounded-xs border px-2.5 py-1.5 text-xs transition-colors',
                        active
                          ? 'border-brand-black bg-brand-offwhite font-semibold'
                          : 'border-brand-border hover:border-brand-black'
                      )}
                    >
                      <span
                        className="inline-block h-3 w-3 rounded-full border border-black/15"
                        style={{ backgroundColor: hex }}
                      />
                      <span>{name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Sizes */}
          {sizesForColor.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="font-display text-[11px] font-bold tracking-[0.08em] uppercase text-brand-black">
                  Size
                </p>
                {activeVariant &&
                  (activeVariant.stockQuantity <= 0 || activeVariant.stockQuantity <= 5) && (
                    <span className="font-mono-tech text-[11px] font-bold text-brand-black">
                      {activeVariant.stockQuantity > 0
                        ? `Only ${activeVariant.stockQuantity} left in size ${activeVariant.size}`
                        : 'Out of Stock'}
                    </span>
                  )}
              </div>
              <div className="flex flex-wrap gap-2">
                {sizesForColor.map((variant) => {
                  const active = activeVariant?.id === variant.id;
                  const out = variant.stockQuantity <= 0;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      disabled={out}
                      onClick={() => setSelectedSize(variant.size)}
                      aria-pressed={active}
                      className={cn(
                        'font-display min-w-11 cursor-pointer rounded-xs border px-3 py-2 text-xs font-bold uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-35',
                        active
                          ? 'border-brand-black bg-brand-black text-brand-white'
                          : 'border-brand-border bg-brand-white text-brand-black hover:border-brand-black'
                      )}
                    >
                      {variant.size}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2.5 border-t border-brand-border pt-4">
          <Button variant="primary" disabled={!canBuy} onClick={handleAdd}>
            {added ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Added to Bag</span>
              </>
            ) : canBuy ? (
              <>
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                <span>Add to Bag — {formatCurrencyInr(product.priceInr)}</span>
              </>
            ) : (
              <span>Out of Stock</span>
            )}
          </Button>

          <Link
            to={`/products/${product.slug}`}
            onClick={onClose}
            className="font-display inline-flex h-11 items-center justify-center gap-2 rounded-xs border border-brand-border text-xs font-bold tracking-[0.06em] uppercase text-brand-black transition-colors hover:border-brand-black"
          >
            <span>View Full Product Details</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
