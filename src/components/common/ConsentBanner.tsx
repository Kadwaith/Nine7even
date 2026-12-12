import { useState } from 'react';
import {
  type AnalyticsConsentState,
  getAnalyticsConsent,
  setAnalyticsConsent,
} from '@/services/analytics';
import { env } from '@/services/env';

export function ConsentBanner() {
  const [consent, setConsent] = useState<AnalyticsConsentState>(() => getAnalyticsConsent());

  if (!env.ga4MeasurementId.trim() || consent !== 'unset') {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Analytics privacy consent"
      className="fixed right-4 bottom-20 left-4 z-40 mx-auto max-w-xl rounded-xs border border-brand-black bg-brand-white p-4 text-xs shadow-lg md:bottom-5 md:left-6 md:right-auto"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="leading-relaxed text-brand-charcoal">
          We use privacy-safe analytics cookies (no personal passwords or payment data) to measure
          catalog interest and site performance.
        </p>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => {
              setAnalyticsConsent('denied');
              setConsent('denied');
            }}
            className="font-display cursor-pointer rounded-xs border border-brand-border px-3 py-1.5 text-[11px] font-bold uppercase text-brand-muted hover:border-brand-black hover:text-brand-black"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={() => {
              setAnalyticsConsent('granted');
              setConsent('granted');
            }}
            className="font-display cursor-pointer rounded-xs bg-brand-black px-3 py-1.5 text-[11px] font-bold uppercase text-brand-white hover:bg-brand-charcoal"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}
