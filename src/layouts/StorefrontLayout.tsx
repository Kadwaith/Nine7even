import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, X } from 'lucide-react';
import { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { CartDrawer } from '@/components/cart/CartDrawer';
import { ConsentBanner } from '@/components/common/ConsentBanner';
import { FloatingContactActions } from '@/components/common/FloatingContactActions';
import { PwaInstallPrompt } from '@/components/common/PwaInstallPrompt';
import { Footer } from '@/components/layout/Footer';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { MobileNavDrawer } from '@/components/layout/MobileNavDrawer';
import { Navbar } from '@/components/layout/Navbar';
import { useCart } from '@/hooks/useCart';
import { useReducedMotionPref } from '@/hooks/useReducedMotionPref';
import { quietPageTransition } from '@/lib/motion';

export function StorefrontLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { lastAddedNotice, dismissNotice } = useCart();
  const reducedMotion = useReducedMotionPref();
  const location = useLocation();

  return (
    <div className="flex min-h-screen flex-col bg-brand-offwhite pb-16 text-brand-black md:pb-0">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-brand-black focus:px-4 focus:py-2 focus:text-sm focus:text-brand-white"
      >
        Skip to content
      </a>

      <Navbar onOpenMobileMenu={() => setMobileMenuOpen(true)} />
      <MobileNavDrawer isOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />
      <CartDrawer />

      <main id="main-content" className="flex-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={location.pathname}
            variants={quietPageTransition}
            initial={reducedMotion ? false : 'hidden'}
            animate="visible"
            exit={reducedMotion ? undefined : 'exit'}
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>

      <Footer />
      <FloatingContactActions />
      <ConsentBanner />
      <PwaInstallPrompt />
      <MobileBottomNav />

      <AnimatePresence>
        {lastAddedNotice && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={reducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
            transition={{ duration: 0.2 }}
            className="fixed right-4 bottom-20 left-4 z-50 flex items-center justify-between gap-3 rounded-xs border border-brand-black/10 bg-brand-black px-4 py-3 text-xs text-brand-white shadow-lg sm:right-auto sm:left-6 md:bottom-6"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-offwhite" aria-hidden="true" />
            <span>{lastAddedNotice}</span>
            <Link
              to="/cart"
              onClick={dismissNotice}
              className="font-display ml-1 font-bold underline underline-offset-4 hover:opacity-80"
            >
              View Bag
            </Link>
            <button
              type="button"
              onClick={dismissNotice}
              aria-label="Dismiss notification"
              className="ml-1 cursor-pointer text-brand-grey hover:text-brand-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
