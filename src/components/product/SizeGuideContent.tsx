import { useState } from 'react';
import { cn } from '@/utils/cn';
import type { GuideCategory } from '@/utils/sizeGuide';

const TABS: Array<{ id: GuideCategory; label: string }> = [
  { id: 'regular-tee', label: 'REGULAR T-SHIRT' },
  { id: 'polo', label: 'POLO' },
  { id: 'oversized', label: 'OVERSIZED' },
  { id: 'hoodie', label: 'HOODIE' },
];

const MEASUREMENTS: Record<
  GuideCategory,
  Array<{ size: string; chest: number; length: number; shoulder: number }>
> = {
  'regular-tee': [
    { size: 'XS', chest: 36, length: 26, shoulder: 16 },
    { size: 'S', chest: 38, length: 27, shoulder: 17 },
    { size: 'M', chest: 40, length: 28, shoulder: 18 },
    { size: 'L', chest: 42, length: 29, shoulder: 19 },
    { size: 'XL', chest: 44, length: 30, shoulder: 20 },
    { size: 'XXL', chest: 46, length: 31, shoulder: 21 },
  ],
  polo: [
    { size: 'XS', chest: 38, length: 26.5, shoulder: 17 },
    { size: 'S', chest: 40, length: 27.5, shoulder: 18 },
    { size: 'M', chest: 42, length: 28.5, shoulder: 19 },
    { size: 'L', chest: 44, length: 29.5, shoulder: 20 },
    { size: 'XL', chest: 46, length: 30.5, shoulder: 21 },
    { size: 'XXL', chest: 48, length: 31.5, shoulder: 22 },
  ],
  oversized: [
    { size: 'XS', chest: 42, length: 27, shoulder: 20 },
    { size: 'S', chest: 44, length: 28, shoulder: 21 },
    { size: 'M', chest: 46, length: 29, shoulder: 22 },
    { size: 'L', chest: 48, length: 30, shoulder: 23 },
    { size: 'XL', chest: 50, length: 31, shoulder: 24 },
    { size: 'XXL', chest: 52, length: 32, shoulder: 25 },
  ],
  hoodie: [
    { size: 'XS', chest: 44, length: 26.5, shoulder: 21 },
    { size: 'S', chest: 46, length: 27.5, shoulder: 22 },
    { size: 'M', chest: 48, length: 28.5, shoulder: 23 },
    { size: 'L', chest: 50, length: 29.5, shoulder: 24 },
    { size: 'XL', chest: 52, length: 30.5, shoulder: 25 },
    { size: 'XXL', chest: 54, length: 31.5, shoulder: 26 },
  ],
};

export function SizeGuideContent({ initialTab = 'regular-tee' }: { initialTab?: GuideCategory }) {
  const [activeTab, setActiveTab] = useState<GuideCategory>(initialTab);

  return (
    <div className="space-y-6">
      <div className="no-scrollbar flex gap-3 overflow-x-auto" role="tablist">
        {TABS.map((tab) => {
          const active = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'font-display shrink-0 cursor-pointer rounded-xs px-4 py-2 text-xs font-bold uppercase transition-colors',
                active
                  ? 'bg-brand-black text-brand-white'
                  : 'bg-brand-surface text-brand-muted hover:text-brand-black'
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="overflow-x-auto rounded-sm border border-brand-border">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="bg-brand-surface font-display text-[11px] font-extrabold uppercase text-brand-black">
              <th className="p-3">SIZE</th>
              <th className="p-3 text-center">CHEST (IN)</th>
              <th className="p-3 text-center">LENGTH (IN)</th>
              <th className="p-3 text-center">SHOULDER (IN)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border text-[13px]">
            {MEASUREMENTS[activeTab].map((row, idx) => (
              <tr key={row.size} className={idx % 2 === 1 ? 'bg-brand-surface' : 'bg-brand-white'}>
                <td className="font-display p-3 font-bold text-brand-black">{row.size}</td>
                <td className="p-3 text-center text-brand-charcoal">{row.chest}</td>
                <td className="p-3 text-center text-brand-charcoal">{row.length}</td>
                <td className="p-3 text-center text-brand-charcoal">{row.shoulder}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-2">
        <h3 className="font-display text-xs font-extrabold uppercase tracking-[0.08em] text-brand-black">
          HOW TO MEASURE
        </h3>
        <p className="text-sm text-brand-muted">
          <strong className="text-brand-black">1. CHEST:</strong> Measure around the fullest part of
          your chest, keeping the measuring tape horizontal.
        </p>
        <p className="text-sm text-brand-muted">
          <strong className="text-brand-black">2. LENGTH:</strong> Measure from the highest point of
          the shoulder straight down to the hem.
        </p>
      </div>
    </div>
  );
}
