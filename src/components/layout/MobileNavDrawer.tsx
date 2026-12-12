import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { BrandMark } from '@/components/common/BrandMark';
import { useCatalog } from '@/hooks/useCatalog';
import { useReducedMotionPref } from '@/hooks/useReducedMotionPref';
import { editorialSequence, menuItem } from '@/lib/motion';
import { buildCategoryLinks } from '@/utils/navigation';

interface MobileNavDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

const SECONDARY_LINKS = [
  { label: 'BRAND STORY', to: '/about' },
  { label: 'COMMUNITY', to: '/community' },
  { label: 'FAQ', to: '/faq' },
  { label: 'ACCOUNT', to: '/account' },
  { label: 'WISHLIST', to: '/wishlist' },
  { label: 'TRACK ORDER', to: '/track-order' },
  { label: 'CONTACT', to: '/contact' },
];

export function MobileNavDrawer({ isOpen, onClose }: MobileNavDrawerProps) {
  const reducedMotion = useReducedMotionPref();
  const { collections, products } = useCatalog();

  const primaryLinks = useMemo(() => {
    const categoryLinks = buildCategoryLinks(collections, products, 6).map((c) => ({
      label: c.label,
      to: c.to,
    }));
    return [
      { label: 'NEW ARRIVALS', to: '/collections/new-arrivals' },
      { label: 'SHOP ALL', to: '/shop' },
      { label: 'DESIGN SHOWCASES', to: '/collective' },
      { label: 'COMMUNITY', to: '/community' },
      ...categoryLinks,
    ];
  }, [collections, products]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
          initial={reducedMotion ? false : { opacity: 0, x: '100%' }}
          animate={{ opacity: 1, x: 0 }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: '100%' }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="fixed inset-0 z-50 flex flex-col bg-brand-black text-brand-white"
        >
          <div className="flex h-14 items-center justify-between px-6">
            <BrandMark inverted onClick={onClose} />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center text-brand-white transition-opacity hover:opacity-75"
            >
              <X className="h-6 w-6" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-1 flex-col justify-between overflow-y-auto px-6 pt-10 pb-12">
            <motion.nav
              aria-label="Primary mobile categories"
              variants={editorialSequence}
              initial={reducedMotion ? false : 'hidden'}
              animate="visible"
              className="flex flex-col gap-6"
            >
              {primaryLinks.map((item) => (
                <motion.div key={item.label} variants={menuItem}>
                  <Link
                    to={item.to}
                    onClick={onClose}
                    className="font-display text-[26px] font-black leading-none tracking-tight uppercase text-brand-white transition-colors hover:text-brand-grey"
                  >
                    {item.label}
                  </Link>
                </motion.div>
              ))}
            </motion.nav>

            <div className="mt-12 flex flex-col gap-10">
              <div className="h-px w-full bg-white/15" />

              <nav
                aria-label="Secondary links"
                className="grid grid-cols-2 gap-4 font-display text-sm font-semibold uppercase text-[#a3a3a3]"
              >
                {SECONDARY_LINKS.map((item) => (
                  <Link
                    key={item.label}
                    to={item.to}
                    onClick={onClose}
                    className="transition-colors hover:text-brand-white"
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>

              <a
                href="https://instagram.com"
                target="_blank"
                rel="noreferrer"
                onClick={onClose}
                className="inline-flex items-center gap-3 text-[13px] text-[#a3a3a3] transition-colors hover:text-brand-white"
              >
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                </svg>
                <span>@NINE7EVEN.STUDIO</span>
              </a>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
