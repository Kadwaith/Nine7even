import {
  ArrowRight,
  Bell,
  Check,
  Heart,
  MessageCircle,
  Minus,
  Plus,
  Share2,
  Sparkles,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Accordion } from '@/components/common/Accordion';
import { Badge } from '@/components/common/Badge';
import { Breadcrumb } from '@/components/common/Breadcrumb';
import { Button } from '@/components/common/Button';
import { SeoHead } from '@/components/common/SeoHead';
import { ProductCard } from '@/components/product/ProductCard';
import { ProductGallery } from '@/components/product/ProductGallery';
import { SizeGuideModal } from '@/components/product/SizeGuideModal';
import { useCart } from '@/hooks/useCart';
import { useCatalog } from '@/hooks/useCatalog';
import { useRecentlyViewed } from '@/hooks/useRecentlyViewed';
import { useReducedMotionPref } from '@/hooks/useReducedMotionPref';
import { useWishlist } from '@/hooks/useWishlist';
import { trackContactClick, trackProductView } from '@/services/analytics';
import { fetchDesignerCreditForProduct } from '@/services/communityService';
import { requestBackInStock } from '@/services/engagementService';
import { env } from '@/services/env';
import type { CommunityProfile, Product } from '@/types';
import { cn } from '@/utils/cn';
import { formatCurrencyInr } from '@/utils/format';
import { inferGuideCategory } from '@/utils/sizeGuide';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { getProductBySlug, isLoading } = useCatalog();
  const product = slug ? getProductBySlug(slug) : undefined;

  if (isLoading && !product) {
    return (
      <div className="mx-auto max-w-360 px-6 py-24 text-xs tracking-[0.2em] uppercase text-brand-muted lg:px-16">
        Loading piece…
      </div>
    );
  }

  if (!product) {
    return (
      <section className="mx-auto flex max-w-360 flex-col items-start gap-4 px-6 py-20 lg:px-16">
        <p className="text-xs tracking-[0.2em] uppercase text-brand-muted">404</p>
        <h1 className="font-display text-3xl font-black uppercase text-brand-black">
          Piece not found
        </h1>
        <p className="text-sm text-brand-muted">
          This piece is unavailable or may have moved from the current archive.
        </p>
        <Button onClick={() => navigate('/shop')}>Return to Archive</Button>
      </section>
    );
  }

  return <ProductDetailContent key={product.id} product={product} />;
}

function ProductDetailContent({ product }: { product: Product }) {
  const navigate = useNavigate();
  const { addItem } = useCart();
  const { getRelatedProducts, storefrontSettings } = useCatalog();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const reducedMotion = useReducedMotionPref();
  const wishlisted = isWishlisted(product.id);

  const uniqueColors = useMemo(
    () =>
      Array.from(new Map(product.variants.map((v) => [v.colorName, v.colorHex])).entries()).map(
        ([name, hex]) => ({ name, hex })
      ),
    [product]
  );

  const defaultVariant =
    product.variants.find((v) => v.size === 'M' && v.stockQuantity > 0) ??
    product.variants.find((v) => v.stockQuantity > 0) ??
    product.variants[0];

  const [selectedColor, setSelectedColor] = useState<string>(
    defaultVariant?.colorName ?? product.variants[0]?.colorName ?? ''
  );
  const [selectedSize, setSelectedSize] = useState<string>(defaultVariant?.size ?? 'M');
  const [quantity, setQuantity] = useState(1);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [restockEmail, setRestockEmail] = useState('');
  const [restockStatus, setRestockStatus] = useState<string | null>(null);
  const [isSendingRestock, setIsSendingRestock] = useState(false);

  const sizeOptions = Array.from(
    new Set(
      product.variants
        .filter((v) => !selectedColor || v.colorName === selectedColor)
        .map((v) => v.size)
    )
  );

  const activeVariant =
    product.variants.find((v) => v.colorName === selectedColor && v.size === selectedSize) ??
    product.variants.find((v) => v.colorName === selectedColor && v.stockQuantity > 0) ??
    product.variants.find((v) => v.size === selectedSize) ??
    product.variants[0];

  const stockCount = activeVariant?.stockQuantity ?? 0;
  const isOutOfStock = !product.isAvailable || stockCount <= 0;
  const clampedQuantity = Math.max(1, Math.min(quantity, Math.max(1, stockCount)));
  const relatedProducts = getRelatedProducts(product, 4);
  const { recentlyViewedProducts, recordView } = useRecentlyViewed(product.id);
  const [designerCredit, setDesignerCredit] = useState<{
    designTitle: string;
    creator: CommunityProfile;
  } | null>(null);

  useEffect(() => {
    trackProductView(product);
    recordView(product.id);
    let active = true;
    void fetchDesignerCreditForProduct(product.id).then((credit) => {
      if (active) setDesignerCredit(credit);
    });
    return () => {
      active = false;
    };
  }, [product, recordView]);

  const anyVariantInStock =
    product.isAvailable && product.variants.some((v) => v.stockQuantity > 0);

  const productStructuredData: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    category: product.category,
    image: product.images.map((img) => (img.startsWith('http') ? img : `${env.siteUrl}${img}`)),
    sku: activeVariant?.sku ?? product.slug.toUpperCase(),
    brand: {
      '@type': 'Brand',
      name: 'NINE7EVEN®',
    },
    offers: {
      '@type': 'Offer',
      url: `${env.siteUrl}/products/${product.slug}`,
      priceCurrency: 'INR',
      price: product.priceInr,
      itemCondition: 'https://schema.org/NewCondition',
      availability: anyVariantInStock
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
    },
  };

  const breadcrumbStructuredData: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${env.siteUrl}/` },
      { '@type': 'ListItem', position: 2, name: 'Shop', item: `${env.siteUrl}/shop` },
      {
        '@type': 'ListItem',
        position: 3,
        name: product.name,
        item: `${env.siteUrl}/products/${product.slug}`,
      },
    ],
  };

  const handleSelectColor = (colorName: string) => {
    setSelectedColor(colorName);
    const matchingVariant = product.variants.find(
      (v) => v.colorName === colorName && v.size === selectedSize && v.stockQuantity > 0
    );
    if (!matchingVariant) {
      const firstAvailable = product.variants.find(
        (v) => v.colorName === colorName && v.stockQuantity > 0
      );
      if (firstAvailable) {
        setSelectedSize(firstAvailable.size);
      }
    }
    setQuantity(1);
  };

  const handleAddToCart = () => {
    if (!activeVariant || isOutOfStock) return;
    addItem(product, activeVariant, clampedQuantity);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1800);
  };

  const handleExpressCheckout = () => {
    if (!activeVariant || isOutOfStock) return;
    addItem(product, activeVariant, clampedQuantity);
    navigate('/cart');
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${product.name} — NINE7EVEN®`, url: shareUrl });
        return;
      } catch {
        // Cancelled native share
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="mx-auto max-w-360 pb-16 lg:pb-0">
      <SeoHead
        title={product.name}
        description={product.description}
        canonicalPath={`/products/${product.slug}`}
        ogImage={product.images[0] ?? '/images/hero-desktop.png'}
        ogType="product"
        structuredData={[productStructuredData, breadcrumbStructuredData]}
      />

      <div className="flex items-center justify-between px-4 pt-5 pb-3 sm:px-6 lg:px-16 lg:pt-8">
        <Breadcrumb
          items={[
            { label: 'Home', to: '/' },
            { label: 'Shop', to: '/shop' },
            { label: product.name },
          ]}
        />
        <button
          type="button"
          onClick={handleShare}
          aria-label="Share product link"
          className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 px-2 text-xs tracking-[0.08em] uppercase text-brand-muted transition-colors hover:text-brand-black"
        >
          <Share2 className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">{copiedLink ? 'Link Copied' : 'Share'}</span>
        </button>
      </div>

      {/* Asymmetric Atelier Product Showcase + Sticky Purchase Rail */}
      <section className="grid grid-cols-1 gap-8 px-4 pt-2 pb-16 sm:px-6 lg:grid-cols-[1.2fr_440px] lg:items-start lg:gap-16 lg:px-16 lg:pt-4 lg:pb-24">
        <ProductGallery images={product.images} productName={product.name} />

        {/* Sticky Right Atelier Purchase Rail */}
        <div className="flex flex-col gap-6 border border-brand-border bg-brand-white p-6 lg:sticky lg:top-24 lg:p-8">
          <div className="space-y-2.5 border-b border-brand-border pb-6">
            {product.isSample && <Badge tone="muted">Studio Archive Sample</Badge>}
            <p className="font-mono-tech text-[10px] font-bold tracking-[0.18em] uppercase text-brand-accent">
              {product.category} // {activeVariant?.sku ?? product.slug.toUpperCase()}
            </p>
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <h1 className="font-display text-2xl font-black tracking-tight uppercase text-brand-black lg:text-[32px]">
                {product.name}
              </h1>
              <p className="font-mono-tech text-xl font-bold text-brand-black lg:text-2xl">
                {formatCurrencyInr(product.priceInr)}
              </p>
            </div>
            <p className="text-[11px] tracking-wide text-brand-muted">
              Inclusive of all duties &amp; GST. Complimentary shipping above{' '}
              {formatCurrencyInr(storefrontSettings.freeShippingThresholdInr)}.
            </p>

            {designerCredit && (
              <Link
                to={`/collective/creators/${designerCredit.creator.handle}`}
                className="font-display mt-2 flex items-center justify-between border border-brand-border bg-brand-offwhite px-3.5 py-2.5 text-[11px] font-bold tracking-[0.08em] uppercase text-brand-black transition-colors hover:border-brand-black"
              >
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    Designed by {designerCredit.creator.displayName} · @
                    {designerCredit.creator.handle}
                  </span>
                </span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>

          {uniqueColors.length > 0 && (
            <div className="flex flex-col gap-3">
              <p className="font-display text-[11px] font-bold tracking-widest uppercase text-brand-black">
                Colorway — <span className="text-brand-muted">{selectedColor}</span>
              </p>
              <div className="flex items-center gap-3">
                {uniqueColors.map((color) => {
                  const active = color.name === selectedColor;
                  return (
                    <button
                      key={color.name}
                      type="button"
                      onClick={() => handleSelectColor(color.name)}
                      aria-label={`Select colorway ${color.name}`}
                      aria-pressed={active}
                      className={cn(
                        'h-8 w-8 cursor-pointer rounded-full border border-black/25 transition-transform',
                        active && 'scale-105 ring-2 ring-brand-black ring-offset-2'
                      )}
                      style={{ backgroundColor: color.hex }}
                    />
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <p className="font-display text-[11px] font-bold tracking-widest uppercase text-brand-black">
                Size
              </p>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(true)}
                className="font-display min-h-8 cursor-pointer text-[11px] font-bold tracking-[0.08em] uppercase underline underline-offset-4 text-brand-muted transition-colors hover:text-brand-black"
              >
                Size &amp; Silhouette Guide
              </button>
            </div>

            <div className="grid grid-cols-6 gap-2">
              {sizeOptions.map((size) => {
                const variantForSize = product.variants.find(
                  (v) => v.colorName === selectedColor && v.size === size
                );
                const available = Boolean(
                  product.isAvailable && variantForSize && variantForSize.stockQuantity > 0
                );
                const active = size === selectedSize;

                return (
                  <button
                    key={size}
                    type="button"
                    disabled={!available}
                    aria-pressed={active}
                    onClick={() => {
                      setSelectedSize(size);
                      setQuantity(1);
                    }}
                    className={cn(
                      'font-display flex h-12 cursor-pointer items-center justify-center border text-xs font-bold tracking-[0.06em] uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-35',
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

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="min-h-4 text-xs">
                {isOutOfStock ? (
                  <p className="font-medium text-brand-muted">
                    Currently unavailable in {selectedColor} / size {selectedSize}.
                  </p>
                ) : stockCount <= 5 ? (
                  <p className="font-mono-tech font-bold text-brand-black">
                    Only {stockCount} left in size {selectedSize}
                  </p>
                ) : null}
              </div>

              {!isOutOfStock && (
                <div className="inline-flex h-10 items-center justify-between gap-3 border border-brand-border px-2">
                  <button
                    type="button"
                    disabled={clampedQuantity <= 1}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center text-brand-black disabled:opacity-35"
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <span className="font-display tabular-nums min-w-5 text-center text-xs font-bold text-brand-black">
                    {clampedQuantity}
                  </span>
                  <button
                    type="button"
                    disabled={clampedQuantity >= stockCount}
                    onClick={() => setQuantity((q) => Math.min(stockCount, q + 1))}
                    aria-label="Increase quantity"
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center text-brand-black disabled:opacity-35"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-[1fr_56px] gap-2">
              <Button
                variant="primary"
                size="lg"
                disabled={isOutOfStock}
                onClick={handleAddToCart}
                className="w-full"
              >
                <AnimatePresence initial={false} mode="wait">
                  <motion.span
                    key={justAdded ? 'added' : isOutOfStock ? 'sold-out' : 'add'}
                    initial={reducedMotion ? false : { opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reducedMotion ? undefined : { opacity: 0, y: -5 }}
                    transition={{ duration: reducedMotion ? 0.01 : 0.16 }}
                    className="inline-flex items-center gap-2"
                  >
                    {justAdded ? (
                      <>
                        <Check className="h-4 w-4" aria-hidden="true" />
                        <span>Added to Bag</span>
                      </>
                    ) : isOutOfStock ? (
                      'Sold Out'
                    ) : (
                      'Add to Bag'
                    )}
                  </motion.span>
                </AnimatePresence>
              </Button>

              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                aria-pressed={wishlisted}
                aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                className={cn(
                  'inline-flex h-14 cursor-pointer items-center justify-center border transition-colors',
                  wishlisted
                    ? 'border-brand-black bg-brand-black text-brand-white'
                    : 'border-brand-border bg-brand-white text-brand-black hover:border-brand-black'
                )}
              >
                <Heart className={cn('h-4 w-4', wishlisted && 'fill-current')} aria-hidden="true" />
              </button>
            </div>

            {!isOutOfStock && (
              <button
                type="button"
                onClick={handleExpressCheckout}
                className="font-display inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 border border-brand-border text-[11px] font-bold tracking-[0.12em] uppercase text-brand-black transition-colors hover:border-brand-black"
              >
                <span>Proceed Straight to Bag</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {isOutOfStock && activeVariant && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setIsSendingRestock(true);
                setRestockStatus(null);
                try {
                  const res = await requestBackInStock({
                    productId: product.id,
                    variantId: activeVariant.id,
                    email: restockEmail,
                  });
                  setRestockStatus(res.message);
                  setRestockEmail('');
                } catch (err) {
                  setRestockStatus(err instanceof Error ? err.message : 'Unable to save request.');
                } finally {
                  setIsSendingRestock(false);
                }
              }}
              className="space-y-2.5 border border-brand-border bg-brand-offwhite p-4"
            >
              <div className="flex items-center gap-2 text-xs font-bold uppercase text-brand-black">
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Request Restock Notice</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="email"
                  required
                  value={restockEmail}
                  onChange={(e) => setRestockEmail(e.target.value)}
                  placeholder="Enter your email address…"
                  className="min-w-0 flex-1 border border-brand-border bg-brand-white px-3 py-2 text-xs focus:border-brand-black"
                />
                <Button type="submit" variant="primary" size="sm" disabled={isSendingRestock}>
                  {isSendingRestock ? '…' : 'Notify'}
                </Button>
              </div>
              {restockStatus && (
                <p role="status" className="text-xs text-brand-charcoal">
                  {restockStatus}
                </p>
              )}
            </form>
          )}

          <div className="border-t border-brand-border">
            <Accordion title="Garment Notes" defaultOpen>
              {product.description}
            </Accordion>
            <Accordion title="Silhouette & Fit">
              {product.fitAndSize ??
                'Relaxed contemporary drop-shoulder cut. Consult the Size Guide for flat garment measurements.'}
            </Accordion>
            <Accordion title="Composition & Care">
              {product.fabricAndCare ??
                '100% combed heavyweight cotton. Machine wash cold inside-out and dry flat in shade.'}
            </Accordion>
            <Accordion title="Dispatch & Exchanges">
              Dispatched within 2–3 business days across India. Complimentary shipping over{' '}
              {formatCurrencyInr(storefrontSettings.freeShippingThresholdInr)}. 7-day unused
              exchange window.
            </Accordion>
          </div>

          {env.whatsappNumber && (
            <a
              href={`https://wa.me/${env.whatsappNumber}?text=${encodeURIComponent(
                `Hello NINE7EVEN®, I have a question about ${product.name} (${selectedColor} / ${selectedSize}).`
              )}`}
              target="_blank"
              rel="noreferrer"
              onClick={() => trackContactClick('whatsapp')}
              className="font-display inline-flex min-h-10 w-fit items-center gap-2 text-xs font-bold tracking-[0.08em] uppercase underline underline-offset-4 text-brand-muted transition-colors hover:text-brand-black"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>Consult Studio on WhatsApp</span>
            </a>
          )}
        </div>
      </section>

      <section
        aria-labelledby="related-heading"
        className="cv-auto mx-auto w-full max-w-360 border-t border-brand-border px-4 py-14 sm:px-6 lg:px-16 lg:py-20"
      >
        <h2
          id="related-heading"
          className="font-display mb-8 text-lg font-black tracking-tight uppercase text-brand-black lg:text-2xl"
        >
          Pair With
        </h2>
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-6">
          {relatedProducts.map((item) => (
            <ProductCard key={item.id} product={item} />
          ))}
        </div>
      </section>

      {recentlyViewedProducts.length > 0 && (
        <section
          aria-labelledby="recently-viewed-heading"
          className="cv-auto mx-auto w-full max-w-360 border-t border-brand-border px-4 pt-12 pb-20 sm:px-6 lg:px-16 lg:pb-24"
        >
          <h2
            id="recently-viewed-heading"
            className="font-display mb-8 text-lg font-black tracking-tight uppercase text-brand-black lg:text-2xl"
          >
            Recently Viewed
          </h2>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-6">
            {recentlyViewedProducts.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}

      {/* Mobile Sticky Bottom Atelier Purchase Bar above MobileBottomNav */}
      <div className="fixed inset-x-0 bottom-16 z-30 flex items-center justify-between gap-3 border-t border-brand-border bg-brand-white/95 px-4 py-2.5 backdrop-blur-sm lg:hidden">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-brand-black">{product.name}</p>
          <p className="font-display tabular-nums text-xs font-bold text-brand-muted">
            {formatCurrencyInr(product.priceInr)} · Size {selectedSize}
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          disabled={isOutOfStock}
          onClick={handleAddToCart}
          className="shrink-0"
        >
          {justAdded ? 'Added' : isOutOfStock ? 'Sold Out' : 'Add to Bag'}
        </Button>
      </div>

      <SizeGuideModal
        isOpen={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
        initialTab={inferGuideCategory(product.category)}
      />
    </div>
  );
}
