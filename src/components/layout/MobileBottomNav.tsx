import { Heart, Home, LayoutGrid, Search, ShoppingBag } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useCart } from '@/hooks/useCart';
import { useWishlist } from '@/hooks/useWishlist';
import { cn } from '@/utils/cn';

export function MobileBottomNav() {
  const { itemCount } = useCart();
  const { wishlistCount } = useWishlist();

  const items = [
    { label: 'HOME', to: '/', icon: Home, end: true },
    { label: 'SHOP', to: '/shop', icon: LayoutGrid, end: false },
    { label: 'SEARCH', to: '/search', icon: Search, end: false },
    { label: 'SAVED', to: '/wishlist', icon: Heart, end: false, badge: wishlistCount },
    { label: 'CART', to: '/cart', icon: ShoppingBag, end: false, badge: itemCount },
  ];

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-brand-border bg-brand-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm md:hidden"
    >
      <div className="flex h-16 items-center justify-between px-4">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.label}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'relative flex w-14 flex-col items-center gap-1 transition-colors',
                  isActive ? 'text-brand-black' : 'text-brand-muted hover:text-brand-black'
                )
              }
            >
              <div className="relative">
                <Icon className="h-5 w-5" aria-hidden="true" />
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="font-display absolute -top-1.5 -right-2.5 inline-flex min-w-4 items-center justify-center rounded-full bg-brand-black px-1 py-0.5 text-[9px] font-extrabold leading-none text-brand-white">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="font-display text-[9px] font-semibold tracking-wider uppercase">
                {item.label}
              </span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
