import {
  Boxes,
  FolderKanban,
  IndianRupee,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Menu,
  MessageSquareQuote,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { AdminAuthGuard } from '@/admin/AdminAuthGuard';
import { SeoHead } from '@/components/common/SeoHead';
import { signOutAdmin } from '@/services/authService';
import { cn } from '@/utils/cn';

const ADMIN_NAV = [
  { label: 'Overview', to: '/admin', icon: LayoutDashboard, end: true },
  { label: 'Storefront', to: '/admin/storefront', icon: LayoutTemplate, end: false },
  { label: 'Products', to: '/admin/products', icon: Package, end: false },
  { label: 'Collections', to: '/admin/collections', icon: FolderKanban, end: false },
  { label: 'Inventory', to: '/admin/inventory', icon: Boxes, end: false },
  { label: 'Orders', to: '/admin/orders', icon: ShoppingBag, end: false },
  { label: 'Testimonials', to: '/admin/testimonials', icon: MessageSquareQuote, end: false },
  { label: 'Collective', to: '/admin/community', icon: Sparkles, end: false },
  { label: 'Finance', to: '/admin/finance', icon: IndianRupee, end: false },
];

export function AdminLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  return (
    <AdminAuthGuard>
      {({ userEmail, isAdmin, isFinanceAdmin, isSuperAdmin }) => {
        const navItems = ADMIN_NAV.filter((item) => {
          if (item.to === '/admin/finance') return isFinanceAdmin || isSuperAdmin;
          return isAdmin || isSuperAdmin;
        });

        const isFinanceOnly = isFinanceAdmin && !isAdmin && !isSuperAdmin;
        const onFinanceRoute = location.pathname.startsWith('/admin/finance');

        return (
          <div className="flex min-h-screen bg-brand-surface text-brand-black">
            <SeoHead
              title="Admin CMS"
              description="NINE7EVEN® protected admin dashboard."
              noIndex
            />

            {/* Desktop Left Sidebar */}
            <aside
              aria-label="Admin sidebar navigation"
              className={cn(
                'sticky top-0 hidden h-screen shrink-0 flex-col border-r border-brand-black/15 bg-brand-black text-brand-white transition-all duration-200 lg:flex',
                sidebarCollapsed ? 'w-20' : 'w-64'
              )}
            >
              <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
                {!sidebarCollapsed && (
                  <Link
                    to="/admin"
                    className="font-display text-sm font-black tracking-[0.18em] uppercase text-brand-white"
                  >
                    NINE7EVEN® CMS
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => setSidebarCollapsed((prev) => !prev)}
                  aria-label={sidebarCollapsed ? 'Expand admin sidebar' : 'Collapse admin sidebar'}
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xs text-brand-grey transition-colors hover:bg-white/10 hover:text-brand-white"
                >
                  {sidebarCollapsed ? (
                    <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>

              <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      title={sidebarCollapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'font-display flex items-center gap-3 rounded-xs px-3 py-2.5 text-xs font-bold tracking-wider uppercase transition-colors',
                          sidebarCollapsed && 'justify-center px-2',
                          isActive
                            ? 'bg-brand-white text-brand-black'
                            : 'text-brand-grey hover:bg-white/10 hover:text-brand-white'
                        )
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {!sidebarCollapsed && <span>{item.label}</span>}
                    </NavLink>
                  );
                })}
              </nav>

              <div className="space-y-1 border-t border-white/10 p-4 text-xs">
                {!sidebarCollapsed && (
                  <>
                    <p className="font-display text-[10px] font-bold tracking-[0.14em] uppercase text-brand-grey">
                      {isSuperAdmin
                        ? 'Owner / Super Admin'
                        : isFinanceAdmin && isAdmin
                          ? 'Admin & Finance'
                          : isFinanceAdmin
                            ? 'Finance Admin'
                            : 'General CMS Admin'}
                    </p>
                    <p
                      className="truncate text-[11px] text-brand-grey"
                      title={userEmail ?? undefined}
                    >
                      {userEmail}
                    </p>
                  </>
                )}
                <div className={cn('flex gap-2', sidebarCollapsed ? 'flex-col items-center' : '')}>
                  <Link
                    to="/"
                    className={cn(
                      'font-display inline-flex items-center justify-center rounded-xs border border-white/20 px-3 py-1.5 text-[11px] font-bold uppercase text-brand-offwhite hover:bg-white/10',
                      sidebarCollapsed ? 'w-10 px-0' : 'flex-1'
                    )}
                  >
                    {sidebarCollapsed ? 'WEB' : 'Storefront'}
                  </Link>
                  <button
                    type="button"
                    onClick={() => void signOutAdmin()}
                    aria-label="Sign out of admin"
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xs border border-white/20 px-3 py-1.5 text-[11px] font-medium text-brand-white hover:bg-white/10"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    {!sidebarCollapsed && <span>Out</span>}
                  </button>
                </div>
              </div>
            </aside>

            {/* Main column + Mobile Topbar */}
            <div className="flex min-w-0 flex-1 flex-col">
              <header className="sticky top-0 z-30 border-b border-brand-black/10 bg-brand-black text-brand-white lg:hidden">
                <div className="flex h-14 items-center justify-between px-4">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setMobileMenuOpen((prev) => !prev)}
                      aria-label="Toggle admin menu"
                      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xs border border-white/20"
                    >
                      {mobileMenuOpen ? (
                        <X className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Menu className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                    <Link
                      to="/admin"
                      className="font-display text-xs font-black tracking-[0.18em] uppercase text-brand-white"
                    >
                      NINE7EVEN® CMS
                    </Link>
                  </div>

                  <div className="flex items-center gap-3">
                    <Link
                      to="/"
                      className="font-display text-[11px] font-bold uppercase text-brand-offwhite underline underline-offset-4"
                    >
                      Storefront
                    </Link>
                    <button
                      type="button"
                      onClick={() => void signOutAdmin()}
                      aria-label="Sign out of admin"
                      className="inline-flex cursor-pointer items-center rounded-xs border border-white/20 px-2.5 py-1 text-[11px] text-brand-white"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {mobileMenuOpen && (
                  <nav
                    aria-label="Mobile drawer admin navigation"
                    className="grid grid-cols-2 gap-1.5 border-t border-white/10 p-3"
                  >
                    {navItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          end={item.end}
                          onClick={() => setMobileMenuOpen(false)}
                          className={({ isActive }) =>
                            cn(
                              'font-display inline-flex items-center gap-2 rounded-xs px-3 py-2 text-[11px] font-bold uppercase',
                              isActive
                                ? 'bg-brand-white text-brand-black'
                                : 'text-brand-grey hover:bg-white/10 hover:text-brand-white'
                            )
                          }
                        >
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{item.label}</span>
                        </NavLink>
                      );
                    })}
                  </nav>
                )}

                <nav
                  aria-label="Mobile horizontal admin navigation"
                  className="no-scrollbar flex gap-1 overflow-x-auto border-t border-white/10 px-4 py-2"
                >
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.end}
                        className={({ isActive }) =>
                          cn(
                            'font-display inline-flex shrink-0 items-center gap-1.5 rounded-xs px-3 py-1.5 text-[11px] font-bold uppercase',
                            isActive
                              ? 'bg-brand-white text-brand-black'
                              : 'text-brand-grey hover:text-brand-white'
                          )
                        }
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{item.label}</span>
                      </NavLink>
                    );
                  })}
                </nav>
              </header>

              <main className="mx-auto w-full max-w-360 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
                {isFinanceOnly && !onFinanceRoute ? (
                  <Navigate to="/admin/finance" replace />
                ) : (
                  <Outlet />
                )}
              </main>
            </div>
          </div>
        );
      }}
    </AdminAuthGuard>
  );
}
