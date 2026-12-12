import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Breadcrumb } from '@/components/common/Breadcrumb';
import { SeoHead } from '@/components/common/SeoHead';
import { useCatalog } from '@/hooks/useCatalog';
import { useReducedMotionPref } from '@/hooks/useReducedMotionPref';
import type { BrandStoryMilestone } from '@/types';
import { cn } from '@/utils/cn';

const DEFAULT_MILESTONES: BrandStoryMilestone[] = [
  {
    id: 'ch-1',
    chapter: '01 / Origin',
    title: 'Built Around Quiet Architecture',
    summary:
      'Founded in India around essential heavyweight garments stripped of seasonal noise. [CMS Editable Placeholder: Add studio founding year, city, and early atelier story.]',
    isPlaceholder: true,
  },
  {
    id: 'ch-2',
    chapter: '02 / Material',
    title: 'Heavyweight Combed Cotton & Form',
    summary:
      'Every drop studies dropped shoulders, structured ribs, and dense brushed fleece tailored to hold silhouette across years of wear.',
  },
  {
    id: 'ch-3',
    chapter: '03 / Collective',
    title: 'Independent Creator Provenance',
    summary:
      'Through NINE7EVEN® Collective, independent visual artists and pattern thinkers author limited capsules with transparent product attribution and royalties.',
  },
  {
    id: 'ch-4',
    chapter: '04 / Horizon',
    title: 'Seasonal Archive Releases',
    summary:
      'Small-batch drops released intentionally rather than continuous fast-cycle overproduction. [CMS Editable Placeholder: Customize future studio roadmap.]',
    isPlaceholder: true,
  },
];

const DEFAULT_VALUES = [
  {
    title: 'Architectural Restraint',
    body: 'Silence speaks louder than oversized logos. Proportions, seams, and negative space do the talking.',
  },
  {
    title: 'Tactile Permanence',
    body: 'Combed heavy-gauge fabrics selected for drape, hand-feel, and multi-season durability.',
  },
  {
    title: 'Creator Provenance',
    body: 'Independent designers receive visible credit on every collaborative piece and fair per-agreement royalties.',
  },
  {
    title: 'Conscious Cadence',
    body: 'Focused capsules crafted in India with intentional run sizes rather than seasonal landfill excess.',
  },
];

export function BrandStoryPage() {
  const { storefrontSettings } = useCatalog();
  const reducedMotion = useReducedMotionPref();
  const story = storefrontSettings.brandStoryContent ?? {};

  const milestones =
    story.milestones && story.milestones.length > 0 ? story.milestones : DEFAULT_MILESTONES;
  const values = story.values && story.values.length > 0 ? story.values : DEFAULT_VALUES;
  const [activeChapterId, setActiveChapterId] = useState(milestones[0]?.id ?? 'ch-1');
  const activeMilestone = milestones.find((m) => m.id === activeChapterId) ?? milestones[0];

  const heroImage =
    story.heroImage?.trim() || storefrontSettings.heroDesktopImage || '/images/hero-desktop.png';
  const craftImage =
    story.craftImage?.trim() ||
    storefrontSettings.editorialImage ||
    '/images/featured-essentials.png';

  return (
    <div className="flex flex-col">
      <SeoHead
        title="Brand Story — NINE7EVEN®"
        description="Discover the design philosophy, architectural craft, and meaning behind NINE7EVEN®."
        canonicalPath="/about"
        ogImage={heroImage}
      />

      {/* Cinematic Opening Sequence */}
      <section className="relative flex min-h-[74vh] items-end overflow-hidden bg-brand-black text-brand-white">
        <img
          src={heroImage}
          alt="NINE7EVEN studio editorial opening frame"
          width={1920}
          height={1080}
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover opacity-65"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-linear-to-t from-black via-black/45 to-black/25"
        />
        <div className="relative z-10 mx-auto w-full max-w-360 px-6 py-14 sm:px-10 lg:px-16 lg:py-24">
          <Breadcrumb inverted items={[{ label: 'Home', to: '/' }, { label: 'Brand Story' }]} />
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.19, 1, 0.22, 1] }}
            className="mt-8 max-w-3xl space-y-4"
          >
            <p className="font-display text-[11px] font-bold tracking-[0.22em] uppercase text-brand-offwhite/80">
              {story.heroEyebrow?.trim() || 'Studio Monograph · NINE7EVEN®'}
            </p>
            <h1 className="font-display text-4xl leading-[0.95] font-black tracking-tight uppercase sm:text-6xl lg:text-7xl">
              {story.heroTitle?.trim() || 'Less Noise. More Presence.'}
            </h1>
            <p className="font-editorial max-w-xl text-xl leading-snug italic text-brand-offwhite/90 sm:text-2xl">
              {story.heroSubtitle?.trim() ||
                'Architectural essentials designed in India for a generation that values silhouette, permanence, and quiet conviction.'}
            </p>
          </motion.div>
        </div>
      </section>

      {/* Monolithic Brand Thesis */}
      <section className="border-b border-brand-border bg-brand-offwhite px-6 py-16 lg:px-16 lg:py-24">
        <div className="mx-auto grid max-w-360 grid-cols-1 gap-8 lg:grid-cols-[0.4fr_1fr] lg:gap-16">
          <p className="font-display text-xs font-bold tracking-[0.18em] uppercase text-brand-muted">
            {story.statementTitle?.trim() || storefrontSettings.statementTitle}
          </p>
          <p className="font-editorial text-2xl leading-relaxed italic text-brand-black sm:text-3xl lg:text-4xl">
            &ldquo;{story.statementQuote?.trim() || storefrontSettings.statementBody}&rdquo;
          </p>
        </div>
      </section>

      {/* Meaning Behind NINE7EVEN & Origin */}
      <section className="mx-auto w-full max-w-360 px-6 py-16 lg:px-16 lg:py-24">
        <div className="grid grid-cols-1 gap-12 border-b border-brand-border pb-16 lg:grid-cols-2 lg:gap-20">
          <article className="space-y-4">
            <p className="font-display text-[11px] font-bold tracking-[0.18em] uppercase text-brand-muted">
              01 / Nomenclature
            </p>
            <h2 className="font-display text-2xl font-black uppercase tracking-tight text-brand-black lg:text-3xl">
              {story.meaningHeading?.trim() || 'The Meaning Behind NINE7EVEN®'}
            </h2>
            <p className="max-w-prose text-sm leading-relaxed text-brand-muted lg:text-base">
              {story.meaningBody?.trim() ||
                '[CMS Editable Placeholder: Share the exact origin, numeric meaning, and founding inspiration behind the NINE7EVEN® name via Admin → Storefront & Pages → Brand Story.]'}
            </p>
          </article>

          <article className="space-y-4">
            <p className="font-display text-[11px] font-bold tracking-[0.18em] uppercase text-brand-muted">
              02 / Origins &amp; Studio Journey
            </p>
            <h2 className="font-display text-2xl font-black uppercase tracking-tight text-brand-black lg:text-3xl">
              {story.originHeading?.trim() || 'Designed in India, Cut Without Compromise'}
            </h2>
            <p className="max-w-prose text-sm leading-relaxed text-brand-muted lg:text-base">
              {story.originBody?.trim() ||
                'Built around simplicity, confidence, and modern structural tailoring using heavyweight combed cotton. [CMS Editable Placeholder: Add verified workshop partnerships, founding studio location, and launch milestones.]'}
            </p>
          </article>
        </div>

        {/* Visual Sequence & Material Architecture */}
        <div className="grid grid-cols-1 items-center gap-10 pt-16 lg:grid-cols-[1.15fr_0.85fr] lg:gap-20">
          <div className="aspect-4/5 max-h-155 overflow-hidden bg-brand-surface">
            <img
              src={craftImage}
              alt="NINE7EVEN garment textile and structural silhouette detail"
              width={1100}
              height={1375}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </div>

          <div className="space-y-5">
            <p className="font-display text-[11px] font-bold tracking-[0.18em] uppercase text-brand-muted">
              03 / Creative Direction &amp; Fabric
            </p>
            <h2 className="font-display text-3xl leading-[1.05] font-black uppercase text-brand-black lg:text-[40px]">
              {story.craftHeading?.trim() || storefrontSettings.editorialTitle}
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-brand-muted lg:text-base">
              {story.craftBody?.trim() || storefrontSettings.editorialBody}
            </p>
          </div>
        </div>
      </section>

      {/* Interactive Timeline Chapters */}
      <section className="cv-auto bg-brand-black px-6 py-20 text-brand-white lg:px-16 lg:py-24">
        <div className="mx-auto max-w-360 space-y-10">
          <div className="border-b border-white/15 pb-4">
            <p className="font-display text-[11px] font-bold tracking-[0.2em] uppercase text-brand-grey">
              Archive Timeline
            </p>
            <h2 className="font-display mt-1 text-2xl font-black uppercase tracking-tight lg:text-3xl">
              Evolution of the Studio
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[320px_1fr] lg:gap-16">
            <div
              className="flex flex-col border-t border-white/15"
              role="tablist"
              aria-label="Brand story chapters"
            >
              {milestones.map((m) => {
                const active = m.id === activeMilestone?.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveChapterId(m.id)}
                    className={cn(
                      'font-display flex cursor-pointer items-center justify-between border-b border-white/15 py-4 text-left text-xs font-bold tracking-[0.12em] uppercase transition-colors',
                      active ? 'text-brand-white' : 'text-brand-grey hover:text-brand-offwhite'
                    )}
                  >
                    <span>{m.chapter}</span>
                    {active && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>

            {activeMilestone && (
              <motion.div
                key={activeMilestone.id}
                initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, ease: [0.19, 1, 0.22, 1] }}
                className="flex flex-col justify-center space-y-4 border border-white/15 bg-white/5 p-8 lg:p-12"
              >
                <p className="font-display text-[11px] font-bold tracking-[0.18em] uppercase text-brand-grey">
                  {activeMilestone.chapter}
                </p>
                <h3 className="font-display text-2xl font-black uppercase lg:text-3xl">
                  {activeMilestone.title}
                </h3>
                <p className="max-w-2xl text-sm leading-relaxed text-brand-offwhite/85 lg:text-base">
                  {activeMilestone.summary}
                </p>
              </motion.div>
            )}
          </div>
        </div>
      </section>

      {/* Brand Values */}
      <section className="cv-auto mx-auto w-full max-w-360 px-6 py-16 lg:px-16 lg:py-24">
        <div className="mb-10 border-b border-brand-border pb-4">
          <p className="font-display text-[11px] font-bold tracking-[0.18em] uppercase text-brand-muted">
            Core Ethos
          </p>
          <h2 className="font-display mt-1 text-2xl font-black uppercase text-brand-black lg:text-3xl">
            Principles We Build By
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {values.map((val, idx) => (
            <div
              key={val.title}
              className="space-y-3 border border-brand-border bg-brand-white p-6"
            >
              <span className="font-display tabular-nums text-[11px] font-bold tracking-[0.16em] text-brand-muted">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <h3 className="font-display text-sm font-black uppercase text-brand-black">
                {val.title}
              </h3>
              <p className="text-xs leading-relaxed text-brand-muted">{val.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Closing Statement & Collection CTA */}
      <section className="border-t border-brand-border bg-brand-offwhite px-6 py-20 text-center lg:px-16 lg:py-24">
        <div className="mx-auto max-w-2xl space-y-6">
          <h2 className="font-display text-3xl font-black uppercase tracking-tight text-brand-black lg:text-4xl">
            {story.closingTitle?.trim() || 'Experience the Current Release'}
          </h2>
          <p className="text-sm leading-relaxed text-brand-muted lg:text-base">
            {story.closingBody?.trim() ||
              'Explore heavyweight silhouettes, archival drops, and independent designer capsules crafted for permanence.'}
          </p>
          <div className="flex flex-wrap justify-center gap-4 pt-2">
            <Link
              to="/shop"
              className="font-display inline-flex h-12 items-center gap-2 bg-brand-black px-8 text-xs font-bold tracking-widest uppercase text-brand-white transition-colors hover:bg-brand-charcoal"
            >
              <span>Explore Collections</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/collective"
              className="font-display inline-flex h-12 items-center border border-brand-black px-8 text-xs font-bold tracking-widest uppercase text-brand-black transition-colors hover:bg-brand-white"
            >
              View Design Showcases
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
