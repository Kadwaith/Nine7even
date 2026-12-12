import { AnimatePresence, motion } from 'framer-motion';
import { Columns3, Grid2X2, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Breadcrumb } from '@/components/common/Breadcrumb';
import { Button } from '@/components/common/Button';
import { SeoHead } from '@/components/common/SeoHead';
import { ProductCard } from '@/components/product/ProductCard';
import { useCatalog } from '@/hooks/useCatalog';
import { useReducedMotionPref } from '@/hooks/useReducedMotionPref';
import { trackViewItemList } from '@/services/analytics';
import { cn } from '@/utils/cn';
import { buildCategoryLinks } from '@/utils/navigation';
import { slugifyTerm } from '@/utils/slug';

type SortOption = 'recent' | 'featured' | 'price-asc' | 'price-desc' | 'name-asc';
type PriceRangeId = 'under-1500' | '1500-2500' | '2500-3500' | 'over-3500';
type GridDensity = 'editorial' | 'archive';

const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const;

const DEFAULT_COLOR_FILTERS = [
  { name: 'Black', hex: '#0A0A0A' },
  { name: 'Charcoal', hex: '#2C2C2C' },
  { name: 'Off-White', hex: '#F5F3EF' },
  { name: 'Olive', hex: '#4F583D' },
  { name: 'Sand', hex: '#C8B9A6' },
];

const PRICE_RANGES: Array<{ id: PriceRangeId; label: string; min: number; max: number }> = [
  { id: 'under-1500', label: 'Under ₹1,500', min: 0, max: 1499 },
  { id: '1500-2500', label: '₹1,500 – ₹2,500', min: 1500, max: 2500 },
  { id: '2500-3500', label: '₹2,500 – ₹3,500', min: 2501, max: 3500 },
  { id: 'over-3500', label: 'Over ₹3,500', min: 3501, max: Infinity },
];

const PAGE_SIZE = 12;

export function CollectionPage() {
  const { slug } = useParams<{ slug?: string }>();
  return <CollectionPageContent key={slug ?? 'all'} slug={slug} />;
}

function CollectionPageContent({ slug }: { slug?: string }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { collections, products, isLoading, getCollectionBySlug } = useCatalog();
  const reducedMotion = useReducedMotionPref();

  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [gridDensity, setGridDensity] = useState<GridDensity>('editorial');

  // All filter & pagination state persisted in URL query string
  const selectedSizes = useMemo(() => {
    const raw = searchParams.get('size');
    return raw ? raw.split(',').filter(Boolean) : [];
  }, [searchParams]);

  const selectedColors = useMemo(() => {
    const raw = searchParams.get('color');
    return raw ? raw.split(',').filter(Boolean) : [];
  }, [searchParams]);

  const selectedPriceRange = (searchParams.get('price') as PriceRangeId | null) ?? null;
  const sortBy = (searchParams.get('sort') as SortOption) ?? 'recent';
  const currentPage = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const activeCollection = slug ? getCollectionBySlug(slug) : undefined;
  const virtualCategoryName = useMemo(() => {
    if (!slug || slug === 'new-arrivals' || activeCollection) return undefined;
    const match = products.find((p) => slugifyTerm(p.category) === slug);
    return match?.category;
  }, [slug, activeCollection, products]);

  const isInvalidSlug = Boolean(
    slug && slug !== 'new-arrivals' && !activeCollection && !virtualCategoryName && !isLoading
  );

  const sidebarCategories = useMemo(
    () => buildCategoryLinks(collections, products),
    [collections, products]
  );

  const colorOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const product of products) {
      for (const variant of product.variants) {
        const name = variant.colorName.trim();
        if (name && !map.has(name.toLowerCase())) {
          map.set(name.toLowerCase(), variant.colorHex || '#0A0A0A');
        }
      }
    }
    if (map.size === 0) return DEFAULT_COLOR_FILTERS;
    return Array.from(map.entries()).map(([key, hex]) => {
      const displayName =
        products
          .flatMap((p) => p.variants)
          .find((v) => v.colorName.trim().toLowerCase() === key)
          ?.colorName.trim() ?? key;
      return { name: displayName, hex };
    });
  }, [products]);

  const filteredProducts = useMemo(() => {
    let list = [...products];

    if (slug === 'new-arrivals') {
      list = list.filter((p) => p.isNewArrival);
    } else if (activeCollection) {
      const activeColSlug = slugifyTerm(activeCollection.slug || activeCollection.name);
      list = list.filter(
        (p) => p.collectionId === activeCollection.id || slugifyTerm(p.category) === activeColSlug
      );
    } else if (virtualCategoryName && slug) {
      list = list.filter((p) => slugifyTerm(p.category) === slug);
    }

    if (selectedSizes.length > 0) {
      list = list.filter((p) =>
        p.variants.some((v) => selectedSizes.includes(v.size) && v.stockQuantity > 0)
      );
    }

    if (selectedColors.length > 0) {
      list = list.filter((p) =>
        p.variants.some((v) => selectedColors.includes(v.colorName) && v.stockQuantity > 0)
      );
    }

    if (selectedPriceRange) {
      const range = PRICE_RANGES.find((r) => r.id === selectedPriceRange);
      if (range) {
        list = list.filter((p) => p.priceInr >= range.min && p.priceInr <= range.max);
      }
    }

    switch (sortBy) {
      case 'featured':
        list.sort(
          (a, b) => Number(b.isBestSeller || b.isFeatured) - Number(a.isBestSeller || a.isFeatured)
        );
        break;
      case 'price-asc':
        list.sort((a, b) => a.priceInr - b.priceInr);
        break;
      case 'price-desc':
        list.sort((a, b) => b.priceInr - a.priceInr);
        break;
      case 'name-asc':
        list.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case 'recent':
      default:
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        break;
    }

    return list;
  }, [
    products,
    slug,
    activeCollection,
    virtualCategoryName,
    selectedSizes,
    selectedColors,
    selectedPriceRange,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedProducts = filteredProducts.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const listId = slug || 'all-archive';
  const listName = activeCollection?.name || virtualCategoryName || 'Shop All';

  useEffect(() => {
    if (isLoading || paginatedProducts.length === 0) return;
    trackViewItemList({
      listId,
      listName,
      products: paginatedProducts,
    });
  }, [isLoading, listId, listName, paginatedProducts]);

  const hasActiveFilters =
    selectedSizes.length > 0 || selectedColors.length > 0 || selectedPriceRange !== null;

  const updateQueryParams = (mutate: (next: URLSearchParams) => void) => {
    const next = new URLSearchParams(searchParams);
    mutate(next);
    setSearchParams(next, { replace: false });
  };

  const toggleSize = (size: string) => {
    updateQueryParams((next) => {
      const updated = selectedSizes.includes(size)
        ? selectedSizes.filter((s) => s !== size)
        : [...selectedSizes, size];
      if (updated.length > 0) next.set('size', updated.join(','));
      else next.delete('size');
      next.delete('page');
    });
  };

  const toggleColor = (color: string) => {
    updateQueryParams((next) => {
      const updated = selectedColors.includes(color)
        ? selectedColors.filter((c) => c !== color)
        : [...selectedColors, color];
      if (updated.length > 0) next.set('color', updated.join(','));
      else next.delete('color');
      next.delete('page');
    });
  };

  const togglePrice = (rangeId: PriceRangeId) => {
    updateQueryParams((next) => {
      if (selectedPriceRange === rangeId) next.delete('price');
      else next.set('price', rangeId);
      next.delete('page');
    });
  };

  const resetFilters = () => {
    updateQueryParams((next) => {
      next.delete('size');
      next.delete('color');
      next.delete('price');
      next.delete('page');
    });
  };

  const handleSortChange = (nextSort: SortOption) => {
    updateQueryParams((next) => {
      if (nextSort === 'recent') next.delete('sort');
      else next.set('sort', nextSort);
      next.delete('page');
    });
  };

  const goToPage = (page: number) => {
    updateQueryParams((next) => {
      if (page <= 1) next.delete('page');
      else next.set('page', String(page));
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (isInvalidSlug) {
    return (
      <section className="mx-auto flex max-w-360 flex-col items-start gap-4 px-6 py-20 lg:px-16">
        <p className="text-xs tracking-[0.2em] uppercase text-brand-muted">Archive Notice</p>
        <h1 className="font-display text-3xl font-black uppercase text-brand-black">
          Collection not found
        </h1>
        <p className="text-sm text-brand-muted">
          The requested collection &ldquo;{slug}&rdquo; could not be located in the archive.
        </p>
        <Button onClick={() => navigate('/shop')}>Browse All Clothing</Button>
      </section>
    );
  }

  const pageTitle = activeCollection
    ? activeCollection.name
    : slug === 'new-arrivals'
      ? 'New Arrivals'
      : (virtualCategoryName ?? 'Archive');
  const canonicalCollectionPath = slug
    ? `/collections/${slug}`
    : window.location.pathname === '/products'
      ? '/products'
      : '/shop';

  const filterSidebarContent = (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <h3 className="font-display text-[11px] font-bold tracking-[0.14em] uppercase text-brand-muted">
          Category
        </h3>
        <ul className="flex flex-col gap-2.5 text-sm">
          <li>
            <Link
              to="/shop"
              onClick={() => setMobileFiltersOpen(false)}
              className={cn(
                'transition-colors',
                !slug ? 'font-semibold text-brand-black' : 'text-brand-muted hover:text-brand-black'
              )}
            >
              All Archive Pieces
            </Link>
          </li>
          <li>
            <Link
              to="/collections/new-arrivals"
              onClick={() => setMobileFiltersOpen(false)}
              className={cn(
                'transition-colors',
                slug === 'new-arrivals'
                  ? 'font-semibold text-brand-black'
                  : 'text-brand-muted hover:text-brand-black'
              )}
            >
              New Arrivals
            </Link>
          </li>
          {sidebarCategories.map((category) => {
            const isActive = slug === category.slug;
            return (
              <li key={category.slug}>
                <Link
                  to={category.to}
                  onClick={() => setMobileFiltersOpen(false)}
                  className={cn(
                    'transition-colors',
                    isActive
                      ? 'font-semibold text-brand-black'
                      : 'text-brand-muted hover:text-brand-black'
                  )}
                >
                  {category.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="flex flex-col gap-3">
        <h3 className="font-display text-[11px] font-bold tracking-[0.14em] uppercase text-brand-muted">
          Size
        </h3>
        <div className="grid grid-cols-3 gap-2">
          {SIZES.map((size) => {
            const active = selectedSizes.includes(size);
            return (
              <button
                key={size}
                type="button"
                aria-pressed={active}
                onClick={() => toggleSize(size)}
                className={cn(
                  'font-display min-h-10 cursor-pointer border px-2 text-xs font-bold transition-colors',
                  active
                    ? 'border-brand-black bg-brand-black text-brand-white'
                    : 'border-brand-border bg-brand-white text-brand-black hover:border-brand-black'
                )}
              >
                {size}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <h3 className="font-display text-[11px] font-bold tracking-[0.14em] uppercase text-brand-muted">
          Colorway
        </h3>
        <ul className="flex flex-col gap-2">
          {colorOptions.map((color) => {
            const active = selectedColors.includes(color.name);
            return (
              <li key={color.name}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleColor(color.name)}
                  className={cn(
                    'flex min-h-9 w-full cursor-pointer items-center gap-2.5 text-left text-xs transition-colors',
                    active
                      ? 'font-bold text-brand-black'
                      : 'text-brand-muted hover:text-brand-black'
                  )}
                >
                  <span
                    className={cn(
                      'inline-block h-3.5 w-3.5 rounded-full border border-black/25',
                      active && 'ring-1 ring-brand-black ring-offset-2'
                    )}
                    style={{ backgroundColor: color.hex }}
                  />
                  <span>{color.name}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="flex flex-col gap-3">
        <h3 className="font-display text-[11px] font-bold tracking-[0.14em] uppercase text-brand-muted">
          Price Range
        </h3>
        <ul className="flex flex-col gap-1.5">
          {PRICE_RANGES.map((range) => {
            const active = selectedPriceRange === range.id;
            return (
              <li key={range.id}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => togglePrice(range.id)}
                  className={cn(
                    'min-h-8 cursor-pointer text-left text-xs transition-colors',
                    active
                      ? 'font-bold text-brand-black underline underline-offset-4'
                      : 'text-brand-muted hover:text-brand-black'
                  )}
                >
                  {range.label}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {hasActiveFilters && (
        <Button variant="outline" size="sm" onClick={resetFilters}>
          Clear Filters
        </Button>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-360">
      <SeoHead
        title={pageTitle}
        description={
          activeCollection?.description ||
          (slug === 'new-arrivals'
            ? 'Explore NINE7EVEN® Drop 09 New Arrivals — heavyweight architectural tees, hoodies, and tailored cargos.'
            : virtualCategoryName
              ? `Shop ${virtualCategoryName} by NINE7EVEN® — modern essentials in heavyweight combed cotton and studio proportions.`
              : 'Browse the complete NINE7EVEN® archive — contemporary streetwear essentials engineered in heavyweight fabrics.')
        }
        canonicalPath={canonicalCollectionPath}
        ogImage={activeCollection?.imageUrl || '/images/hero-desktop.png'}
        structuredData={{
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: `${pageTitle} | NINE7EVEN®`,
          url: `${window.location.origin}${canonicalCollectionPath}`,
          description:
            activeCollection?.description ||
            `Shop ${pageTitle} in the NINE7EVEN® storefront archive.`,
        }}
      />

      {/* Obsidian Architectural Collection Header */}
      <div className="border-b border-brand-black bg-brand-black px-4 py-10 text-brand-offwhite sm:px-6 lg:px-16 lg:py-14">
        <div className="mb-4 text-brand-offwhite/70 [&_a]:text-brand-offwhite/70 [&_a:hover]:text-brand-white [&_span]:text-brand-offwhite">
          <Breadcrumb
            items={[
              { label: 'Home', to: '/' },
              ...(slug
                ? [{ label: 'Shop', to: '/shop' }, { label: pageTitle }]
                : [{ label: 'Shop' }]),
            ]}
          />
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h1 className="font-display text-3xl font-black tracking-tight uppercase text-brand-white lg:text-5xl">
            {pageTitle}
          </h1>
          <span className="font-mono-tech border border-white/25 px-3 py-1 text-[11px] font-bold tracking-[0.16em] uppercase text-brand-offwhite">
            ARCHIVE // {String(filteredProducts.length).padStart(2, '0')}{' '}
            {filteredProducts.length === 1 ? 'Piece' : 'Pieces'}
          </span>
        </div>
        {activeCollection && (
          <p className="font-editorial mt-3 max-w-2xl text-lg italic leading-snug text-brand-offwhite/85">
            {activeCollection.description}
          </p>
        )}
      </div>

      {/* Filter, Density & Sort Hairline Toolbar */}
      <div className="flex items-center justify-between border-b border-brand-border bg-brand-white px-4 py-3 sm:px-6 lg:px-16">
        <button
          type="button"
          onClick={() => setMobileFiltersOpen(true)}
          aria-expanded={mobileFiltersOpen}
          className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-xs font-bold tracking-widest uppercase text-brand-black lg:hidden"
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          <span className="font-display">Refine</span>
          {hasActiveFilters && (
            <span className="tabular-nums bg-brand-black px-1.5 py-0.5 text-[10px] text-brand-white">
              {selectedSizes.length + selectedColors.length + (selectedPriceRange ? 1 : 0)}
            </span>
          )}
        </button>

        <span className="font-display hidden text-[11px] font-bold tracking-[0.14em] uppercase text-brand-muted lg:inline">
          Filter Archive
        </span>

        <div className="flex items-center gap-4 text-xs sm:gap-6">
          {/* Desktop Editorial vs Archive Grid Density Toggle */}
          <div className="hidden items-center gap-1 border border-brand-border p-0.5 lg:flex">
            <button
              type="button"
              onClick={() => setGridDensity('editorial')}
              aria-pressed={gridDensity === 'editorial'}
              aria-label="3-column editorial grid"
              className={cn(
                'inline-flex h-8 w-8 cursor-pointer items-center justify-center transition-colors',
                gridDensity === 'editorial'
                  ? 'bg-brand-black text-brand-white'
                  : 'text-brand-muted hover:text-brand-black'
              )}
            >
              <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setGridDensity('archive')}
              aria-pressed={gridDensity === 'archive'}
              aria-label="4-column archive grid"
              className={cn(
                'inline-flex h-8 w-8 cursor-pointer items-center justify-center transition-colors',
                gridDensity === 'archive'
                  ? 'bg-brand-black text-brand-white'
                  : 'text-brand-muted hover:text-brand-black'
              )}
            >
              <Grid2X2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="collection-sort"
              className="font-display hidden text-[11px] font-bold tracking-widest uppercase text-brand-muted sm:inline"
            >
              Sort:
            </label>
            <select
              id="collection-sort"
              value={sortBy}
              onChange={(e) => handleSortChange(e.target.value as SortOption)}
              className="font-display min-h-10 w-28 cursor-pointer bg-brand-white pr-2 text-xs font-bold tracking-[0.06em] uppercase text-brand-black sm:w-auto"
            >
              <option value="recent">Recent</option>
              <option value="featured">Curated</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="name-asc">Name: A–Z</option>
            </select>
          </div>
        </div>
      </div>

      {/* Active Filter Chips */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-2 border-b border-brand-border bg-brand-offwhite/50 px-4 py-3 sm:px-6 lg:px-16">
          {selectedSizes.map((s) => (
            <button
              key={`chip-s-${s}`}
              type="button"
              onClick={() => toggleSize(s)}
              className="font-display inline-flex min-h-8 cursor-pointer items-center gap-1.5 border border-brand-black bg-brand-white px-2.5 text-[10px] font-bold uppercase"
            >
              <span>Size: {s}</span>
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          ))}
          {selectedColors.map((c) => (
            <button
              key={`chip-c-${c}`}
              type="button"
              onClick={() => toggleColor(c)}
              className="font-display inline-flex min-h-8 cursor-pointer items-center gap-1.5 border border-brand-black bg-brand-white px-2.5 text-[10px] font-bold uppercase"
            >
              <span>{c}</span>
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          ))}
          {selectedPriceRange && (
            <button
              type="button"
              onClick={() => togglePrice(selectedPriceRange)}
              className="font-display inline-flex min-h-8 cursor-pointer items-center gap-1.5 border border-brand-black bg-brand-white px-2.5 text-[10px] font-bold uppercase"
            >
              <span>{PRICE_RANGES.find((r) => r.id === selectedPriceRange)?.label}</span>
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={resetFilters}
            className="font-display ml-auto cursor-pointer text-[11px] font-bold uppercase underline underline-offset-4 text-brand-muted hover:text-brand-black"
          >
            Clear All
          </button>
        </div>
      )}

      {/* Mobile Slide-Over Filter Drawer */}
      <AnimatePresence>
        {mobileFiltersOpen && (
          <div className="fixed inset-0 z-50 flex justify-start lg:hidden">
            <motion.div
              aria-hidden="true"
              initial={reducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileFiltersOpen(false)}
              className="fixed inset-0 bg-black/45"
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Filter collection"
              initial={reducedMotion ? false : { x: '-100%' }}
              animate={{ x: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { x: '-100%' }}
              transition={{ duration: 0.24, ease: [0.19, 1, 0.22, 1] }}
              className="relative z-10 flex h-full w-full max-w-xs flex-col bg-brand-white overscroll-contain"
            >
              <div className="flex h-14 items-center justify-between border-b border-brand-border px-5">
                <span className="font-display text-xs font-bold tracking-[0.14em] uppercase">
                  Refine Archive
                </span>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  aria-label="Close filters"
                  className="inline-flex h-10 w-10 cursor-pointer items-center justify-center text-brand-black"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-6">{filterSidebarContent}</div>
              <div className="border-t border-brand-border p-4">
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="w-full"
                >
                  View {filteredProducts.length} Pieces
                </Button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Split */}
      <div className="flex gap-12 px-4 pt-8 pb-20 sm:px-6 lg:px-16 lg:pb-24">
        <aside aria-label="Product filters" className="hidden w-52.5 shrink-0 lg:block">
          <div className="sticky top-24">{filterSidebarContent}</div>
        </aside>

        <div className="min-w-0 flex-1">
          {isLoading ? (
            <div
              aria-label="Loading products"
              className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:gap-x-6 lg:gap-y-12"
            >
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex animate-pulse flex-col gap-3">
                  <div className="aspect-3/4 w-full bg-brand-surface" />
                  <div className="h-4 w-3/4 bg-brand-surface" />
                  <div className="h-3 w-1/3 bg-brand-surface" />
                </div>
              ))}
            </div>
          ) : paginatedProducts.length === 0 ? (
            <div className="flex flex-col items-start gap-4 border border-brand-border bg-brand-offwhite p-8 sm:p-12">
              <h2 className="font-display text-xl font-bold uppercase text-brand-black">
                No matching pieces found
              </h2>
              <p className="max-w-md text-sm text-brand-muted">
                No archive pieces match your current filter selection. Reset filters to view the
                full seasonal capsule.
              </p>
              <Button variant="primary" size="sm" onClick={resetFilters}>
                Reset Filters
              </Button>
            </div>
          ) : (
            <>
              <div
                className={cn(
                  'grid grid-cols-2 gap-x-4 gap-y-10 lg:gap-x-6 lg:gap-y-14',
                  gridDensity === 'archive' ? 'md:grid-cols-4' : 'md:grid-cols-3'
                )}
              >
                {paginatedProducts.map((product, idx) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    listId={listId}
                    listName={listName}
                    index={idx}
                  />
                ))}
              </div>

              {totalPages > 1 && (
                <nav
                  aria-label="Pagination"
                  className="mt-16 flex items-center justify-center gap-2 border-t border-brand-border pt-8"
                >
                  {Array.from({ length: totalPages }).map((_, i) => {
                    const page = i + 1;
                    const active = page === safePage;
                    return (
                      <button
                        key={page}
                        type="button"
                        onClick={() => goToPage(page)}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                          'font-display tabular-nums min-h-11 min-w-11 cursor-pointer border px-3 text-xs font-bold transition-colors',
                          active
                            ? 'border-brand-black bg-brand-black text-brand-white'
                            : 'border-brand-border bg-brand-white text-brand-black hover:border-brand-black'
                        )}
                      >
                        {page}
                      </button>
                    );
                  })}
                  {safePage < totalPages && (
                    <button
                      type="button"
                      onClick={() => goToPage(safePage + 1)}
                      className="font-display min-h-11 cursor-pointer border border-brand-border bg-brand-white px-5 text-xs font-bold tracking-[0.08em] uppercase text-brand-black transition-colors hover:border-brand-black"
                    >
                      Next
                    </button>
                  )}
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
