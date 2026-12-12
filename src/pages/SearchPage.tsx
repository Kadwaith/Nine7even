import { History, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/common/Button';
import { SeoHead } from '@/components/common/SeoHead';
import { ProductCard } from '@/components/product/ProductCard';
import { useCatalog } from '@/hooks/useCatalog';
import { trackSearch, trackViewItemList } from '@/services/analytics';
import { buildCategoryLinks } from '@/utils/navigation';

const RECENT_SEARCHES_KEY = 'nine7even_recent_searches_v1';

function loadRecentSearches(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return ['Cargo Pants', 'Oversized Hoodie', 'Mockneck', 'Drop 09'];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string').slice(0, 6)
      : [];
  } catch {
    return [];
  }
}

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { collections, products } = useCatalog();
  const initialQuery = searchParams.get('q') ?? '';
  const [query, setQuery] = useState(initialQuery);
  const [recentSearches, setRecentSearches] = useState<string[]>(loadRecentSearches);

  useEffect(() => {
    try {
      window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(recentSearches));
    } catch {
      // Ignore storage errors
    }
  }, [recentSearches]);

  const committedQuery = (searchParams.get('q') ?? '').trim().toLowerCase();
  const trimmed = query.trim().toLowerCase();

  const matches = useMemo(() => {
    if (!trimmed) return [];
    return products.filter((product) => {
      const colorNames = product.variants.map((v) => v.colorName.toLowerCase()).join(' ');
      return (
        product.name.toLowerCase().includes(trimmed) ||
        product.category.toLowerCase().includes(trimmed) ||
        product.description.toLowerCase().includes(trimmed) ||
        colorNames.includes(trimmed)
      );
    });
  }, [trimmed, products]);

  const trending = useMemo(() => {
    const flagged = products.filter((p) => p.isBestSeller || p.isFeatured);
    return (flagged.length > 0 ? flagged : products).slice(0, 4);
  }, [products]);

  const popularCategories = useMemo(
    () => [
      ...buildCategoryLinks(collections, products, 5),
      { label: 'NEW ARRIVALS', to: '/collections/new-arrivals', slug: 'new-arrivals' },
    ],
    [collections, products]
  );

  const commitSearch = (term: string) => {
    const clean = term.trim();
    setQuery(clean);
    if (clean) {
      setSearchParams({ q: clean });
      trackSearch(clean);
      setRecentSearches((prev) =>
        [clean, ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 6)
      );
    } else {
      setSearchParams({});
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    commitSearch(query);
  };

  const handleClear = () => {
    setQuery('');
    setSearchParams({});
  };

  const removeRecent = (term: string) => {
    setRecentSearches((prev) => prev.filter((item) => item !== term));
  };

  useEffect(() => {
    if (committedQuery && matches.length > 0 && committedQuery === trimmed) {
      trackViewItemList({
        listId: 'search_results',
        listName: `Search: ${searchParams.get('q')?.trim() ?? committedQuery}`,
        products: matches.slice(0, 12),
      });
    }
  }, [committedQuery, matches, searchParams, trimmed]);

  return (
    <div className="mx-auto max-w-360 px-6 py-8 lg:px-16 lg:py-12">
      <SeoHead
        title={trimmed ? `Search: ${query.trim()}` : 'Search'}
        description="Search NINE7EVEN® contemporary fashion essentials by name, category, or colorway."
        canonicalPath="/search"
      />
      <h1 className="font-display mb-6 text-2xl font-black uppercase tracking-tight text-brand-black lg:text-3xl">
        Search
      </h1>

      <form onSubmit={handleSubmit} role="search" className="mb-10">
        <div className="flex items-center gap-3 border-b border-brand-black bg-brand-white px-2 py-3.5 transition-colors focus-within:bg-brand-offwhite/40">
          <Search className="h-4 w-4 shrink-0 text-brand-muted" aria-hidden="true" />
          <label htmlFor="storefront-search" className="sr-only">
            Search NINE7EVEN products
          </label>
          <input
            id="storefront-search"
            type="search"
            value={query}
            onChange={(e) => {
              const next = e.target.value;
              setQuery(next);
              if (next.trim()) {
                setSearchParams({ q: next.trim() }, { replace: true });
              } else {
                setSearchParams({}, { replace: true });
              }
            }}
            placeholder="Search archive (e.g. Tee, Hoodie, Cargo, Charcoal)…"
            className="min-w-0 flex-1 bg-transparent text-sm text-brand-black placeholder:text-brand-muted focus-visible:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear search query"
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center text-brand-muted hover:text-brand-black"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </form>

      {trimmed ? (
        <section className="space-y-6">
          <div className="flex items-center justify-between gap-4">
            <p className="font-display text-xs font-extrabold uppercase tracking-[0.08em] text-brand-muted">
              {matches.length} {matches.length === 1 ? 'RESULT' : 'RESULTS'} FOR &ldquo;
              {query.trim()}&rdquo;
            </p>
            <button
              type="button"
              onClick={handleClear}
              className="cursor-pointer text-xs font-medium underline underline-offset-4 text-brand-muted hover:text-brand-black"
            >
              Reset search
            </button>
          </div>

          {matches.length === 0 ? (
            <div className="space-y-4 border border-brand-border bg-brand-surface p-8">
              <h2 className="font-display text-lg font-bold uppercase text-brand-black">
                No pieces matched your search
              </h2>
              <p className="max-w-md text-sm text-brand-muted">
                We couldn&apos;t find any pieces matching &ldquo;{query.trim()}&rdquo;. Try
                searching by garment type, color, or browse all collections.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Button variant="primary" size="sm" onClick={handleClear}>
                  Clear Search
                </Button>
                <Link to="/shop">
                  <Button variant="outline" size="sm">
                    Browse All Clothing
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 lg:gap-x-6">
              {matches.map((product, index) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  listId="search_results"
                  listName={`Search: ${query.trim()}`}
                  index={index}
                />
              ))}
            </div>
          )}
        </section>
      ) : (
        <div className="space-y-10">
          {recentSearches.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-[11px] font-extrabold tracking-widest uppercase text-brand-muted">
                  RECENT SEARCHES
                </h2>
                <button
                  type="button"
                  onClick={() => setRecentSearches([])}
                  className="cursor-pointer text-xs text-brand-muted underline hover:text-brand-black"
                >
                  Clear all
                </button>
              </div>
              <ul className="divide-y divide-brand-border/60">
                {recentSearches.map((term) => (
                  <li key={term} className="flex items-center justify-between py-2.5">
                    <button
                      type="button"
                      onClick={() => commitSearch(term)}
                      className="flex cursor-pointer items-center gap-3 text-sm text-brand-black hover:underline"
                    >
                      <History className="h-4 w-4 text-brand-muted" aria-hidden="true" />
                      <span>{term}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeRecent(term)}
                      aria-label={`Remove ${term} from recent searches`}
                      className="cursor-pointer p-1 text-brand-muted hover:text-brand-black"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="space-y-4">
            <h2 className="font-display text-[11px] font-extrabold tracking-widest uppercase text-brand-muted">
              POPULAR CATEGORIES
            </h2>
            <div className="flex flex-wrap gap-2.5">
              {popularCategories.map((cat) => (
                <Link
                  key={cat.to}
                  to={cat.to}
                  className="font-display border border-brand-border px-4 py-2 text-[11px] font-bold tracking-[0.08em] uppercase text-brand-black transition-colors hover:border-brand-black hover:bg-brand-offwhite"
                >
                  {cat.label}
                </Link>
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="font-display text-[11px] font-extrabold tracking-widest uppercase text-brand-muted">
              TRENDING NOW
            </h2>
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 lg:gap-x-6">
              {trending.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
