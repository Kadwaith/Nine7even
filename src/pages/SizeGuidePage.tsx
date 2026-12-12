import { Breadcrumb } from '@/components/common/Breadcrumb';
import { SeoHead } from '@/components/common/SeoHead';
import { SizeGuideContent } from '@/components/product/SizeGuideContent';

export function SizeGuidePage() {
  return (
    <div className="mx-auto max-w-4xl px-6 py-10 lg:px-16 lg:py-16">
      <SeoHead
        title="Size Guide"
        description="Measurement tables and fit guidance for NINE7EVEN® tees, polos, oversized cuts, and hoodies."
        canonicalPath="/size-guide"
      />
      <div className="mb-8 space-y-2">
        <Breadcrumb items={[{ label: 'HOME', to: '/' }, { label: 'SIZE GUIDE' }]} />
        <h1 className="font-display text-3xl font-black uppercase tracking-tight text-brand-black">
          SIZE GUIDE
        </h1>
        <p className="text-sm text-brand-muted">
          Standard reference measurements in inches for NINE7EVEN® sample garments.
        </p>
      </div>

      <SizeGuideContent />
    </div>
  );
}
