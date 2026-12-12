import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/utils/cn';

interface SpotlightCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  tone?: 'light' | 'dark';
  lift?: boolean;
}

/**
 * Clean architectural hairline container without unthrottled layout reads or radial cursor glow.
 */
export function SpotlightCard({
  children,
  tone = 'light',
  className,
  ...props
}: SpotlightCardProps) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-none border transition-colors duration-200',
        tone === 'dark'
          ? 'border-white/15 bg-brand-black hover:border-white/35'
          : 'border-brand-border bg-brand-white hover:border-brand-black',
        className
      )}
      {...props}
    >
      <div className="h-full">{children}</div>
    </div>
  );
}
