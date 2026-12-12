import { Link } from 'react-router-dom';
import { Accordion } from '@/components/common/Accordion';
import { Breadcrumb } from '@/components/common/Breadcrumb';
import { SeoHead } from '@/components/common/SeoHead';
import { useCatalog } from '@/hooks/useCatalog';
import type { FaqItem } from '@/types';
import { formatCurrencyInr } from '@/utils/format';

export function FaqPage() {
  const { storefrontSettings } = useCatalog();
  const cmsFaqs = storefrontSettings.faqItems ?? [];

  const defaultFaqs: FaqItem[] = [
    {
      id: 'faq-1',
      category: 'Orders & Shipping',
      question: 'When do orders dispatch and what is the complimentary shipping threshold?',
      answer: `Orders dispatch within 2–3 business days across India. Shipping is complimentary on orders above ${formatCurrencyInr(storefrontSettings.freeShippingThresholdInr)}.`,
    },
    {
      id: 'faq-2',
      category: 'Sizing & Fit',
      question: 'How do NINE7EVEN® oversized silhouettes fit?',
      answer:
        'Our silhouettes are cut with an architectural drop-shoulder profile. Consult the Size Guide on any garment page for flat chest, length, and shoulder measurements.',
    },
    {
      id: 'faq-3',
      category: 'Exchanges & Returns',
      question: 'What is your exchange policy?',
      answer:
        'Unused pieces with original tags intact qualify for our 7-day exchange window. Contact Studio Support on the Contact page with your order number.',
    },
    {
      id: 'faq-4',
      category: 'Design Showcases & Collective',
      question: 'How do independent creators collaborate with NINE7EVEN®?',
      answer:
        'Creators can apply and submit capsule concepts through the NINE7EVEN® Collective portal. Curated releases credit the designer and settle per-agreement royalties.',
    },
  ];

  const items = cmsFaqs.length > 0 ? cmsFaqs : defaultFaqs;

  return (
    <div className="mx-auto max-w-4xl px-6 py-12 lg:px-16 lg:py-20">
      <SeoHead
        title="Frequently Asked Questions — NINE7EVEN®"
        description="Answers covering shipping, sizing, exchanges, garment care, and NINE7EVEN® Collective."
        canonicalPath="/faq"
      />
      <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'FAQ' }]} />

      <div className="mt-4 space-y-3 border-b border-brand-border pb-6">
        <p className="font-display text-[11px] font-bold tracking-[0.18em] uppercase text-brand-muted">
          Client Care &amp; Archive Notes
        </p>
        <h1 className="font-display text-3xl font-black uppercase tracking-tight text-brand-black lg:text-4xl">
          Frequently Asked Questions
        </h1>
      </div>

      <div className="mt-4 border-b border-brand-border">
        {items.map((item) => (
          <Accordion
            key={item.id}
            title={`${item.category ? `${item.category} · ` : ''}${item.question}`}
          >
            {item.answer}
          </Accordion>
        ))}
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border border-brand-border bg-brand-offwhite p-6">
        <div>
          <p className="font-display text-sm font-bold uppercase text-brand-black">
            Need direct studio assistance?
          </p>
          <p className="text-xs text-brand-muted">
            Reach us directly with sizing questions, order tracking, or collaboration inquiries.
          </p>
        </div>
        <Link
          to="/contact"
          className="font-display inline-flex h-11 items-center bg-brand-black px-6 text-xs font-bold tracking-[0.08em] uppercase text-brand-white transition-colors hover:bg-brand-charcoal"
        >
          Contact Studio
        </Link>
      </div>
    </div>
  );
}
