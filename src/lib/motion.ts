import type { Variants } from 'framer-motion';

/**
 * NINE7EVEN motion vocabulary.
 *
 * The collection is intentionally small: campaign movement should feel cut and
 * composed, while product interactions stay immediate.
 */
export const editorialEase = [0.19, 1, 0.22, 1] as const;

export const cinematicReveal: Variants = {
  hidden: {
    opacity: 0,
    clipPath: 'inset(0 0 100% 0)',
    scale: 1.035,
  },
  visible: {
    opacity: 1,
    clipPath: 'inset(0 0 0% 0)',
    scale: 1,
    transition: { duration: 0.72, ease: editorialEase },
  },
};

export const editorialSequence: Variants = {
  hidden: {},
  visible: {
    transition: {
      delayChildren: 0.16,
      staggerChildren: 0.1,
    },
  },
};

export const editorialLine: Variants = {
  hidden: { opacity: 0, y: '108%' },
  visible: {
    opacity: 1,
    y: '0%',
    transition: { duration: 0.62, ease: editorialEase },
  },
};

export const menuItem: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.38, ease: editorialEase },
  },
};

export const quietPageTransition: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.32, ease: editorialEase },
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.16, ease: 'easeOut' },
  },
};
