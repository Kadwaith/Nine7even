import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Expand, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useReducedMotionPref } from '@/hooks/useReducedMotionPref';
import { cn } from '@/utils/cn';

interface ProductGalleryProps {
  images: string[];
  productName: string;
}

/**
 * Editorial atelier lookbook gallery:
 * - Desktop: Vertical borderless stacked / 2-column garment & fabric detail plates.
 * - Mobile: Edge-to-edge horizontal swipeable 3:4 carousel with hairline progress bars.
 * - Click any frame to inspect in fullscreen lightbox with keyboard & magnify controls.
 */
export function ProductGallery({ images, productName }: ProductGalleryProps) {
  const safeImages = images.length > 0 ? images : ['/images/cat-oversized.png'];
  const reducedMotion = useReducedMotionPref();

  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxZoomed, setLightboxZoomed] = useState(false);
  const mobileTrackRef = useRef<HTMLDivElement>(null);

  const boundedIndex = Math.min(activeIndex, safeImages.length - 1);
  const currentImage = safeImages[boundedIndex] ?? safeImages[0];

  useEffect(() => {
    if (!lightboxOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxOpen(false);
        setLightboxZoomed(false);
      } else if (e.key === 'ArrowRight' && safeImages.length > 1) {
        setActiveIndex((prev) => (prev + 1) % safeImages.length);
        setLightboxZoomed(false);
      } else if (e.key === 'ArrowLeft' && safeImages.length > 1) {
        setActiveIndex((prev) => (prev - 1 + safeImages.length) % safeImages.length);
        setLightboxZoomed(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxOpen, safeImages.length]);

  const handleMobileScroll = () => {
    const el = mobileTrackRef.current;
    if (!el || el.clientWidth === 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== activeIndex && idx >= 0 && idx < safeImages.length) {
      setActiveIndex(idx);
    }
  };

  const openLightboxAt = (idx: number) => {
    setActiveIndex(idx);
    setLightboxZoomed(false);
    setLightboxOpen(true);
  };

  return (
    <div>
      {/* Mobile Swipeable Full-Bleed Carousel */}
      <div className="lg:hidden">
        <div
          ref={mobileTrackRef}
          onScroll={handleMobileScroll}
          className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto bg-brand-surface"
        >
          {safeImages.map((img, idx) => (
            <button
              key={`${img}-${idx}`}
              type="button"
              onClick={() => openLightboxAt(idx)}
              aria-label={`Inspect image ${idx + 1} of ${safeImages.length} for ${productName}`}
              className="relative aspect-3/4 w-full shrink-0 snap-center overflow-hidden"
            >
              <img
                src={img}
                alt={idx === 0 ? productName : `${productName} view ${idx + 1}`}
                width={900}
                height={1200}
                fetchPriority={idx === 0 ? 'high' : undefined}
                loading={idx === 0 ? 'eager' : 'lazy'}
                decoding="async"
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>

        {safeImages.length > 1 && (
          <div className="mt-3 flex items-center justify-between gap-4 px-1">
            <div className="flex flex-1 gap-1.5" role="tablist" aria-label="Product photos">
              {safeImages.map((img, idx) => (
                <button
                  key={`m-ind-${img}-${idx}`}
                  type="button"
                  role="tab"
                  aria-selected={idx === boundedIndex}
                  aria-label={`View image ${idx + 1}`}
                  onClick={() => {
                    setActiveIndex(idx);
                    mobileTrackRef.current?.scrollTo({
                      left: idx * (mobileTrackRef.current?.clientWidth ?? 0),
                      behavior: 'smooth',
                    });
                  }}
                  className={cn(
                    'h-0.5 flex-1 cursor-pointer transition-colors',
                    idx === boundedIndex ? 'bg-brand-black' : 'bg-brand-border'
                  )}
                />
              ))}
            </div>
            <span className="font-display tabular-nums text-[10px] font-bold tracking-[0.14em] uppercase text-brand-muted">
              {String(boundedIndex + 1).padStart(2, '0')} /{' '}
              {String(safeImages.length).padStart(2, '0')}
            </span>
          </div>
        )}
      </div>

      {/* Desktop Atelier Stacked Lookbook Plates */}
      <div
        className={cn(
          'hidden lg:grid lg:gap-3',
          safeImages.length >= 3 ? 'lg:grid-cols-2' : 'lg:grid-cols-1'
        )}
      >
        {safeImages.map((img, idx) => {
          const isLead = idx === 0 && safeImages.length >= 3;
          return (
            <button
              key={`desk-${img}-${idx}`}
              type="button"
              onClick={() => openLightboxAt(idx)}
              aria-label={`Inspect image ${idx + 1} of ${productName}`}
              className={cn(
                'group relative aspect-3/4 w-full cursor-zoom-in overflow-hidden bg-brand-surface text-left',
                isLead && 'lg:col-span-2 lg:aspect-[4/4.2]'
              )}
            >
              <img
                src={img}
                alt={idx === 0 ? productName : `${productName} detail ${idx + 1}`}
                width={1080}
                height={1440}
                fetchPriority={idx === 0 ? 'high' : undefined}
                loading={idx < 2 ? 'eager' : 'lazy'}
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.19,1,0.22,1)] group-hover:scale-[1.02]"
              />
              <span className="font-display pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1.5 bg-brand-white/90 px-2.5 py-1.5 text-[10px] font-bold tracking-[0.12em] uppercase text-brand-black opacity-0 backdrop-blur-xs transition-opacity duration-200 group-hover:opacity-100">
                <Expand className="h-3 w-3" aria-hidden="true" />
                <span>Inspect</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Fullscreen Zoomable Lightbox */}
      <AnimatePresence>
        {lightboxOpen && (
          <div className="fixed inset-0 z-50 flex flex-col bg-brand-black/96 text-brand-white overscroll-contain">
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
              <p className="font-display tabular-nums text-xs font-bold tracking-[0.14em] uppercase">
                {productName} · {boundedIndex + 1} / {safeImages.length}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLightboxZoomed((prev) => !prev)}
                  aria-label={lightboxZoomed ? 'Zoom out' : 'Zoom in'}
                  className="font-display inline-flex h-10 cursor-pointer items-center gap-1.5 border border-white/25 px-3 text-[11px] font-bold uppercase transition-colors hover:bg-white/10"
                >
                  {lightboxZoomed ? (
                    <>
                      <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Fit</span>
                    </>
                  ) : (
                    <>
                      <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Magnify</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLightboxOpen(false);
                    setLightboxZoomed(false);
                  }}
                  aria-label="Close fullscreen gallery"
                  className="inline-flex h-10 w-10 cursor-pointer items-center justify-center border border-white/25 transition-colors hover:bg-white/10"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <motion.div
              initial={reducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="relative flex flex-1 items-center justify-center overflow-auto p-4 sm:p-8"
            >
              <AnimatePresence initial={false} mode="wait">
                <motion.img
                  key={currentImage}
                  src={currentImage}
                  alt={productName}
                  initial={reducedMotion ? false : { opacity: 0, scale: 1.012 }}
                  animate={{ opacity: 1, scale: lightboxZoomed ? 1.5 : 1 }}
                  exit={reducedMotion ? undefined : { opacity: 0, scale: 0.992 }}
                  transition={{ duration: reducedMotion ? 0.01 : 0.28, ease: [0.19, 1, 0.22, 1] }}
                  onClick={() => setLightboxZoomed((prev) => !prev)}
                  className={cn(
                    'max-h-full max-w-full object-contain',
                    lightboxZoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'
                  )}
                />
              </AnimatePresence>

              {safeImages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveIndex((prev) => (prev - 1 + safeImages.length) % safeImages.length);
                      setLightboxZoomed(false);
                    }}
                    aria-label="Previous image"
                    className="fixed top-1/2 left-4 inline-flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center bg-brand-white text-brand-black"
                  >
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveIndex((prev) => (prev + 1) % safeImages.length);
                      setLightboxZoomed(false);
                    }}
                    aria-label="Next image"
                    className="fixed top-1/2 right-4 inline-flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center bg-brand-white text-brand-black"
                  >
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </>
              )}
            </motion.div>

            {safeImages.length > 1 && (
              <div className="flex justify-center gap-2 overflow-x-auto border-t border-white/10 px-6 py-3">
                {safeImages.map((img, idx) => (
                  <button
                    key={`lb-${img}-${idx}`}
                    type="button"
                    onClick={() => {
                      setActiveIndex(idx);
                      setLightboxZoomed(false);
                    }}
                    aria-label={`Select plate ${idx + 1}`}
                    className={cn(
                      'h-14 w-12 shrink-0 cursor-pointer overflow-hidden border transition-opacity',
                      idx === boundedIndex
                        ? 'border-brand-white opacity-100'
                        : 'border-white/20 opacity-50'
                    )}
                  >
                    <img src={img} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
