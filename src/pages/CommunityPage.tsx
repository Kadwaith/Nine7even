import { ArrowRight, Calendar, Mail, MessageSquare, Sparkles, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Breadcrumb } from '@/components/common/Breadcrumb';
import { Button } from '@/components/common/Button';
import { SeoHead } from '@/components/common/SeoHead';
import { useCatalog } from '@/hooks/useCatalog';
import { fetchCollectiveSnapshot } from '@/services/communityService';
import { subscribeNewsletter } from '@/services/engagementService';
import type { CommunityPost } from '@/types';

export function CommunityPage() {
  const { storefrontSettings } = useCatalog();
  const cms = storefrontSettings.communityContent ?? {};
  const [recentStories, setRecentStories] = useState<CommunityPost[]>([]);
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [signupNotice, setSignupNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchCollectiveSnapshot().then((snap) => {
      if (!active) return;
      setRecentStories(
        snap.posts.filter((p) => p.category === 'story' || p.category === 'lookbook').slice(0, 4)
      );
    });
    return () => {
      active = false;
    };
  }, []);

  const heroImage =
    cms.heroImage?.trim() || storefrontSettings.editorialImage || '/images/featured-essentials.png';

  const gallery =
    cms.galleryImages && cms.galleryImages.length > 0
      ? cms.galleryImages
      : storefrontSettings.lookbookImages.map((t) => ({
          id: t.id,
          imageUrl: t.imageUrl,
          caption: t.caption || t.alt,
        }));

  const initiatives =
    cms.initiatives && cms.initiatives.length > 0
      ? cms.initiatives
      : [
          {
            id: 'init-1',
            title: 'Studio Pop-Ups & Listening Sessions',
            timing: 'Upcoming · CMS Placeholder',
            description:
              'Intimate physical gatherings celebrating independent music, visual culture, and capsule previews. Configure dates and cities in Admin → Storefront & Pages → Community.',
            isPlaceholder: true,
          },
          {
            id: 'init-2',
            title: 'Member Styling & Lookbook Dispatches',
            timing: 'Ongoing Program',
            description:
              'Registered members share personal styling frames, studio photography, and reflections through the NINE7EVEN® Collective feed.',
            isPlaceholder: false,
          },
          {
            id: 'init-3',
            title: 'Future Creative Fellowships & Workshops',
            timing: 'Planned Initiative · CMS Placeholder',
            description:
              'Open workshops on garment pattern making, screen printing, and material craft. Edit announcements directly from Admin CMS.',
            isPlaceholder: true,
          },
        ];

  const stories =
    recentStories.length > 0
      ? recentStories.map((p) => ({
          id: p.id,
          title: p.title,
          tag: p.category,
          excerpt: p.caption,
          imageUrl: p.imageUrl,
          isPlaceholder: false,
        }))
      : cms.stories && cms.stories.length > 0
        ? cms.stories
        : [
            {
              id: 'st-placeholder-1',
              title: 'Quiet Uniforms in Motion',
              tag: 'Community Note',
              excerpt:
                'How everyday wearers style heavyweight monochrome essentials across cities. [CMS Editable Placeholder: Publish live community stories via /collective or edit in Admin CMS.]',
              imageUrl: storefrontSettings.lookbookImages[0]?.imageUrl || '/images/ig-1.png',
              isPlaceholder: true,
            },
            {
              id: 'st-placeholder-2',
              title: 'Inside the Studio Archive',
              tag: 'Culture',
              excerpt:
                'Field notes on textiles, architectural spaces, and collaborative print runs. [CMS Editable Placeholder: Replace with verified editorial dispatches.]',
              imageUrl: storefrontSettings.lookbookImages[1]?.imageUrl || '/images/ig-2.png',
              isPlaceholder: true,
            },
          ];

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSignupNotice(null);
    try {
      const res = await subscribeNewsletter(email);
      setSignupNotice(res.message);
      if (res.status !== 'already-subscribed') setEmail('');
    } catch (err) {
      setSignupNotice(err instanceof Error ? err.message : 'Unable to register right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col">
      <SeoHead
        title="Community — NINE7EVEN®"
        description="Explore NINE7EVEN® community culture, member stories, editorial galleries, initiatives, and upcoming studio programmes."
        canonicalPath="/community"
        ogImage={heroImage}
      />

      {/* Editorial Opening */}
      <section className="relative overflow-hidden bg-brand-black text-brand-white">
        <img
          src={heroImage}
          alt="NINE7EVEN cultural community space"
          width={1920}
          height={900}
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-linear-to-t from-black via-black/65 to-black/35"
        />
        <div className="relative z-10 mx-auto max-w-360 space-y-6 px-6 py-16 sm:px-10 lg:px-16 lg:py-24">
          <Breadcrumb inverted items={[{ label: 'Home', to: '/' }, { label: 'Community' }]} />
          <div className="max-w-3xl space-y-4">
            <p className="font-display inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.2em] uppercase text-brand-offwhite/85">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{cms.heroEyebrow?.trim() || 'NINE7EVEN® Culture & Space'}</span>
            </p>
            <h1 className="font-display text-4xl leading-[0.95] font-black tracking-tight uppercase sm:text-6xl">
              {cms.heroTitle?.trim() || 'Built With Those Who Wear It Quietly.'}
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-brand-offwhite/85 sm:text-base">
              {cms.heroSubtitle?.trim() ||
                'A dedicated space for NINE7EVEN® cultural stories, styling dispatches, local studio gatherings, and member conversations — distinct from our Design Showcases and Creator Royalty programme.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to="/collective"
              className="font-display inline-flex h-11 items-center gap-2 bg-brand-white px-6 text-xs font-bold tracking-[0.08em] uppercase text-brand-black transition-colors hover:bg-brand-offwhite"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Visit Design Showcases</span>
            </Link>
            <Link
              to="/account"
              className="font-display inline-flex h-11 items-center border border-white/35 px-6 text-xs font-bold tracking-[0.08em] uppercase text-brand-white transition-colors hover:bg-white/10"
            >
              Member Account
            </Link>
          </div>
        </div>
      </section>

      {/* Community Identity Essay */}
      <section className="border-b border-brand-border bg-brand-offwhite px-6 py-16 lg:px-16 lg:py-20">
        <div className="mx-auto grid max-w-360 grid-cols-1 gap-8 lg:grid-cols-[0.42fr_1fr] lg:gap-16">
          <h2 className="font-display text-xl font-black uppercase tracking-tight text-brand-black lg:text-2xl">
            {cms.cultureHeading?.trim() || 'Culture Beyond Drops'}
          </h2>
          <p className="font-editorial max-w-3xl text-xl leading-relaxed italic text-brand-charcoal lg:text-2xl">
            {cms.cultureBody?.trim() ||
              'Streetwear begins off the screen — in studios, bookshops, late-night walks, and shared appreciation for considered form. Edit this statement anytime in Admin → Storefront & Pages → Community.'}
          </p>
        </div>
      </section>

      {/* Community Stories & Contributions */}
      <section className="mx-auto w-full max-w-360 px-6 py-16 lg:px-16 lg:py-20">
        <div className="mb-8 flex flex-wrap items-baseline justify-between gap-4 border-b border-brand-border pb-4">
          <div>
            <p className="font-display text-[11px] font-bold tracking-[0.16em] uppercase text-brand-muted">
              Stories &amp; Notes
            </p>
            <h2 className="font-display mt-1 text-2xl font-black uppercase text-brand-black">
              Community Dispatches
            </h2>
          </div>
          <Link
            to="/collective"
            className="font-display inline-flex items-center gap-1.5 text-xs font-bold uppercase underline underline-offset-4 text-brand-black"
          >
            <span>Contribute via Collective Feed</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
          {stories.map((story) => (
            <article
              key={story.id}
              className="flex flex-col border border-brand-border bg-brand-white"
            >
              {story.imageUrl && (
                <div className="aspect-4/5 overflow-hidden bg-brand-surface">
                  <img
                    src={story.imageUrl}
                    alt={story.title}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </div>
              )}
              <div className="flex flex-1 flex-col justify-between gap-3 p-5">
                <div className="space-y-2">
                  <span className="font-display text-[10px] font-bold tracking-[0.14em] uppercase text-brand-muted">
                    {story.tag}
                  </span>
                  <h3 className="font-display text-sm font-black uppercase text-brand-black">
                    {story.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-brand-muted">{story.excerpt}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Editorial Visual Gallery */}
      {gallery.length > 0 && (
        <section className="cv-auto border-t border-brand-border px-6 py-16 lg:px-16 lg:py-20">
          <div className="mx-auto max-w-360 space-y-8">
            <h2 className="font-display text-2xl font-black uppercase text-brand-black">
              Visual Archive Gallery
            </h2>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
              {gallery.slice(0, 8).map((frame) => (
                <figure key={frame.id} className="space-y-2">
                  <div className="aspect-3/4 overflow-hidden bg-brand-surface">
                    <img
                      src={frame.imageUrl}
                      alt={frame.caption}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  {frame.caption && (
                    <figcaption className="text-[11px] tracking-wide text-brand-muted">
                      {frame.caption}
                    </figcaption>
                  )}
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Initiatives & Future Programmes */}
      <section className="cv-auto border-t border-brand-border bg-brand-surface px-6 py-16 lg:px-16 lg:py-20">
        <div className="mx-auto max-w-360 space-y-8">
          <div className="space-y-1">
            <p className="font-display text-[11px] font-bold tracking-[0.16em] uppercase text-brand-muted">
              Initiatives &amp; Programmes
            </p>
            <h2 className="font-display text-2xl font-black uppercase text-brand-black">
              Upcoming Studio Pillars
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {initiatives.map((item) => (
              <div
                key={item.id}
                className="space-y-3 border border-brand-border bg-brand-white p-6"
              >
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase text-brand-muted">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{item.timing}</span>
                </div>
                <h3 className="font-display text-base font-black uppercase text-brand-black">
                  {item.title}
                </h3>
                <p className="text-xs leading-relaxed text-brand-muted">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Participation & Community Dispatch Signup */}
      <section className="border-t border-brand-border bg-brand-black px-6 py-16 text-brand-white lg:px-16 lg:py-24">
        <div className="mx-auto grid max-w-360 grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-20">
          <div className="space-y-4">
            <p className="font-display text-[11px] font-bold tracking-[0.18em] uppercase text-brand-grey">
              Join the Conversation
            </p>
            <h2 className="font-display text-3xl font-black uppercase tracking-tight">
              {cms.joinHeading?.trim() || 'Stay Connected to Community Gatherings'}
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-brand-offwhite/80">
              {cms.joinBody?.trim() ||
                'Receive invitations for studio sessions, cultural dispatches, and open community drops.'}
            </p>
            <div className="flex flex-wrap gap-4 pt-2 text-xs font-bold uppercase">
              <a
                href={cms.instagramUrl?.trim() || 'https://instagram.com'}
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-4 hover:text-brand-grey"
              >
                Instagram
              </a>
              {cms.discordOrChannelUrl?.trim() && (
                <a
                  href={cms.discordOrChannelUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 underline underline-offset-4 hover:text-brand-grey"
                >
                  <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Community Channel</span>
                </a>
              )}
              <Link
                to="/collective/creator"
                className="underline underline-offset-4 hover:text-brand-grey"
              >
                Apply as Designer
              </Link>
            </div>
          </div>

          <form onSubmit={handleJoin} className="space-y-3 border border-white/15 bg-white/5 p-6">
            <label
              htmlFor="community-newsletter-email"
              className="font-display flex items-center gap-2 text-xs font-bold tracking-widest uppercase"
            >
              <Mail className="h-4 w-4" aria-hidden="true" />
              <span>Community Dispatch List</span>
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="community-newsletter-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email address…"
                className="min-w-0 flex-1 border border-white/25 bg-brand-black px-4 py-3 text-sm text-brand-white placeholder:text-brand-grey"
              />
              <Button
                type="submit"
                variant="secondary"
                size="md"
                disabled={submitting}
                className="border-brand-white bg-brand-white text-brand-black hover:bg-brand-offwhite"
              >
                {submitting ? 'Joining…' : 'Join'}
              </Button>
            </div>
            {signupNotice && (
              <p role="status" className="text-xs text-brand-offwhite">
                {signupNotice}
              </p>
            )}
          </form>
        </div>
      </section>
    </div>
  );
}
