import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/utils/cn';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'pill';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-brand-black text-brand-white border border-brand-black hover:bg-brand-charcoal rounded-none',
  secondary:
    'bg-brand-white text-brand-black border border-brand-black hover:bg-brand-offwhite rounded-none',
  outline:
    'bg-transparent text-brand-black border border-brand-border hover:border-brand-black rounded-none',
  ghost: 'bg-transparent text-brand-black hover:bg-brand-surface rounded-none',
  pill: 'bg-brand-black text-brand-white hover:bg-brand-charcoal rounded-full',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-10 px-4 py-2 text-[11px]',
  md: 'h-12 px-6 text-[12px]',
  lg: 'h-14 px-8 text-[13px]',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={cn(
        'font-display inline-flex cursor-pointer items-center justify-center gap-2 font-bold tracking-[0.08em] uppercase transition-[color,background-color,border-color,opacity,transform] duration-200 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
