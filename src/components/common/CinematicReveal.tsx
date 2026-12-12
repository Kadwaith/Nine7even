import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { editorialEase } from '@/lib/motion';
import { useReducedMotionPref } from '@/hooks/useReducedMotionPref';

interface CinematicRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
}

/** Smooth editorial reveal that never hides photography behind blank clipped placeholders on mobile. */
export function CinematicReveal({ children, className, delay = 0 }: CinematicRevealProps) {
  const reducedMotion = useReducedMotionPref();

  if (reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0.92, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.01, margin: '200px 0px 200px 0px' }}
      transition={{ duration: 0.42, ease: editorialEase, delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
