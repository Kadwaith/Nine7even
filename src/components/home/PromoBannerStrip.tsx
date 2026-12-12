import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, Copy, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '@/hooks/useCart';
import { useCatalog } from '@/hooks/useCatalog';
import { useReducedMotionPref } from '@/hooks/useReducedMotionPref';
import { trackSelectPromotion, trackViewPromotion } from '@/services/analytics';

export function PromoBannerStrip() {
  const { storefrontSettings } = useCatalog();
  const { applyPromoCode, openDrawer } = useCart();
  const reducedMotion = useReducedMotionPref();
  const [dismissedKey, setDismissedKey] = useState<string | null>(() => {
    try {
      return window.sessionStorage.getItem('n7_dismissed_promo') ?? null;
    } catch {
      return null;
    }
  });
  const [copied, setCopied] = useState(false);
  const [appliedMsg, setAppliedMsg] = useState<string | null>(null);
  const trackedRef = useRef(false);

  const hasContent = Boolean(
    storefrontSettings.promoBannerEnabled &&
    (storefrontSettings.promoBannerTitle.trim() ||
      storefrontSettings.promoBannerCode.trim() ||
      storefrontSettings.promoBannerSubtitle.trim())
  );

  const promoKey = `${storefrontSettings.promoBannerTitle}:${storefrontSettings.promoBannerSubtitle}:${storefrontSettings.promoBannerCode}:${storefrontSettings.promoBannerDiscountPercent}:${storefrontSettings.promoBannerImage}`;
  const isVisible = hasContent && dismissedKey !== promoKey;

  useEffect(() => {
    if (!isVisible || trackedRef.current) return;
    trackedRef.current = true;
    trackViewPromotion({
      promotionId: storefrontSettings.promoBannerCode || 'storefront-promo',
      promotionName: storefrontSettings.promoBannerTitle || 'Storefront Promo Banner',
    });
  }, [isVisible, storefrontSettings.promoBannerCode, storefrontSettings.promoBannerTitle]);

  const handleDismiss = () => {
    setDismissedKey(promoKey);
    try {
      window.sessionStorage.setItem('n7_dismissed_promo', promoKey);
    } catch {
      // Ignore storage error
    }
  };

  const handleApplyOrCopy = async () => {
    const code = storefrontSettings.promoBannerCode.trim().toUpperCase();
    trackSelectPromotion({
      promotionId: code || 'storefront-promo',
      promotionName: storefrontSettings.promoBannerTitle || 'Storefront Promo Banner',
    });
    if (!code) return;

    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard optional
    }

    const res = applyPromoCode(code);
    if (res.ok) {
      setAppliedMsg(`${code} applied to bag`);
      window.setTimeout(() => openDrawer(), 450);
    } else {
      setAppliedMsg(`Code ${code} copied`);
    }
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.section
          aria-label="Seasonal promotional campaign"
          initial={reducedMotion ? false : { opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
          transition={{ duration: 0.28 }}
          className="border-y border-brand-black bg-brand-offwhite text-brand-black"
        >
          <div className="mx-auto flex max-w-360 flex-wrap items-center justify-between gap-4 px-6 py-4 lg:px-16">
            <div className="flex min-w-0 flex-1 items-center gap-4">
              {storefrontSettings.promoBannerImage && (
                <img
                  src={storefrontSettings.promoBannerImage}
                  alt={storefrontSettings.promoBannerTitle || 'Promotional campaign'}
                  className="hidden h-14 w-14 shrink-0 border border-brand-black/25 object-cover sm:block"
                />
              )}
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-tech inline-flex items-center gap-1 bg-brand-black px-2 py-0.5 text-[10px] font-bold tracking-[0.16em] uppercase text-brand-offwhite">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    <span>Studio Campaign</span>
                  </span>
                  {storefrontSettings.promoBannerDiscountPercent > 0 && (
                    <span className="font-mono-tech border border-brand-accent/40 bg-brand-white px-2 py-0.5 text-[10px] font-bold uppercase text-brand-accent">
                      {storefrontSettings.promoBannerDiscountPercent}% OFF
                    </span>
                  )}
                  <h2 className="font-display truncate text-sm font-black uppercase tracking-tight">
                    {storefrontSettings.promoBannerTitle || 'Seasonal Offer Active'}
                  </h2>
                </div>
                {storefrontSettings.promoBannerSubtitle && (
                  <p className="truncate text-xs text-brand-muted">
                    {storefrontSettings.promoBannerSubtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {storefrontSettings.promoBannerCode && (
                <button
                  type="button"
                  onClick={() => void handleApplyOrCopy()}
                  className="font-display inline-flex h-9 cursor-pointer items-center gap-2 rounded-xs border border-brand-black bg-brand-white px-3.5 text-[11px] font-bold tracking-[0.12em] uppercase text-brand-black transition-colors hover:bg-brand-black hover:text-brand-white"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{appliedMsg || `Use ${storefrontSettings.promoBannerCode}`}</span>
                </button>
              )}

              <Link
                to="/shop"
                onClick={() =>
                  trackSelectPromotion({
                    promotionId: storefrontSettings.promoBannerCode || 'promo-banner-shop',
                    promotionName: storefrontSettings.promoBannerTitle || 'Storefront Promo Banner',
                  })
                }
                className="font-display inline-flex h-9 items-center gap-1.5 rounded-xs bg-brand-black px-4 text-[11px] font-bold tracking-[0.12em] uppercase text-brand-white transition-colors hover:bg-brand-charcoal"
              >
                <span>Shop Offer</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>

              <button
                type="button"
                onClick={handleDismiss}
                aria-label="Dismiss promotional offer"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xs text-brand-muted transition-colors hover:bg-brand-border/50 hover:text-brand-black"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
