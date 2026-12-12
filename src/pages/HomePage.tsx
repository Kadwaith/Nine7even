import { AnimatePresence, motion, useScroll, useTransform } from 'framer-motion';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CinematicReveal } from '@/components/common/CinematicReveal';
import { SeoHead } from '@/components/common/SeoHead';
import { DropCountdown } from '@/components/home/DropCountdown';
import { LookbookSection } from '@/components/home/LookbookSection';
import { PromoBannerStrip } from '@/components/home/PromoBannerStrip';
import { TestimonialsSection } from '@/components/home/TestimonialsSection';
import { ProductCard } from '@/components/product/ProductCard';
import { ProductCarousel } from '@/components/product/ProductCarousel';
import { useCatalog } from '@/hooks/useCatalog';
import { useRecentlyViewed } from '@/hooks/useRecentlyViewed';
import { useReducedMotionPref } from '@/hooks/useReducedMotionPref';
import { cinematicReveal, editorialEase, editorialLine, editorialSequence } from '@/lib/motion';
import { trackSelectPromotion, trackViewPromotion } from '@/services/analytics';
import { env } from '@/services/env';
import type { HeroSlide } from '@/types';
import { cn } from '@/utils/cn';
import { slugifyTerm } from '@/utils/slug';

const TICKER_ITEMS = [
  'NINE7EVEN® STUDIO // ARCHIVE 009',
  '380–460 GSM HEAVYWEIGHT COMBED COTTON',
  'ARCHITECTURAL DROP-SHOULDER DRAPE',
  'PRODUCED IN LIMITED STUDIO BATCHES',
  'QUIETLY DIFFERENT // PERMANENTLY BUILT',
];

export function HomePage() {
  const reducedMotion = useReducedMotionPref();
  const {
    collections,
    products,
    storefrontSettings,
    campaigns,
    isLoading,
    getCollectionCoverImage,
  } = useCatalog();

  const homeCategories = useMemo(() => {
    const visible = collections
      .filter((c) => c.slug !== 'new-arrivals' && c.isVisible)
      .map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        imageUrl: getCollectionCoverImage(c),
      }));

    const seenSlugs = new Set(visible.map((c) => slugifyTerm(c.slug)));
    for (const product of products) {
      if (visible.length >= 4) break;
      const catSlug = slugifyTerm(product.category);
      if (!catSlug || seenSlugs.has(catSlug)) continue;
      seenSlugs.add(catSlug);
      visible.push({
        id: `cat-${catSlug}`,
        name: product.category,
        slug: catSlug,
        imageUrl: product.images[0] || '/images/cat-oversized.png',
      });
    }

    return visible.slice(0, 4);
  }, [collections, products, getCollectionCoverImage]);

  const curatedDropProducts = useMemo(() => {
    const flagged = products.filter((p) => p.isNewArrival || p.isFeatured || p.isBestSeller);
    return (flagged.length > 0 ? flagged : products).slice(0, 8);
  }, [products]);

  const { recentlyViewedProducts } = useRecentlyViewed();

  const heroSlides = useMemo<HeroSlide[]>(() => {
    const primary: HeroSlide = {
      id: 'primary-hero',
      eyebrow: storefrontSettings.heroEyebrow,
      title: storefrontSettings.heroTitle,
      subtitle: storefrontSettings.heroSubtitle,
      ctaLabel: storefrontSettings.heroCtaLabel || 'Shop the Drop',
      ctaLink: storefrontSettings.heroCtaLink || '/collections/new-arrivals',
      desktopImage: storefrontSettings.heroDesktopImage || '/images/hero-desktop.png',
      mobileImage:
        storefrontSettings.heroMobileImage ||
        storefrontSettings.heroDesktopImage ||
        '/images/hero-mobile.png',
    };
    const extras = (storefrontSettings.heroSlides ?? []).filter(
      (s) => s.title.trim() || s.desktopImage.trim()
    );
    return [primary, ...extras];
  }, [storefrontSettings]);

  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [hoveredSilhouetteId, setHoveredSilhouetteId] = useState<string | null>(null);
  const safeSlideIdx = activeSlideIdx >= heroSlides.length ? 0 : activeSlideIdx;
  const activeSlide = heroSlides[safeSlideIdx];

  const heroSectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroSectionRef,
    offset: ['start start', 'end start'],
  });
  const heroMediaY = useTransform(heroScrollProgress, [0, 1], ['0%', '12%']);
  const heroMediaScale = useTransform(heroScrollProgress, [0, 1], [1, 1.06]);

  const promoTrackedRef = useRef(false);
  useEffect(() => {
    if (campaigns.length === 0 || promoTrackedRef.current) return;
    promoTrackedRef.current = true;
    for (const c of campaigns) {
      trackViewPromotion({ promotionId: c.id, promotionName: c.title });
    }
  }, [campaigns]);

  useEffect(() => {
    if (heroSlides.length <= 1 || reducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveSlideIdx((prev) => (prev + 1) % heroSlides.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [heroSlides.length, reducedMotion]);

  const seoTitle =
    storefrontSettings.seoMeta?.homeTitle?.trim() ||
    'NINE7EVEN® — Contemporary Fashion & Lifestyle';
  const seoDescription =
    storefrontSettings.seoMeta?.homeDescription?.trim() ||
    'NINE7EVEN® creates modern everyday essentials around architectural silhouettes, heavyweight combed cotton, and minimalist tailoring.';
  const seoOgImage =
    storefrontSettings.seoMeta?.defaultOgImage?.trim() ||
    storefrontSettings.heroDesktopImage ||
    '/images/hero-desktop.png';

  const organizationSchema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'NINE7EVEN®',
    url: env.siteUrl,
    ...(env.phoneNumber ? { telephone: env.phoneNumber } : {}),
  };

  const websiteSchema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'NINE7EVEN®',
    url: env.siteUrl,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${env.siteUrl}/search?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };

  return (
    <div className="flex flex-col bg-brand-offwhite">
      <SeoHead
        title={seoTitle}
        description={seoDescription}
        canonicalPath="/"
        ogImage={seoOgImage}
        structuredData={[organizationSchema, websiteSchema]}
      />

      {/* BAND 1: Asymmetric Editorial Monolith Split Hero */}
      <section
        ref={heroSectionRef}
        className="grid w-full grid-cols-1 border-b border-brand-black bg-brand-black text-brand-offwhite lg:min-h-[86svh] lg:grid-cols-[1.06fr_0.94fr]"
      >
        {/* Left Monumental Obsidian Copy Tower */}
        <div className="order-2 flex flex-col justify-between gap-10 border-t border-white/15 px-6 py-10 sm:px-10 lg:order-1 lg:border-t-0 lg:border-r lg:px-16 lg:py-14">
          <div className="flex items-center justify-between border-b border-white/15 pb-4">
            <span className="font-mono-tech text-[10px] tracking-[0.22em] uppercase text-brand-accent">
              EDITION // {String(safeSlideIdx + 1).padStart(2, '0')} OF{' '}
              {String(heroSlides.length).padStart(2, '0')}
            </span>
            <span className="font-mono-tech hidden text-[10px] tracking-[0.18em] uppercase text-white/55 sm:inline">
              ATELIER ARCHITECTURAL SERIES
            </span>
          </div>

          <motion.div
            key={`hero-copy-${activeSlide.id}`}
            variants={editorialSequence}
            initial={reducedMotion ? false : 'hidden'}
            animate="visible"
            className="space-y-5"
          >
            {activeSlide.eyebrow && (
              <div className="overflow-hidden">
                <motion.p
                  variants={editorialLine}
                  className="font-mono-tech text-[11px] font-bold tracking-[0.22em] uppercase text-brand-offwhite/75"
                >
                  {activeSlide.eyebrow}
                </motion.p>
              </div>
            )}

            <div className="overflow-hidden">
              <motion.h1
                variants={editorialLine}
                className="font-display text-[clamp(2.6rem,6vw,5.25rem)] leading-[0.9] font-black tracking-tight uppercase text-brand-white"
              >
                {activeSlide.title}
              </motion.h1>
            </div>

            {activeSlide.subtitle && (
              <div className="overflow-hidden">
                <motion.p
                  variants={editorialLine}
                  className="font-editorial max-w-xl text-xl leading-snug italic text-brand-offwhite/85 lg:text-2xl"
                >
                  {activeSlide.subtitle}
                </motion.p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-3">
              <Link
                to={activeSlide.ctaLink || '/collections/new-arrivals'}
                className="font-display inline-flex h-13 items-center justify-center gap-3 bg-brand-offwhite px-8 text-[12px] font-extrabold tracking-[0.14em] uppercase text-brand-black transition-colors duration-200 hover:bg-brand-white"
              >
                <span>{activeSlide.ctaLabel || 'Shop the Drop'}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/shop"
                className="font-display inline-flex h-13 items-center justify-center border border-white/30 px-6 text-[12px] font-bold tracking-[0.12em] uppercase text-brand-offwhite transition-colors hover:border-brand-white hover:text-brand-white"
              >
                Full Archive
              </Link>
            </div>
          </motion.div>

          {/* Bottom Slide Switcher & Controls */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-5">
            {heroSlides.length > 1 ? (
              <div className="flex items-center gap-2">
                {heroSlides.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => setActiveSlideIdx(idx)}
                    aria-label={`View hero slide ${idx + 1}: ${slide.title}`}
                    className={cn(
                      'group relative h-12 w-16 cursor-pointer overflow-hidden border transition-all',
                      idx === safeSlideIdx
                        ? 'border-brand-offwhite opacity-100'
                        : 'border-white/20 opacity-45 hover:opacity-80'
                    )}
                  >
                    <img
                      src={slide.desktopImage || slide.mobileImage}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            ) : (
              <span className="font-mono-tech text-[10px] tracking-[0.18em] uppercase text-white/50">
                SEASON 2026 // ENGINEERED IN INDIA
              </span>
            )}

            {heroSlides.length > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous hero slide"
                  onClick={() =>
                    setActiveSlideIdx((prev) => (prev - 1 + heroSlides.length) % heroSlides.length)
                  }
                  className="inline-flex h-10 w-10 cursor-pointer items-center justify-center border border-white/25 text-brand-white transition-colors hover:bg-brand-white hover:text-brand-black"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Next hero slide"
                  onClick={() => setActiveSlideIdx((prev) => (prev + 1) % heroSlides.length)}
                  className="inline-flex h-10 w-10 cursor-pointer items-center justify-center border border-white/25 text-brand-white transition-colors hover:bg-brand-white hover:text-brand-black"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Full-Bleed Parallax Visual Frame */}
        <div className="relative order-1 min-h-[46svh] overflow-hidden bg-brand-charcoal lg:order-2 lg:min-h-full">
          <AnimatePresence initial={false} mode="sync">
            <motion.picture
              key={activeSlide.id}
              variants={cinematicReveal}
              initial={reducedMotion ? false : 'hidden'}
              animate="visible"
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 1.02 }}
              transition={{ duration: reducedMotion ? 0.01 : 0.72, ease: editorialEase }}
              style={reducedMotion ? undefined : { y: heroMediaY, scale: heroMediaScale }}
              className="absolute inset-0 block will-change-transform"
            >
              <source media="(min-width: 768px)" srcSet={activeSlide.desktopImage} />
              <img
                src={activeSlide.mobileImage || activeSlide.desktopImage}
                alt={activeSlide.title || 'NINE7EVEN architectural streetwear campaign'}
                width={1920}
                height={1080}
                fetchPriority="high"
                decoding="async"
                className="h-full w-full object-cover object-center"
              />
            </motion.picture>
          </AnimatePresence>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/50 via-transparent to-black/20"
          />
          <span className="font-mono-tech pointer-events-none absolute right-5 bottom-5 border border-white/25 bg-black/55 px-3 py-1.5 text-[10px] tracking-[0.16em] uppercase text-brand-offwhite backdrop-blur-xs">
            COLLECTION // 009
          </span>
        </div>
      </section>

      {/* BAND 2: Kinetic Marquee Strip + CMS Promo Strip + Drop Countdown */}
      <div
        aria-hidden="true"
        className="overflow-hidden border-b border-brand-black/15 bg-brand-surface py-3 text-brand-black"
      >
        <div className="n7-marquee-track font-mono-tech flex items-center gap-10 text-[10px] font-bold tracking-[0.22em] uppercase whitespace-nowrap">
          {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, idx) => (
            <span key={idx} className="inline-flex items-center gap-10">
              <span>{item}</span>
              <span className="text-brand-accent">◆</span>
            </span>
          ))}
        </div>
      </div>

      <PromoBannerStrip />
      <DropCountdown
        label={storefrontSettings.dropCountdownLabel}
        targetIso={storefrontSettings.dropCountdownAt}
      />

      {/* BAND 3: Editorial Campaign Spreads */}
      {campaigns.length > 0 && (
        <section
          aria-label="Featured Campaigns"
          className="mx-auto w-full max-w-360 px-6 pt-12 lg:px-16 lg:pt-16"
        >
          <div className="mb-6 flex items-baseline justify-between border-b border-brand-border pb-3">
            <span className="font-mono-tech text-[11px] font-bold tracking-[0.18em] uppercase text-brand-muted">
              ACTIVE EDITORIAL CAMPAIGNS ({campaigns.length})
            </span>
            <Link
              to="/shop"
              className="font-mono-tech text-[11px] uppercase underline underline-offset-4 text-brand-black"
            >
              View All Drops
            </Link>
          </div>
          <div
            className={cn(
              'grid grid-cols-1 gap-5',
              campaigns.length === 1 ? 'md:grid-cols-1' : 'md:grid-cols-2'
            )}
          >
            {campaigns.map((campaign, index) => (
              <CinematicReveal key={campaign.id} delay={index * 0.08} className="overflow-hidden">
                <Link
                  to={campaign.ctaLink || '/shop'}
                  onClick={() =>
                    trackSelectPromotion({
                      promotionId: campaign.id,
                      promotionName: campaign.title,
                    })
                  }
                  className={cn(
                    'group relative flex items-end overflow-hidden border border-brand-black bg-brand-black p-6 text-brand-white lg:p-10',
                    campaigns.length === 1
                      ? 'aspect-4/5 md:aspect-[21/9]'
                      : 'aspect-4/5 md:aspect-16/11'
                  )}
                >
                  {campaign.imageUrl && (
                    <img
                      src={campaign.imageUrl}
                      alt={campaign.title}
                      width={1200}
                      height={825}
                      loading="lazy"
                      decoding="async"
                      className="absolute inset-0 h-full w-full object-cover opacity-80 transition-transform duration-700 ease-[cubic-bezier(0.19,1,0.22,1)] group-hover:scale-[1.03]"
                    />
                  )}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-linear-to-t from-black/85 via-black/30 to-transparent"
                  />
                  <span className="font-mono-tech absolute top-5 left-5 border border-white/25 bg-black/55 px-2.5 py-1 text-[10px] tracking-[0.18em] uppercase text-brand-offwhite backdrop-blur-xs">
                    CAMPAIGN // {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="relative z-10 flex w-full flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
                    <div className="max-w-md space-y-2">
                      {campaign.badgeText && (
                        <span className="font-mono-tech inline-block bg-brand-accent px-2.5 py-1 text-[10px] font-bold tracking-[0.16em] uppercase text-brand-white">
                          {campaign.badgeText}
                        </span>
                      )}
                      <h2 className="font-display text-2xl font-black tracking-tight uppercase lg:text-3xl">
                        {campaign.title}
                      </h2>
                      {campaign.subtitle && (
                        <p className="font-editorial text-base italic leading-snug text-brand-offwhite/90 lg:text-lg">
                          {campaign.subtitle}
                        </p>
                      )}
                    </div>
                    <span className="font-display inline-flex shrink-0 items-center gap-2 bg-brand-offwhite px-5 py-2.5 text-[11px] font-extrabold tracking-[0.14em] uppercase text-brand-black transition-colors group-hover:bg-brand-white">
                      <span>{campaign.ctaLabel || 'Explore'}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              </CinematicReveal>
            ))}
          </div>
        </section>
      )}

      {/* BAND 4: Curated Drop Showcase + Interactive Vertical Silhouette Gallery */}
      <section
        aria-labelledby="curated-drop-heading"
        className="mx-auto w-full max-w-360 px-6 pt-8 pb-12 lg:px-16 lg:pt-14 lg:pb-20"
      >
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-y border-brand-black/15 py-4 lg:mb-10 lg:py-5">
          <div>
            <p className="font-mono-tech text-[10px] font-bold tracking-[0.2em] uppercase text-brand-accent">
              CATALOG DISPATCH // {String(curatedDropProducts.length).padStart(2, '0')} PIECES
            </p>
            <h2
              id="curated-drop-heading"
              className="font-display mt-1 text-3xl font-black tracking-tight uppercase text-brand-black lg:text-[38px]"
            >
              Drop 09 Highlights
            </h2>
          </div>
          <Link
            to="/shop"
            className="font-display inline-flex min-h-11 items-center gap-2 border border-brand-black bg-brand-white px-5 text-xs font-bold tracking-widest uppercase text-brand-black transition-colors hover:bg-brand-black hover:text-brand-white"
          >
            <span>Explore Full Archive</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {isLoading && products.length === 0 ? (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex animate-pulse flex-col gap-3">
                <div className="aspect-3/4 w-full bg-brand-surface" />
                <div className="h-4 w-3/4 bg-brand-surface" />
                <div className="h-3 w-1/3 bg-brand-surface" />
              </div>
            ))}
          </div>
        ) : (
          <ProductCarousel products={curatedDropProducts} label="Curated Drop Highlights" />
        )}

        {/* Interactive Silhouette Flex-Gallery */}
        {homeCategories.length > 0 && (
          <div className="mt-12 lg:mt-20">
            <div className="mb-6 flex items-baseline justify-between border-b border-brand-border pb-3 lg:mb-8">
              <div>
                <p className="font-mono-tech text-[10px] tracking-[0.2em] uppercase text-brand-muted">
                  FORM &amp; PROPORTION
                </p>
                <h2 className="font-display mt-1 text-2xl font-black tracking-tight uppercase text-brand-black lg:text-3xl">
                  Shop by Silhouette
                </h2>
              </div>
              <Link
                to="/collections/new-arrivals"
                className="font-mono-tech text-[11px] font-bold tracking-widest uppercase underline underline-offset-4 text-brand-black"
              >
                New Arrivals
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-4 lg:flex lg:h-128 lg:gap-3">
              {homeCategories.map((category, idx) => {
                const isExpanded = hoveredSilhouetteId === category.id;
                const isDimmed = hoveredSilhouetteId !== null && !isExpanded;
                return (
                  <Link
                    key={category.id}
                    to={`/collections/${category.slug}`}
                    onMouseEnter={() => setHoveredSilhouetteId(category.id)}
                    onMouseLeave={() => setHoveredSilhouetteId(null)}
                    className={cn(
                      'group relative flex aspect-3/4 flex-col justify-end overflow-hidden border border-brand-black/15 bg-brand-black transition-all duration-500 ease-[cubic-bezier(0.19,1,0.22,1)] lg:aspect-auto lg:h-full',
                      isExpanded ? 'lg:flex-[1.6]' : 'lg:flex-1',
                      isDimmed && 'lg:opacity-80'
                    )}
                  >
                    <img
                      src={category.imageUrl}
                      alt={`${category.name} silhouette`}
                      width={750}
                      height={1000}
                      loading="lazy"
                      decoding="async"
                      className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.19,1,0.22,1)] group-hover:scale-[1.05]"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-linear-to-t from-black/80 via-black/15 to-transparent"
                    />
                    <span className="font-mono-tech relative z-10 m-4 self-start border border-white/25 bg-black/50 px-2 py-0.5 text-[10px] tracking-[0.16em] text-brand-offwhite backdrop-blur-xs">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="relative z-10 mt-auto flex items-center justify-between gap-2 p-5 text-brand-white">
                      <span className="font-display text-sm font-black tracking-[0.12em] uppercase lg:text-base">
                        {category.name}
                      </span>
                      <ArrowRight
                        className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1"
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* BAND 5: Obsidian Manifesto & Asymmetric Materiality Dossier */}
      <section className="w-full border-y border-brand-black bg-brand-black px-6 py-12 text-brand-white lg:px-16 lg:py-22">
        <div className="mx-auto flex max-w-4xl flex-col items-start gap-6 lg:items-center lg:text-center">
          <span className="font-mono-tech border border-white/20 px-3 py-1 text-[10px] font-bold tracking-[0.22em] uppercase text-brand-accent">
            ATELIER MANIFESTO // N7
          </span>
          <h2 className="font-display text-[32px] leading-[1.02] font-black tracking-tight uppercase lg:text-6xl">
            {storefrontSettings.statementTitle}
          </h2>
          <p className="font-editorial max-w-2xl text-2xl leading-snug italic text-brand-offwhite/90 lg:text-3xl">
            &ldquo;{storefrontSettings.statementBody}&rdquo;
          </p>
        </div>
      </section>

      <section className="mx-auto w-full max-w-360 px-6 py-10 lg:px-16 lg:py-20">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.08fr_0.92fr] lg:gap-20">
          <CinematicReveal className="relative">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-3 -left-3 hidden h-full w-full border border-brand-black/25 sm:block"
            />
            <div className="relative aspect-4/5 max-h-155 w-full overflow-hidden border border-brand-black/15 bg-brand-surface">
              <img
                src={storefrontSettings.editorialImage}
                alt="NINE7EVEN studio editorial portrait"
                width={1100}
                height={1375}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            </div>
          </CinematicReveal>

          <div className="flex flex-col items-start gap-6">
            <p className="font-mono-tech text-[11px] font-bold tracking-[0.2em] uppercase text-brand-accent">
              02 // MATERIAL ARCHITECTURE
            </p>
            <h2 className="font-display text-3xl leading-[1.02] font-black uppercase text-brand-black lg:text-[44px]">
              {storefrontSettings.editorialTitle}
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-brand-muted lg:text-base">
              {storefrontSettings.editorialBody}
            </p>

            {/* Studio Spec Grid */}
            <div className="grid w-full grid-cols-3 border border-brand-border bg-brand-white">
              <div className="border-r border-brand-border p-3.5">
                <p className="font-mono-tech text-[9px] tracking-[0.14em] uppercase text-brand-muted">
                  WEIGHT
                </p>
                <p className="font-display mt-1 text-xs font-black uppercase">380–460 GSM</p>
              </div>
              <div className="border-r border-brand-border p-3.5">
                <p className="font-mono-tech text-[9px] tracking-[0.14em] uppercase text-brand-muted">
                  PROPORTION
                </p>
                <p className="font-display mt-1 text-xs font-black uppercase">BOXY DRAPE</p>
              </div>
              <div className="p-3.5">
                <p className="font-mono-tech text-[9px] tracking-[0.14em] uppercase text-brand-muted">
                  PRODUCTION
                </p>
                <p className="font-display mt-1 text-xs font-black uppercase">LIMITED RUN</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to={storefrontSettings.editorialCtaLink || '/shop'}
                className="font-display inline-flex h-12 items-center gap-2 bg-brand-black px-8 text-[12px] font-bold tracking-widest uppercase text-brand-white transition-colors hover:bg-brand-charcoal"
              >
                <span>{storefrontSettings.editorialCtaLabel || 'Explore the Collection'}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link
                to="/collective"
                className="font-display inline-flex h-12 items-center border border-brand-black bg-brand-white px-6 text-[12px] font-bold tracking-widest uppercase text-brand-black transition-colors hover:bg-brand-surface"
              >
                Design Showcases
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* BAND 6: Contact-Sheet Lookbook Gallery */}
      <div className="border-t border-brand-border bg-brand-white pt-10 lg:pt-16">
        <LookbookSection tiles={storefrontSettings.lookbookImages} />
      </div>

      {/* BAND 7: Community Voices & Recently Viewed */}
      <div className="border-t border-brand-border bg-brand-surface py-10 lg:py-16">
        <TestimonialsSection />
      </div>

      {recentlyViewedProducts.length > 0 && (
        <section
          aria-labelledby="recently-viewed-home-heading"
          className="mx-auto w-full max-w-360 border-t border-brand-border px-6 py-10 lg:px-16 lg:py-16"
        >
          <div className="mb-8 flex items-baseline justify-between">
            <h2
              id="recently-viewed-home-heading"
              className="font-display text-lg font-black tracking-tight uppercase text-brand-black lg:text-2xl"
            >
              Recently Viewed
            </h2>
            <Link
              to="/shop"
              className="font-mono-tech text-xs font-bold tracking-widest uppercase underline underline-offset-4 text-brand-muted transition-colors hover:text-brand-black"
            >
              Continue Browsing
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-6">
            {recentlyViewedProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
