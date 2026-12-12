import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { useReducedMotionPref } from '@/hooks/useReducedMotionPref';

interface RevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
}

/**
 * Lightweight scroll-triggered entrance wrapper that respects prefers-reduced-motion.
 */
export function Reveal({ children, className, delay = 0 }: RevealProps) {
  const reducedMotion = useReducedMotionPref();

  if (reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1], delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
