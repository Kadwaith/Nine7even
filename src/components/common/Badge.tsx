import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

type BadgeTone = 'dark' | 'outline' | 'muted';

interface BadgeProps {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  dark: 'bg-brand-black text-brand-white',
  outline: 'border border-brand-black bg-brand-white text-brand-black',
  muted: 'bg-brand-offwhite text-brand-charcoal',
};

export function Badge({ tone = 'muted', className, children }: BadgeProps) {
  return (
    <span
      className={cn(
        'font-display inline-flex items-center rounded-full px-3 py-1 text-[10px] font-bold tracking-[0.08em] uppercase',
        TONE_CLASSES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
