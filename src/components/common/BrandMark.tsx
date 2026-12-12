import { Link } from 'react-router-dom';
import { cn } from '@/utils/cn';

interface BrandMarkProps {
  className?: string;
  to?: string;
  inverted?: boolean;
  onClick?: () => void;
}

export function BrandMark({ className, to = '/', inverted = false, onClick }: BrandMarkProps) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className={cn(
        'font-display inline-flex items-baseline text-[20px] font-extrabold tracking-tight uppercase transition-opacity hover:opacity-80 sm:text-[22px]',
        inverted ? 'text-brand-white' : 'text-brand-black',
        className
      )}
      aria-label="NINE7EVEN home"
    >
      <span>NINE7EVEN®</span>
    </Link>
  );
}
