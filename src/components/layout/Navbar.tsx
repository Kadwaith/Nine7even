import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Heart, Menu, Search, ShoppingBag, Sparkles, User } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { BrandMark } from '@/components/common/BrandMark';
import { useCart } from '@/hooks/useCart';
import { useCatalog } from '@/hooks/useCatalog';
import { useCustomerAuth } from '@/hooks/useCustomerAuth';
import { useReducedMotionPref } from '@/hooks/useReducedMotionPref';
import { useWishlist } from '@/hooks/useWishlist';
import { editorialSequence, menuItem } from '@/lib/motion';
import { cn } from '@/utils/cn';
import { formatCurrencyInr } from '@/utils/format';
import { buildCategoryLinks } from '@/utils/navigation';

interface NavbarProps {
  onOpenMobileMenu: () => void;
}

export function Navbar({ onOpenMobileMenu }: NavbarProps) {
  const { itemCount, openDrawer } = useCart();
  const { collections, products, storefrontSettings, getCollectionCoverImage } = useCatalog();
  const { user } = useCustomerAuth();
  const { wishlistCount } = useWishlist();
  const reducedMotion = useReducedMotionPref();
  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const headerRef = useRef<HTMLDivElement>(null);

  const categoryLinks = useMemo(
    () => buildCategoryLinks(collections, products, 6),
    [collections, products]
  );

  const desktopLinks = useMemo(
    () => [
      { label: 'New Arrivals', to: '/collections/new-arrivals' },
      { label: 'Shop', to: '/shop', hasMega: true },
      ...categoryLinks.slice(0, 2).map((c) => ({ label: c.label, to: c.to })),
      { label: 'Community', to: '/community' },
      { label: 'Collective', to: '/collective' },
      { label: 'Brand Story', to: '/about' },
    ],
    [categoryLinks]
  );

  const featuredCollections = useMemo(
    () => collections.filter((c) => c.slug !== 'new-arrivals' && c.isVisible).slice(0, 3),
    [collections]
  );

  useEffect(() => {
    if (!megaMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMegaMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [megaMenuOpen]);

  return (
    <header className="sticky top-0 z-40 bg-brand-offwhite">
      {storefrontSettings.announcementText && (
        <div className="border-b border-white/10 bg-brand-black px-4 py-2 text-center text-[10px] font-medium tracking-[0.22em] uppercase text-brand-offwhite sm:text-[11px]">
          <span className="font-mono-tech mr-2 text-brand-accent">●</span>
          {storefrontSettings.announcementText.trim() ===
            'Drop 09 Live · Complimentary Shipping Over ₹1,999' &&
          storefrontSettings.freeShippingThresholdInr > 0
            ? `Drop 09 Live · Complimentary Shipping Over ${formatCurrencyInr(storefrontSettings.freeShippingThresholdInr)}`
            : storefrontSettings.announcementText}
        </div>
      )}

      <div
        ref={headerRef}
        onMouseLeave={() => setMegaMenuOpen(false)}
        onBlur={(e) => {
          if (!headerRef.current?.contains(e.relatedTarget as Node | null)) {
            setMegaMenuOpen(false);
          }
        }}
        className="relative border-b border-brand-black/15 bg-brand-offwhite/92 backdrop-blur-md"
      >
        <div className="mx-auto flex h-15 max-w-360 items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:h-18 lg:px-10 xl:px-16">
          <div className="flex shrink-0 items-center gap-4">
            <BrandMark />
            <span className="font-mono-tech hidden shrink-0 whitespace-nowrap border-l border-brand-border pl-4 text-[10px] tracking-[0.18em] uppercase text-brand-muted 2xl:inline">
              ATELIER // DROP 09
            </span>
          </div>

          <nav aria-label="Main navigation" className="hidden items-center gap-4 lg:flex xl:gap-6">
            {desktopLinks.map((link) =>
              link.hasMega ? (
                <div
                  key={link.to}
                  onMouseEnter={() => setMegaMenuOpen(true)}
                  className="relative flex items-center gap-0.5"
                >
                  <NavLink
                    to={link.to}
                    onClick={() => setMegaMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'font-display whitespace-nowrap border-b-2 py-1 text-[11px] font-bold tracking-[0.12em] uppercase transition-colors xl:tracking-[0.14em]',
                        isActive
                          ? 'border-brand-black text-brand-black'
                          : 'border-transparent text-brand-muted hover:text-brand-black'
                      )
                    }
                  >
                    {link.label}
                  </NavLink>
                  <button
                    type="button"
                    aria-expanded={megaMenuOpen}
                    aria-controls="shop-mega-menu"
                    aria-label="Toggle shop category menu"
                    onClick={() => setMegaMenuOpen((prev) => !prev)}
                    className="inline-flex h-8 w-6 cursor-pointer items-center justify-center text-brand-muted transition-colors hover:text-brand-black"
                  >
                    <ChevronDown
                      className={cn(
                        'h-3.5 w-3.5 transition-transform duration-200',
                        megaMenuOpen && 'rotate-180'
                      )}
                      aria-hidden="true"
                    />
                  </button>
                </div>
              ) : (
                <NavLink
                  key={link.to}
                  to={link.to}
                  onMouseEnter={() => setMegaMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'font-display shrink-0 whitespace-nowrap border-b-2 py-1 text-[11px] font-bold tracking-[0.12em] uppercase transition-colors xl:tracking-[0.14em]',
                      isActive
                        ? 'border-brand-black text-brand-black'
                        : 'border-transparent text-brand-muted hover:text-brand-black'
                    )
                  }
                >
                  {link.label}
                </NavLink>
              )
            )}
          </nav>

          <div className="flex items-center gap-1 sm:gap-2 lg:gap-2.5">
            <Link
              to="/search"
              aria-label="Search catalog"
              className="inline-flex h-10 w-10 items-center justify-center border border-transparent text-brand-black transition-colors hover:border-brand-black/20 hover:bg-brand-white"
            >
              <Search className="h-4.5 w-4.5" aria-hidden="true" />
            </Link>

            <Link
              to="/wishlist"
              aria-label={`Wishlist with ${wishlistCount} saved pieces`}
              className="relative inline-flex h-10 w-10 items-center justify-center border border-transparent text-brand-black transition-colors hover:border-brand-black/20 hover:bg-brand-white"
            >
              <Heart className="h-4.5 w-4.5" aria-hidden="true" />
              {wishlistCount > 0 && (
                <span className="font-mono-tech absolute top-1 right-1 inline-flex min-w-4 items-center justify-center bg-brand-black px-1 py-0.5 text-[9px] font-bold leading-none text-brand-offwhite">
                  {wishlistCount}
                </span>
              )}
            </Link>

            <Link
              to="/account"
              aria-label={user ? `Account (${user.email ?? 'Signed in'})` : 'Member account'}
              className="relative inline-flex h-10 w-10 items-center justify-center border border-transparent text-brand-black transition-colors hover:border-brand-black/20 hover:bg-brand-white"
            >
              <User className="h-4.5 w-4.5" aria-hidden="true" />
              {user && (
                <span
                  aria-hidden="true"
                  className="absolute top-2 right-2 h-2 w-2 rounded-full bg-brand-moss"
                />
              )}
            </Link>

            <button
              type="button"
              onClick={openDrawer}
              aria-label={`Open shopping bag with ${itemCount} items`}
              className="font-mono-tech inline-flex h-10 cursor-pointer items-center justify-center gap-2 border border-brand-black bg-brand-black px-3 text-[11px] font-bold tracking-[0.12em] uppercase text-brand-offwhite transition-colors hover:bg-brand-charcoal"
            >
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Bag</span>
              <span>[{itemCount}]</span>
            </button>

            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center border border-brand-border bg-brand-white text-brand-black transition-colors hover:border-brand-black lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Desktop Accessible Mega-Menu */}
        <AnimatePresence>
          {megaMenuOpen && (
            <motion.div
              id="shop-mega-menu"
              initial={reducedMotion ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.19, 1, 0.22, 1] }}
              className="hidden border-t border-brand-border bg-brand-white lg:block"
            >
              <motion.div
                variants={editorialSequence}
                initial={reducedMotion ? false : 'hidden'}
                animate="visible"
                className="mx-auto grid max-w-360 grid-cols-[220px_1fr_280px] gap-12 px-16 py-10"
              >
                <motion.div variants={menuItem} className="space-y-4">
                  <p className="font-display text-[11px] font-bold tracking-[0.16em] uppercase text-brand-muted">
                    Silhouettes
                  </p>
                  <ul className="space-y-2.5 text-sm">
                    <li>
                      <Link
                        to="/shop"
                        onClick={() => setMegaMenuOpen(false)}
                        className="font-medium text-brand-black hover:underline"
                      >
                        All Archive Pieces
                      </Link>
                    </li>
                    <li>
                      <Link
                        to="/collections/new-arrivals"
                        onClick={() => setMegaMenuOpen(false)}
                        className="text-brand-muted transition-colors hover:text-brand-black"
                      >
                        New Arrivals
                      </Link>
                    </li>
                    <li>
                      <Link
                        to="/shop?sort=featured"
                        onClick={() => setMegaMenuOpen(false)}
                        className="text-brand-muted transition-colors hover:text-brand-black"
                      >
                        Curated Editions
                      </Link>
                    </li>
                    {categoryLinks.map((c) => (
                      <li key={c.slug}>
                        <Link
                          to={c.to}
                          onClick={() => setMegaMenuOpen(false)}
                          className="text-brand-muted transition-colors hover:text-brand-black"
                        >
                          {c.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </motion.div>

                <motion.div variants={menuItem} className="space-y-4">
                  <p className="font-display text-[11px] font-bold tracking-[0.16em] uppercase text-brand-muted">
                    Featured Capsules
                  </p>
                  <div className="grid grid-cols-3 gap-6">
                    {featuredCollections.map((col) => (
                      <Link
                        key={col.id}
                        to={`/collections/${col.slug}`}
                        onClick={() => setMegaMenuOpen(false)}
                        className="group space-y-2.5"
                      >
                        <div className="aspect-4/3 overflow-hidden bg-brand-surface">
                          <img
                            src={getCollectionCoverImage(col)}
                            alt={col.name}
                            width={480}
                            height={360}
                            className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.19,1,0.22,1)] group-hover:scale-[1.03]"
                          />
                        </div>
                        <p className="font-display text-[11px] font-bold tracking-[0.08em] uppercase text-brand-black">
                          {col.name}
                        </p>
                      </Link>
                    ))}
                  </div>
                </motion.div>

                <motion.div
                  variants={menuItem}
                  className="flex flex-col justify-between border border-brand-border bg-brand-offwhite p-6"
                >
                  <div className="space-y-2.5">
                    <p className="font-display inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.14em] uppercase text-brand-black">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Design Showcases &amp; Culture</span>
                    </p>
                    <p className="text-xs leading-relaxed text-brand-muted">
                      Explore creator-designed capsules in Design Showcases or read stories on our
                      Community hub.
                    </p>
                  </div>
                  <div className="mt-6 flex flex-col gap-2">
                    <Link
                      to="/collective"
                      onClick={() => setMegaMenuOpen(false)}
                      className="font-display inline-flex h-10 items-center justify-center bg-brand-black text-[11px] font-bold tracking-widest uppercase text-brand-white transition-colors hover:bg-brand-charcoal"
                    >
                      Design Showcases
                    </Link>
                    <Link
                      to="/community"
                      onClick={() => setMegaMenuOpen(false)}
                      className="font-display inline-flex h-9 items-center justify-center border border-brand-black text-[11px] font-bold tracking-widest uppercase text-brand-black transition-colors hover:bg-brand-white"
                    >
                      Community Hub
                    </Link>
                  </div>
                </motion.div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
