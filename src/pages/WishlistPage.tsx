import { Heart } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Breadcrumb } from '@/components/common/Breadcrumb';
import { Button } from '@/components/common/Button';
import { SeoHead } from '@/components/common/SeoHead';
import { ProductCard } from '@/components/product/ProductCard';
import { useCatalog } from '@/hooks/useCatalog';
import { useWishlist } from '@/hooks/useWishlist';

export function WishlistPage() {
  const { products } = useCatalog();
  const { productIds, clearWishlist } = useWishlist();

  const savedProducts = products.filter((p) => productIds.includes(p.id));

  return (
    <div className="mx-auto max-w-360 px-6 pt-8 pb-20 lg:px-16 lg:pt-10 lg:pb-24">
      <SeoHead
        title="Saved Wishlist"
        description="Your saved NINE7EVEN® streetwear essentials and shortlisted pieces."
        canonicalPath="/wishlist"
        noIndex
      />

      <Breadcrumb items={[{ label: 'HOME', to: '/' }, { label: 'WISHLIST' }]} />

      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-4 border-b border-brand-border pb-6">
        <div>
          <h1 className="font-display text-3xl font-black uppercase tracking-tight text-brand-black lg:text-[40px]">
            SAVED PIECES ({savedProducts.length})
          </h1>
          <p className="mt-1 text-sm text-brand-muted">
            Pieces you have shortlisted from the current collection.
          </p>
        </div>

        {savedProducts.length > 0 && (
          <Button variant="outline" size="sm" onClick={clearWishlist}>
            Clear Wishlist
          </Button>
        )}
      </div>

      {savedProducts.length === 0 ? (
        <div className="mt-10 flex flex-col items-start gap-4 border border-brand-border bg-brand-surface p-8 sm:p-12">
          <Heart className="h-7 w-7 text-brand-muted" aria-hidden="true" />
          <h2 className="font-display text-xl font-bold uppercase text-brand-black">
            Your wishlist is empty
          </h2>
          <p className="max-w-md text-sm text-brand-muted">
            Tap the heart icon on any piece while browsing to save favorites for later.
          </p>
          <Link
            to="/shop"
            className="font-display inline-flex h-12 items-center bg-brand-black px-8 text-xs font-bold tracking-[0.08em] uppercase text-brand-white transition-colors hover:bg-brand-charcoal"
          >
            Explore Archive
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-12">
          {savedProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
