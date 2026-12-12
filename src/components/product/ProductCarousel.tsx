import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef } from 'react';
import { ProductCard } from '@/components/product/ProductCard';
import type { Product } from '@/types';

interface ProductCarouselProps {
  products: Product[];
  label: string;
}

/**
 * Horizontal snap-scroll product carousel with keyboard & click controls,
 * pairing mobile touch swipe with desktop directional navigation.
 */
export function ProductCarousel({ products, label }: ProductCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);

  const scrollByCards = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const distance = Math.max(260, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  if (products.length === 0) {
    return null;
  }

  return (
    <div className="relative">
      {products.length > 2 && (
        <div className="mb-3 hidden justify-end gap-2 lg:flex">
          <button
            type="button"
            onClick={() => scrollByCards(-1)}
            aria-label={`Scroll ${label} left`}
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center border border-brand-border bg-brand-white text-brand-black transition-colors hover:border-brand-black hover:bg-brand-black hover:text-brand-white"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => scrollByCards(1)}
            aria-label={`Scroll ${label} right`}
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center border border-brand-border bg-brand-white text-brand-black transition-colors hover:border-brand-black hover:bg-brand-black hover:text-brand-white"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <div
        ref={trackRef}
        role="region"
        aria-label={label}
        className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto px-6 pb-2 lg:gap-6 lg:px-0"
      >
        {products.map((product) => (
          <div
            key={product.id}
            className="w-43 shrink-0 snap-start sm:w-57.5 lg:w-[calc((100%-72px)/4)]"
          >
            <ProductCard product={product} compact />
          </div>
        ))}
      </div>
    </div>
  );
}
