import { Fragment } from 'react';
import { Link } from 'react-router-dom';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface BreadcrumbProps {
  items: BreadcrumbItem[];
  inverted?: boolean;
}

export function Breadcrumb({ items, inverted = false }: BreadcrumbProps) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs uppercase">
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <Fragment key={`${item.label}-${idx}`}>
            {idx > 0 && (
              <span aria-hidden="true" className={inverted ? 'text-white/40' : 'text-brand-muted'}>
                /
              </span>
            )}
            {item.to && !isLast ? (
              <Link
                to={item.to}
                className={
                  inverted
                    ? 'text-white/70 transition-colors hover:text-white'
                    : 'text-brand-muted transition-colors hover:text-brand-black'
                }
              >
                {item.label}
              </Link>
            ) : (
              <span
                className={inverted ? 'font-medium text-white' : 'font-medium text-brand-black'}
                aria-current={isLast ? 'page' : undefined}
              >
                {item.label}
              </span>
            )}
          </Fragment>
        );
      })}
    </nav>
  );
}
