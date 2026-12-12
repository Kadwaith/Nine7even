import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect } from 'react';
import { SizeGuideContent } from '@/components/product/SizeGuideContent';
import { useReducedMotionPref } from '@/hooks/useReducedMotionPref';
import type { GuideCategory } from '@/utils/sizeGuide';

interface SizeGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: GuideCategory;
}

export function SizeGuideModal({
  isOpen,
  onClose,
  initialTab = 'regular-tee',
}: SizeGuideModalProps) {
  const reducedMotion = useReducedMotionPref();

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
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            aria-hidden="true"
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Size Guide"
            initial={reducedMotion ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="relative z-10 max-h-[88vh] w-full overflow-y-auto rounded-t-2xl bg-brand-white px-6 pt-3 pb-10 shadow-2xl sm:max-w-xl sm:rounded-sm sm:p-8"
          >
            <div className="mb-3 flex justify-center sm:hidden" aria-hidden="true">
              <div className="h-1 w-10 rounded-full bg-brand-border" />
            </div>

            <div className="mb-6 flex items-center justify-between">
              <h2 className="font-display text-xl font-black uppercase text-brand-black">
                SIZE GUIDE
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close size guide"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center text-brand-black hover:opacity-70"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <SizeGuideContent key={initialTab} initialTab={initialTab} />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
