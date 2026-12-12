import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/common/Button';
import { useCart } from '@/hooks/useCart';
import { useCatalog } from '@/hooks/useCatalog';
import { useReducedMotionPref } from '@/hooks/useReducedMotionPref';
import type { LookbookTile } from '@/types';
import { formatCurrencyInr } from '@/utils/format';

interface LookbookSectionProps {
  tiles: LookbookTile[];
}

export function LookbookSection({ tiles }: LookbookSectionProps) {
  const { products } = useCatalog();
  const { quickAddProduct, openDrawer } = useCart();
  const reducedMotion = useReducedMotionPref();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const activeTile = activeIndex !== null ? (tiles[activeIndex] ?? null) : null;

  const linkedProduct = useMemo(() => {
    if (!activeTile?.productSlug) return null;
    return products.find((p) => p.slug === activeTile.productSlug) ?? null;
  }, [activeTile, products]);

  useEffect(() => {
    if (activeIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveIndex(null);
      } else if (e.key === 'ArrowRight') {
        setActiveIndex((prev) => (prev === null ? null : (prev + 1) % tiles.length));
      } else if (e.key === 'ArrowLeft') {
        setActiveIndex((prev) => (prev === null ? null : (prev - 1 + tiles.length) % tiles.length));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeIndex, tiles.length]);

  if (tiles.length === 0) return null;

  return (
    <section
      aria-labelledby="lookbook-heading"
      className="mx-auto w-full max-w-360 px-6 pb-10 lg:px-16 lg:pb-16"
    >
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2 lg:mb-8">
        <div className="flex flex-col gap-1">
          <h2
            id="lookbook-heading"
            className="font-display text-lg font-extrabold uppercase tracking-tight text-brand-black lg:text-2xl lg:font-black"
          >
            THE LOOKBOOK
          </h2>
          <a
            href="https://instagram.com"
            target="_blank"
            rel="noreferrer"
            className="text-[13px] text-brand-muted transition-colors hover:text-brand-black lg:text-sm"
          >
            @NINE7EVEN.STUDIO
          </a>
        </div>
        <span className="text-[11px] tracking-[0.12em] uppercase text-brand-grey">
          Select any frame to inspect
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
        {tiles.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveIndex(idx)}
            aria-label={`Inspect lookbook frame ${item.caption || idx + 1}`}
            className="group relative block aspect-3/4 w-full cursor-pointer overflow-hidden border border-brand-border bg-brand-surface text-left"
          >
            <span className="font-mono-tech pointer-events-none absolute top-3 left-3 z-10 border border-white/25 bg-black/55 px-2 py-0.5 text-[9px] font-bold tracking-[0.16em] uppercase text-brand-offwhite backdrop-blur-xs">
              FRAME {String(idx + 1).padStart(2, '0')}
            </span>
            <img
              src={item.imageUrl}
              alt={item.alt}
              width={800}
              height={1067}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.19,1,0.22,1)] group-hover:scale-[1.03]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-linear-to-t from-black/65 via-black/10 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            />
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-4 text-brand-white opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
              <div className="min-w-0">
                {item.caption && (
                  <p className="font-display truncate text-xs font-bold tracking-wider uppercase">
                    {item.caption}
                  </p>
                )}
                <span className="text-[10px] tracking-[0.14em] uppercase text-brand-white/85">
                  {item.productSlug ? 'Shop the Look' : 'Inspect Frame'}
                </span>
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Lookbook Lightbox Dialog */}
      <AnimatePresence>
        {activeTile && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              aria-hidden="true"
              initial={reducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActiveIndex(null)}
              className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            />

            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Lookbook frame preview"
              initial={reducedMotion ? false : { opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.2 }}
              className="relative z-10 grid max-h-[90vh] w-full max-w-4xl grid-cols-1 overflow-hidden rounded-xs bg-brand-white shadow-2xl md:grid-cols-[1.2fr_1fr]"
            >
              <button
                type="button"
                onClick={() => setActiveIndex(null)}
                aria-label="Close lookbook viewer"
                className="absolute top-3 right-3 z-20 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-brand-white text-brand-black shadow-xs transition-colors hover:bg-brand-offwhite"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>

              <div className="relative flex aspect-square items-center justify-center bg-brand-black md:aspect-auto md:min-h-115">
                <img
                  src={activeTile.imageUrl}
                  alt={activeTile.alt}
                  className="h-full w-full object-cover"
                />
                {tiles.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveIndex((prev) =>
                          prev === null ? null : (prev - 1 + tiles.length) % tiles.length
                        )
                      }
                      aria-label="Previous lookbook frame"
                      className="absolute left-3 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-brand-white/90 text-brand-black transition-colors hover:bg-brand-white"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveIndex((prev) => (prev === null ? null : (prev + 1) % tiles.length))
                      }
                      aria-label="Next lookbook frame"
                      className="absolute right-3 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-brand-white/90 text-brand-black transition-colors hover:bg-brand-white"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </>
                )}
              </div>

              <div className="flex flex-col justify-between gap-6 p-6 sm:p-8">
                <div className="space-y-3">
                  <p className="font-display text-[11px] font-bold tracking-[0.16em] uppercase text-brand-muted">
                    NINE7EVEN® Lookbook · {(activeIndex ?? 0) + 1} / {tiles.length}
                  </p>
                  <h3 className="font-display text-2xl font-black uppercase tracking-tight text-brand-black">
                    {activeTile.caption || 'Editorial Silhouette'}
                  </h3>
                  <p className="text-xs leading-relaxed text-brand-muted">{activeTile.alt}</p>
                </div>

                {linkedProduct ? (
                  <div className="space-y-3 border-t border-brand-border pt-4">
                    <p className="font-display text-[11px] font-bold tracking-[0.12em] uppercase text-brand-muted">
                      Featured Piece
                    </p>
                    <div className="flex items-center gap-3">
                      {linkedProduct.images[0] && (
                        <img
                          src={linkedProduct.images[0]}
                          alt={linkedProduct.name}
                          className="h-16 w-14 rounded-xs bg-brand-surface object-cover"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-display truncate text-sm font-bold uppercase text-brand-black">
                          {linkedProduct.name}
                        </p>
                        <p className="text-xs font-semibold text-brand-muted">
                          {formatCurrencyInr(linkedProduct.priceInr)}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        onClick={() => {
                          quickAddProduct(linkedProduct);
                          setActiveIndex(null);
                          openDrawer();
                        }}
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Quick Add</span>
                      </Button>
                      <Link
                        to={`/products/${linkedProduct.slug}`}
                        onClick={() => setActiveIndex(null)}
                        className="font-display inline-flex h-9 items-center rounded-xs border border-brand-border px-4 text-[11px] font-bold uppercase tracking-[0.06em] text-brand-black transition-colors hover:border-brand-black"
                      >
                        View Details
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="border-t border-brand-border pt-4">
                    <Link
                      to="/shop"
                      onClick={() => setActiveIndex(null)}
                      className="font-display inline-flex h-11 w-full items-center justify-center rounded-xs bg-brand-black px-6 text-xs font-bold uppercase tracking-[0.08em] text-brand-white transition-colors hover:bg-brand-charcoal"
                    >
                      Explore Full Drop
                    </Link>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}
