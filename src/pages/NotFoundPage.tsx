import { Link } from 'react-router-dom';
import { SeoHead } from '@/components/common/SeoHead';

export function NotFoundPage() {
  return (
    <section className="mx-auto flex max-w-3xl flex-col items-start gap-5 px-4 py-24 sm:px-6">
      <SeoHead
        title="Page Not Found"
        description="The requested page could not be found."
        noIndex
      />
      <p className="text-xs tracking-[0.25em] uppercase text-brand-grey">404</p>
      <h1 className="font-display text-3xl font-medium text-brand-black sm:text-4xl">
        Page not found
      </h1>
      <p className="text-sm text-brand-charcoal">
        The page you requested does not exist or has been moved.
      </p>
      <Link
        to="/"
        className="inline-flex items-center bg-brand-black px-5 py-2.5 text-xs font-medium tracking-[0.16em] uppercase text-brand-white transition-colors hover:bg-brand-charcoal"
      >
        Return Home
      </Link>
    </section>
  );
}
