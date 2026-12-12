import { Link } from 'react-router-dom';
import { Breadcrumb } from '@/components/common/Breadcrumb';
import { Button } from '@/components/common/Button';
import { SeoHead } from '@/components/common/SeoHead';

interface InfoPageProps {
  title: string;
  eyebrow: string;
  body: string;
  canonicalPath?: string;
}

export function InfoPage({ title, eyebrow, body, canonicalPath }: InfoPageProps) {
  return (
    <div className="mx-auto max-w-3xl px-6 py-12 lg:px-16 lg:py-20">
      <SeoHead title={title} description={body} canonicalPath={canonicalPath} />
      <div className="space-y-4">
        <Breadcrumb items={[{ label: 'HOME', to: '/' }, { label: title.toUpperCase() }]} />
        <p className="font-display text-xs font-bold tracking-[0.14em] uppercase text-brand-muted">
          {eyebrow}
        </p>
        <h1 className="font-display text-3xl font-black uppercase tracking-tight text-brand-black lg:text-4xl">
          {title}
        </h1>
        <p className="text-base leading-relaxed text-brand-charcoal">{body}</p>
        <div className="pt-4">
          <Link to="/shop">
            <Button variant="primary">Continue Shopping</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
