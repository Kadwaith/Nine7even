import { Check, Eye, Heart } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '@/hooks/useCart';
import { useQuickView } from '@/hooks/useQuickView';
import { useWishlist } from '@/hooks/useWishlist';
import { trackSelectItem } from '@/services/analytics';
import type { Product } from '@/types';
import { cn } from '@/utils/cn';
import { formatCurrencyInr } from '@/utils/format';

interface ProductCardProps {
  product: Product;
  compact?: boolean;
  listId?: string;
  listName?: string;
  index?: number;
}

export function ProductCard({
  product,
  compact = false,
  listId = 'catalog',
  listName = 'Catalog',
  index,
}: ProductCardProps) {
  const { addItem } = useCart();
  const { openQuickView } = useQuickView();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const [addedSize, setAddedSize] = useState<string | null>(null);
  const wishlisted = isWishlisted(product.id);

  const uniqueColors = Array.from(
    new Map(product.variants.map((v) => [v.colorName, v.colorHex])).entries()
  );

  const availableSizes = Array.from(
    new Set(product.variants.filter((v) => v.stockQuantity > 0).map((v) => v.size))
  ).slice(0, 5);

  const totalStock = product.variants.reduce((sum, v) => sum + v.stockQuantity, 0);
  const inStock = product.isAvailable && availableSizes.length > 0;
  const lowStock = inStock && totalStock <= 5;
  const primaryImage = product.images[0] || '/images/cat-oversized.png';
  const secondaryImage = product.images[1];

  const handleQuickSizeAdd = (e: React.MouseEvent<HTMLButtonElement>, size: string) => {
    e.preventDefault();
    e.stopPropagation();
    const variant = product.variants.find((v) => v.size === size && v.stockQuantity > 0);
    if (!variant) return;
    addItem(product, variant, 1);
    setAddedSize(size);
    window.setTimeout(() => setAddedSize(null), 1300);
  };

  return (
    <article className="group flex h-full flex-col border border-brand-border bg-brand-white transition-colors duration-200 hover:border-brand-black/45">
      {/* Studio Contact-Sheet Frame */}
      <div className="relative aspect-3/4 w-full overflow-hidden border-b border-brand-border bg-brand-surface">
        <Link
          to={`/products/${product.slug}`}
          viewTransition
          onClick={() => trackSelectItem({ product, listId, listName, index })}
          className="block h-full w-full"
          aria-label={`View ${product.name}`}
        >
          <img
            src={primaryImage}
            alt={product.name}
            width={900}
            height={1200}
            loading="lazy"
            decoding="async"
            className={cn(
              'h-full w-full object-cover transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.19,1,0.22,1)] group-hover:scale-[1.02]',
              secondaryImage && 'lg:group-hover:opacity-0'
            )}
          />
          {secondaryImage && (
            <img
              src={secondaryImage}
              alt=""
              width={900}
              height={1200}
              aria-hidden="true"
              loading="lazy"
              decoding="async"
              className="pointer-events-none absolute inset-0 hidden h-full w-full object-cover opacity-0 transition-opacity duration-500 ease-[cubic-bezier(0.19,1,0.22,1)] group-hover:opacity-100 lg:block"
            />
          )}
        </Link>

        {!inStock ? (
          <span className="font-display pointer-events-none absolute top-3 left-3 bg-brand-offwhite/95 px-2.5 py-1 text-[10px] font-bold tracking-[0.12em] uppercase text-brand-black">
            Sold Out
          </span>
        ) : lowStock ? (
          <span className="font-display pointer-events-none absolute top-3 left-3 border border-brand-black/15 bg-brand-offwhite/95 px-2.5 py-1 text-[10px] font-bold tracking-[0.12em] uppercase text-brand-black">
            Low Stock · {totalStock}
          </span>
        ) : null}

        {/* Desktop subtle hover/focus-within actions — hidden from mobile photo surface */}
        <div className="absolute top-2 right-2 hidden items-center gap-0.5 lg:flex">
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              toggleWishlist(product.id);
            }}
            aria-label={
              wishlisted
                ? `Remove ${product.name} from wishlist`
                : `Save ${product.name} to wishlist`
            }
            aria-pressed={wishlisted}
            className={cn(
              'inline-flex h-11 w-11 cursor-pointer items-center justify-center transition-opacity duration-200 focus-visible:opacity-100',
              wishlisted
                ? 'opacity-100'
                : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
            )}
          >
            <span
              className={cn(
                'inline-flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-xs transition-colors',
                wishlisted
                  ? 'border-brand-black bg-brand-black text-brand-white'
                  : 'border-brand-border bg-brand-white/90 text-brand-black hover:border-brand-black'
              )}
            >
              <Heart
                className={cn('h-3.5 w-3.5', wishlisted && 'fill-current')}
                aria-hidden="true"
              />
            </span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              openQuickView(product);
            }}
            aria-label={`Quick view ${product.name}`}
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-brand-border bg-brand-white/90 text-brand-black backdrop-blur-xs transition-colors hover:border-brand-black">
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </button>
        </div>

        {/* Desktop quick-size selector revealed quietly at bottom edge on hover */}
        {inStock && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden translate-y-2 items-center justify-center gap-1 border-t border-brand-border/80 bg-brand-white/92 px-2 py-2 opacity-0 backdrop-blur-xs transition-[transform,opacity] duration-250 ease-[cubic-bezier(0.19,1,0.22,1)] group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:translate-y-0 group-focus-within:opacity-100 lg:flex">
            {addedSize ? (
              <span className="font-display inline-flex items-center gap-1 py-1 text-[10px] font-bold tracking-[0.12em] uppercase text-brand-black">
                <Check className="h-3 w-3" aria-hidden="true" />
                <span>Added {addedSize}</span>
              </span>
            ) : (
              availableSizes.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={(e) => handleQuickSizeAdd(e, size)}
                  aria-label={`Quick add ${product.name} in size ${size}`}
                  className="font-display min-h-8 min-w-8 cursor-pointer px-2 text-[11px] font-bold tracking-[0.06em] uppercase text-brand-black transition-colors hover:bg-brand-black hover:text-brand-white"
                >
                  {size}
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Studio Specification Footer */}
      <div className="flex flex-1 flex-col justify-between gap-2 p-3.5">
        <div className="space-y-1">
          <p className="font-mono-tech text-[9px] font-bold tracking-[0.16em] uppercase text-brand-muted">
            {product.category}
            {typeof index === 'number' ? ` // ${String(index + 1).padStart(2, '0')}` : ''}
          </p>
          <div
            className={cn(
              'flex items-baseline justify-between gap-2',
              compact && 'flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-2'
            )}
          >
            <Link
              to={`/products/${product.slug}`}
              viewTransition
              onClick={() => trackSelectItem({ product, listId, listName, index })}
              className="font-display truncate text-[13px] font-extrabold uppercase tracking-tight text-brand-black transition-colors hover:text-brand-muted"
            >
              {product.name}
            </Link>
            <span className="font-mono-tech shrink-0 text-[12px] font-bold text-brand-black">
              {formatCurrencyInr(product.priceInr)}
            </span>
          </div>
        </div>

        <div className="flex min-h-9 items-center justify-between gap-2">
          <div className="flex items-center gap-1.5" aria-label="Available colors">
            {uniqueColors.map(([name, hex]) => (
              <span
                key={name}
                title={name}
                className="inline-block h-2.5 w-2.5 rounded-full border border-black/20"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>

          {/* Mobile/Touch Clean Action Triggers outside photography */}
          <div className="flex items-center lg:hidden">
            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              aria-label={
                wishlisted
                  ? `Remove ${product.name} from wishlist`
                  : `Save ${product.name} to wishlist`
              }
              aria-pressed={wishlisted}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center text-brand-black"
            >
              <Heart className={cn('h-4 w-4', wishlisted && 'fill-current')} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => openQuickView(product)}
              aria-label={`Quick view ${product.name}`}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center text-brand-muted hover:text-brand-black"
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
