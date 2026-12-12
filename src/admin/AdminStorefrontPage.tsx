import {
  AlertTriangle,
  ExternalLink,
  Eye,
  EyeOff,
  LayoutTemplate,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BrandStoryCmsPanel,
  CommunityCmsPanel,
  FaqCmsPanel,
} from '@/admin/storefront/StorefrontPageContentPanels';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { ImageUploadField } from '@/components/common/ImageUploadField';
import { useCatalog } from '@/hooks/useCatalog';
import {
  DEFAULT_STOREFRONT_SETTINGS,
  type SaveCampaignInput,
  deleteCampaignBanner,
  fetchAdminStorefrontContent,
  saveCampaignBanner,
  saveStorefrontSettings,
  uploadStorefrontAsset,
} from '@/services/storefrontContentService';
import type { CampaignBanner, HeroSlide, LookbookTile, StorefrontSettings } from '@/types';
import { cn } from '@/utils/cn';

type StorefrontCmsTab = 'homepage' | 'campaigns' | 'shipping' | 'brand-story' | 'community' | 'faq';

const STOREFRONT_TABS: Array<{ id: StorefrontCmsTab; label: string }> = [
  { id: 'homepage', label: 'Homepage & Hero' },
  { id: 'campaigns', label: 'Campaigns & Promo' },
  { id: 'shipping', label: 'Shipping & SEO' },
  { id: 'brand-story', label: 'Brand Story' },
  { id: 'community', label: 'Community Page' },
  { id: 'faq', label: 'FAQ' },
];

const EMPTY_CAMPAIGN: SaveCampaignInput = {
  title: '',
  subtitle: '',
  badgeText: '',
  imageUrl: '',
  ctaLabel: 'EXPLORE',
  ctaLink: '/shop',
  isActive: true,
  sortOrder: 0,
  startsAt: null,
  endsAt: null,
};

function toDateTimeLocal(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getCampaignScheduleState(c: CampaignBanner): {
  label: string;
  tone: 'dark' | 'outline' | 'muted';
  isLiveOnStorefront: boolean;
} {
  if (!c.isActive) {
    return { label: 'Unpublished', tone: 'muted', isLiveOnStorefront: false };
  }
  const now = Date.now();
  const startMs = c.startsAt ? new Date(c.startsAt).getTime() : NaN;
  const endMs = c.endsAt ? new Date(c.endsAt).getTime() : NaN;
  if (!Number.isNaN(startMs) && startMs > now) {
    return { label: 'Scheduled', tone: 'outline', isLiveOnStorefront: false };
  }
  if (!Number.isNaN(endMs) && endMs < now) {
    return { label: 'Expired', tone: 'muted', isLiveOnStorefront: false };
  }
  return { label: 'Published · Live', tone: 'dark', isLiveOnStorefront: true };
}

export function AdminStorefrontPage() {
  const { refreshCatalog } = useCatalog();
  const [activeTab, setActiveTab] = useState<StorefrontCmsTab>('homepage');
  const [settings, setSettings] = useState<StorefrontSettings>(DEFAULT_STOREFRONT_SETTINGS);
  const [campaigns, setCampaigns] = useState<CampaignBanner[]>([]);
  const [migrationPending, setMigrationPending] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [campaignFormOpen, setCampaignFormOpen] = useState(false);
  const [campaignForm, setCampaignForm] = useState<SaveCampaignInput>(EMPTY_CAMPAIGN);
  const [isSavingCampaign, setIsSavingCampaign] = useState(false);
  const [togglingCampaignId, setTogglingCampaignId] = useState<string | null>(null);

  const reloadContent = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const snapshot = await fetchAdminStorefrontContent();
      setSettings(snapshot.settings);
      setCampaigns(snapshot.campaigns);
      setMigrationPending(snapshot.migrationPending);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load storefront settings.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetchAdminStorefrontContent()
      .then((snapshot) => {
        if (!active) return;
        setSettings(snapshot.settings);
        setCampaigns(snapshot.campaigns);
        setMigrationPending(snapshot.migrationPending);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load storefront settings.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const updateLookbookTile = <K extends keyof LookbookTile>(
    index: number,
    key: K,
    value: LookbookTile[K]
  ) => {
    setSettings((prev) => ({
      ...prev,
      lookbookImages: prev.lookbookImages.map((tile, i) =>
        i === index ? { ...tile, [key]: value } : tile
      ),
    }));
  };

  const addLookbookTile = () => {
    setSettings((prev) => ({
      ...prev,
      lookbookImages: [
        ...prev.lookbookImages,
        {
          id: `lookbook-${Date.now()}`,
          imageUrl: '/images/ig-1.png',
          alt: 'NINE7EVEN studio lookbook frame',
          caption: '',
          productSlug: '',
        },
      ],
    }));
  };

  const removeLookbookTile = (index: number) => {
    setSettings((prev) => ({
      ...prev,
      lookbookImages: prev.lookbookImages.filter((_, i) => i !== index),
    }));
  };

  const addHeroSlide = () => {
    setSettings((prev) => ({
      ...prev,
      heroSlides: [
        ...(prev.heroSlides ?? []),
        {
          id: `slide-${Date.now()}`,
          eyebrow: 'CAPSULE FEATURE',
          title: 'ARCHITECTURAL ESSENTIALS',
          subtitle: 'Limited seasonal edition from NINE7EVEN Studio & Collective.',
          ctaLabel: 'EXPLORE DROP',
          ctaLink: '/shop',
          desktopImage: prev.heroDesktopImage || '/images/hero-desktop.png',
          mobileImage: prev.heroMobileImage || '/images/hero-mobile.png',
        },
      ],
    }));
  };

  const updateHeroSlide = <K extends keyof HeroSlide>(
    index: number,
    key: K,
    value: HeroSlide[K]
  ) => {
    setSettings((prev) => ({
      ...prev,
      heroSlides: (prev.heroSlides ?? []).map((slide, idx) =>
        idx === index ? { ...slide, [key]: value } : slide
      ),
    }));
  };

  const removeHeroSlide = (index: number) => {
    setSettings((prev) => ({
      ...prev,
      heroSlides: (prev.heroSlides ?? []).filter((_, idx) => idx !== index),
    }));
  };

  const handleGenericAssetUpload = async (
    fieldKey: string,
    folder: string,
    file: File,
    applyUrl: (url: string) => void
  ) => {
    setUploadingField(fieldKey);
    setError(null);
    try {
      const url = await uploadStorefrontAsset(file, folder);
      applyUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Asset upload failed.');
    } finally {
      setUploadingField(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    setSavedNotice(null);
    try {
      const res = await saveStorefrontSettings(settings);
      await Promise.all([reloadContent(), refreshCatalog()]);
      setSavedNotice(
        res.v3ColumnsPending
          ? 'Homepage, shipping & promo settings saved! To persist Brand Story, Community & FAQ edits, run supabase/migrations_master_v3.sql in Supabase SQL Editor.'
          : 'Storefront settings saved and published live.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save storefront settings.');
    } finally {
      setIsSaving(false);
    }
  };

  const openCreateCampaign = () => {
    setCampaignForm({ ...EMPTY_CAMPAIGN, sortOrder: campaigns.length });
    setCampaignFormOpen(true);
    setError(null);
  };

  const openEditCampaign = (campaign: CampaignBanner) => {
    setCampaignForm({
      id: campaign.id,
      title: campaign.title,
      subtitle: campaign.subtitle,
      badgeText: campaign.badgeText,
      imageUrl: campaign.imageUrl,
      ctaLabel: campaign.ctaLabel,
      ctaLink: campaign.ctaLink,
      isActive: campaign.isActive,
      sortOrder: campaign.sortOrder,
      startsAt: campaign.startsAt ?? null,
      endsAt: campaign.endsAt ?? null,
    });
    setCampaignFormOpen(true);
    setError(null);
  };

  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campaignForm.title.trim()) {
      setError('Campaign title is required.');
      return;
    }
    setIsSavingCampaign(true);
    setError(null);
    setSavedNotice(null);
    try {
      await saveCampaignBanner(campaignForm);
      setCampaignFormOpen(false);
      await Promise.all([reloadContent(), refreshCatalog()]);
      setSavedNotice(
        campaignForm.id
          ? `Campaign "${campaignForm.title.trim()}" updated and synced with the storefront.`
          : `Campaign "${campaignForm.title.trim()}" created and ${campaignForm.isActive ? 'published live' : 'saved as draft'}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save campaign banner.');
    } finally {
      setIsSavingCampaign(false);
    }
  };

  const handleToggleCampaignPublish = async (campaign: CampaignBanner) => {
    setTogglingCampaignId(campaign.id);
    setError(null);
    setSavedNotice(null);
    try {
      await saveCampaignBanner({
        id: campaign.id,
        title: campaign.title,
        subtitle: campaign.subtitle,
        badgeText: campaign.badgeText,
        imageUrl: campaign.imageUrl,
        ctaLabel: campaign.ctaLabel,
        ctaLink: campaign.ctaLink,
        isActive: !campaign.isActive,
        sortOrder: campaign.sortOrder,
        startsAt: campaign.startsAt ?? null,
        endsAt: campaign.endsAt ?? null,
      });
      await Promise.all([reloadContent(), refreshCatalog()]);
      setSavedNotice(
        !campaign.isActive
          ? `Campaign "${campaign.title}" published to storefront.`
          : `Campaign "${campaign.title}" unpublished from storefront.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update campaign status.');
    } finally {
      setTogglingCampaignId(null);
    }
  };

  const handleDeleteCampaign = async (campaign: CampaignBanner) => {
    if (!window.confirm(`Delete campaign "${campaign.title}"?`)) return;
    setError(null);
    setSavedNotice(null);
    try {
      await deleteCampaignBanner(campaign.id);
      await Promise.all([reloadContent(), refreshCatalog()]);
      setSavedNotice(`Campaign "${campaign.title}" removed.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete campaign banner.');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-brand-border pb-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-brand-muted">
            Storefront &amp; Pages CMS
          </p>
          <h1 className="font-display text-2xl font-black uppercase tracking-tight">
            Homepage, Campaigns &amp; Pages
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/"
            target="_blank"
            rel="noreferrer"
            className="font-display inline-flex min-h-10 items-center gap-1.5 border border-brand-border bg-brand-white px-4 py-2 text-[11px] font-bold uppercase tracking-[0.08em] text-brand-black hover:border-brand-black"
          >
            <span>Open Storefront</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <Button variant="outline" size="sm" onClick={() => void reloadContent()}>
            Refresh Content
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-brand-border pb-3">
        {STOREFRONT_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              'font-display cursor-pointer rounded-xs border px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.12em] transition-colors',
              activeTab === tab.id
                ? 'border-brand-black bg-brand-black text-brand-white'
                : 'border-brand-border bg-brand-white text-brand-charcoal hover:border-brand-black'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {migrationPending && (
        <div
          role="status"
          className="flex items-start gap-3 border border-amber-400 bg-amber-50 p-4 text-xs text-amber-950"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-bold uppercase">Database Migration Pending</p>
            <p>
              The <code>storefront_settings</code> or <code>campaigns</code> table is not yet
              present in Supabase. Run <code>supabase/migrations_phase_b.sql</code> in your Supabase
              SQL Editor before saving homepage updates.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="border border-brand-black bg-brand-white p-4 text-xs">
          {error}
        </div>
      )}

      {savedNotice && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 border border-brand-black bg-brand-offwhite p-4 text-xs font-medium"
        >
          <span>{savedNotice}</span>
          <Link
            to="/"
            target="_blank"
            rel="noreferrer"
            className="font-display font-bold uppercase underline underline-offset-4"
          >
            Verify on Storefront →
          </Link>
        </div>
      )}

      {isLoading ? (
        <p className="text-sm text-brand-muted">Loading storefront configuration...</p>
      ) : (
        <div className="space-y-8">
          {/* CAMPAIGN BANNERS MANAGER (First on Campaigns & Promo tab so it's never hidden) */}
          {activeTab === 'campaigns' && (
            <section className="space-y-5 border border-brand-border bg-brand-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-border pb-3">
                <div>
                  <h2 className="font-display text-sm font-extrabold uppercase">
                    Editorial Campaign Banners ({campaigns.length})
                  </h2>
                  <p className="text-xs text-brand-muted">
                    Published and in-schedule campaigns render automatically in Band 3 right below
                    the hero &amp; promo strip.
                  </p>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={openCreateCampaign}
                  disabled={migrationPending}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>New Campaign</span>
                </Button>
              </div>

              {campaignFormOpen && (
                <form
                  onSubmit={handleSaveCampaign}
                  className="space-y-4 border border-brand-black bg-brand-offwhite p-5"
                >
                  <div className="flex items-center justify-between border-b border-brand-border pb-2">
                    <h3 className="font-display text-xs font-extrabold uppercase">
                      {campaignForm.id ? 'Edit Campaign' : 'Create Campaign'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setCampaignFormOpen(false)}
                      aria-label="Close campaign form"
                      className="cursor-pointer p-1 text-brand-muted hover:text-brand-black"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="cms-camp-title"
                        className="font-display mb-1 block text-xs font-bold uppercase"
                      >
                        Title *
                      </label>
                      <input
                        id="cms-camp-title"
                        name="campaignTitle"
                        type="text"
                        value={campaignForm.title}
                        onChange={(e) =>
                          setCampaignForm((prev) => ({ ...prev, title: e.target.value }))
                        }
                        placeholder="DROP 09 STUDIO CAPSULE"
                        className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cms-camp-badge"
                        className="font-display mb-1 block text-xs font-bold uppercase"
                      >
                        Badge Text
                      </label>
                      <input
                        id="cms-camp-badge"
                        name="campaignBadgeText"
                        type="text"
                        value={campaignForm.badgeText}
                        onChange={(e) =>
                          setCampaignForm((prev) => ({ ...prev, badgeText: e.target.value }))
                        }
                        placeholder="LIMITED EDITION"
                        className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="cms-camp-subtitle"
                        className="font-display mb-1 block text-xs font-bold uppercase"
                      >
                        Subtitle
                      </label>
                      <input
                        id="cms-camp-subtitle"
                        name="campaignSubtitle"
                        type="text"
                        value={campaignForm.subtitle}
                        onChange={(e) =>
                          setCampaignForm((prev) => ({ ...prev, subtitle: e.target.value }))
                        }
                        placeholder="Architectural silhouettes engineered in heavy brushed fleece."
                        className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cms-camp-cta-label"
                        className="font-display mb-1 block text-xs font-bold uppercase"
                      >
                        CTA Label
                      </label>
                      <input
                        id="cms-camp-cta-label"
                        name="campaignCtaLabel"
                        type="text"
                        value={campaignForm.ctaLabel}
                        onChange={(e) =>
                          setCampaignForm((prev) => ({ ...prev, ctaLabel: e.target.value }))
                        }
                        className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cms-camp-cta-link"
                        className="font-display mb-1 block text-xs font-bold uppercase"
                      >
                        CTA Link
                      </label>
                      <input
                        id="cms-camp-cta-link"
                        name="campaignCtaLink"
                        type="text"
                        value={campaignForm.ctaLink}
                        onChange={(e) =>
                          setCampaignForm((prev) => ({ ...prev, ctaLink: e.target.value }))
                        }
                        className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <ImageUploadField
                        label="Campaign Banner Image"
                        value={campaignForm.imageUrl}
                        onChange={(url) => setCampaignForm((prev) => ({ ...prev, imageUrl: url }))}
                        onUpload={(file) => uploadStorefrontAsset(file, 'campaigns')}
                        aspectClass="aspect-video"
                      />
                    </div>

                    <label
                      htmlFor="cms-camp-active"
                      className="flex cursor-pointer items-center gap-2 text-xs font-semibold uppercase"
                    >
                      <input
                        id="cms-camp-active"
                        name="campaignIsActive"
                        type="checkbox"
                        checked={campaignForm.isActive}
                        onChange={(e) =>
                          setCampaignForm((prev) => ({ ...prev, isActive: e.target.checked }))
                        }
                        className="accent-brand-black"
                      />
                      <span>Publish Immediately (Active on Storefront)</span>
                    </label>

                    <div>
                      <label
                        htmlFor="cms-camp-order"
                        className="font-display mb-1 block text-xs font-bold uppercase"
                      >
                        Sort Order
                      </label>
                      <input
                        id="cms-camp-order"
                        name="campaignSortOrder"
                        type="number"
                        value={campaignForm.sortOrder}
                        onChange={(e) =>
                          setCampaignForm((prev) => ({
                            ...prev,
                            sortOrder: Number(e.target.value) || 0,
                          }))
                        }
                        className="w-28 rounded-xs border border-brand-border bg-brand-white px-3 py-1.5 text-sm focus:border-brand-black focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cms-camp-start"
                        className="font-display mb-1 block text-xs font-bold uppercase"
                      >
                        Schedule Start (Optional)
                      </label>
                      <input
                        id="cms-camp-start"
                        name="campaignStartsAt"
                        type="datetime-local"
                        value={toDateTimeLocal(campaignForm.startsAt ?? null)}
                        onChange={(e) =>
                          setCampaignForm((prev) => ({
                            ...prev,
                            startsAt: e.target.value
                              ? new Date(e.target.value).toISOString()
                              : null,
                          }))
                        }
                        className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-1.5 text-xs focus:border-brand-black focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cms-camp-end"
                        className="font-display mb-1 block text-xs font-bold uppercase"
                      >
                        Schedule End (Optional)
                      </label>
                      <input
                        id="cms-camp-end"
                        name="campaignEndsAt"
                        type="datetime-local"
                        value={toDateTimeLocal(campaignForm.endsAt ?? null)}
                        onChange={(e) =>
                          setCampaignForm((prev) => ({
                            ...prev,
                            endsAt: e.target.value ? new Date(e.target.value).toISOString() : null,
                          }))
                        }
                        className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-1.5 text-xs focus:border-brand-black focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button variant="outline" size="sm" onClick={() => setCampaignFormOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" variant="primary" size="sm" disabled={isSavingCampaign}>
                      {isSavingCampaign
                        ? 'Saving...'
                        : campaignForm.id
                          ? 'Update Campaign'
                          : 'Save & Publish Campaign'}
                    </Button>
                  </div>
                </form>
              )}

              {campaigns.length === 0 ? (
                <p className="border border-brand-border bg-brand-offwhite p-4 text-xs text-brand-muted">
                  No editorial campaign banners in Supabase yet. Click &ldquo;New Campaign&rdquo;
                  above to add one, or enable the Seasonal Promo Offer strip below.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {campaigns.map((campaign) => {
                    const state = getCampaignScheduleState(campaign);
                    return (
                      <div
                        key={campaign.id}
                        className="flex flex-col justify-between gap-3 border border-brand-border p-4"
                      >
                        <div className="flex gap-3">
                          {campaign.imageUrl && (
                            <img
                              src={campaign.imageUrl}
                              alt={campaign.title}
                              className="h-20 w-20 shrink-0 rounded-xs bg-brand-surface object-cover"
                            />
                          )}
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-display text-sm font-extrabold uppercase">
                                {campaign.title}
                              </h3>
                              <Badge tone={state.tone}>{state.label}</Badge>
                            </div>
                            {campaign.subtitle && (
                              <p className="line-clamp-2 text-xs text-brand-muted">
                                {campaign.subtitle}
                              </p>
                            )}
                            <p className="text-[11px] text-brand-grey">
                              {campaign.ctaLabel} → {campaign.ctaLink}
                            </p>
                            {(campaign.startsAt || campaign.endsAt) && (
                              <p className="text-[10px] text-brand-muted">
                                Window: {campaign.startsAt?.slice(0, 10) || 'Now'} →{' '}
                                {campaign.endsAt?.slice(0, 10) || 'Open-ended'}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap justify-end gap-2 border-t border-brand-border pt-2">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={togglingCampaignId === campaign.id}
                            onClick={() => void handleToggleCampaignPublish(campaign)}
                          >
                            {campaign.isActive ? (
                              <>
                                <EyeOff className="h-3 w-3" aria-hidden="true" />
                                <span>Unpublish</span>
                              </>
                            ) : (
                              <>
                                <Eye className="h-3 w-3" aria-hidden="true" />
                                <span>Publish Live</span>
                              </>
                            )}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEditCampaign(campaign)}
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            <span>Edit</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void handleDeleteCampaign(campaign)}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Delete</span>
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          <form onSubmit={handleSaveSettings} className="space-y-6">
            {activeTab === 'homepage' && (
              <>
                <section className="space-y-4 border border-brand-border bg-brand-white p-6">
                  <div className="flex items-center gap-2 border-b border-brand-border pb-3">
                    <LayoutTemplate className="h-4 w-4" aria-hidden="true" />
                    <h2 className="font-display text-sm font-extrabold uppercase">
                      Announcement &amp; Primary Hero Banner
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="cms-announcement-text"
                        className="font-display mb-1 block text-xs font-bold uppercase"
                      >
                        Top Announcement Bar Text
                      </label>
                      <input
                        id="cms-announcement-text"
                        name="announcementText"
                        type="text"
                        value={settings.announcementText}
                        onChange={(e) =>
                          setSettings((prev) => ({ ...prev, announcementText: e.target.value }))
                        }
                        className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cms-hero-eyebrow"
                        className="font-display mb-1 block text-xs font-bold uppercase"
                      >
                        Hero Eyebrow
                      </label>
                      <input
                        id="cms-hero-eyebrow"
                        name="heroEyebrow"
                        type="text"
                        value={settings.heroEyebrow}
                        onChange={(e) =>
                          setSettings((prev) => ({ ...prev, heroEyebrow: e.target.value }))
                        }
                        className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cms-hero-title"
                        className="font-display mb-1 block text-xs font-bold uppercase"
                      >
                        Hero Title
                      </label>
                      <input
                        id="cms-hero-title"
                        name="heroTitle"
                        type="text"
                        value={settings.heroTitle}
                        onChange={(e) =>
                          setSettings((prev) => ({ ...prev, heroTitle: e.target.value }))
                        }
                        className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="cms-hero-subtitle"
                        className="font-display mb-1 block text-xs font-bold uppercase"
                      >
                        Hero Subtitle
                      </label>
                      <textarea
                        id="cms-hero-subtitle"
                        name="heroSubtitle"
                        rows={2}
                        value={settings.heroSubtitle}
                        onChange={(e) =>
                          setSettings((prev) => ({ ...prev, heroSubtitle: e.target.value }))
                        }
                        className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cms-hero-cta-label"
                        className="font-display mb-1 block text-xs font-bold uppercase"
                      >
                        Hero CTA Label
                      </label>
                      <input
                        id="cms-hero-cta-label"
                        name="heroCtaLabel"
                        type="text"
                        value={settings.heroCtaLabel}
                        onChange={(e) =>
                          setSettings((prev) => ({ ...prev, heroCtaLabel: e.target.value }))
                        }
                        className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cms-hero-cta-link"
                        className="font-display mb-1 block text-xs font-bold uppercase"
                      >
                        Hero CTA Link
                      </label>
                      <input
                        id="cms-hero-cta-link"
                        name="heroCtaLink"
                        type="text"
                        value={settings.heroCtaLink}
                        onChange={(e) =>
                          setSettings((prev) => ({ ...prev, heroCtaLink: e.target.value }))
                        }
                        className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                      />
                    </div>

                    <ImageUploadField
                      label="Desktop Hero Image"
                      value={settings.heroDesktopImage}
                      onChange={(url) =>
                        setSettings((prev) => ({ ...prev, heroDesktopImage: url }))
                      }
                      onUpload={(file) => uploadStorefrontAsset(file, 'storefront')}
                      aspectClass="aspect-video"
                    />

                    <ImageUploadField
                      label="Mobile Hero Image"
                      value={settings.heroMobileImage}
                      onChange={(url) => setSettings((prev) => ({ ...prev, heroMobileImage: url }))}
                      onUpload={(file) => uploadStorefrontAsset(file, 'storefront')}
                    />
                  </div>
                </section>

                <section className="space-y-4 border border-brand-border bg-brand-white p-6">
                  <h2 className="font-display border-b border-brand-border pb-3 text-sm font-extrabold uppercase">
                    Brand Statement &amp; Featured Editorial
                  </h2>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="cms-statement-title"
                        className="font-display mb-1 block text-xs font-bold uppercase"
                      >
                        Statement Title
                      </label>
                      <input
                        id="cms-statement-title"
                        name="statementTitle"
                        type="text"
                        value={settings.statementTitle}
                        onChange={(e) =>
                          setSettings((prev) => ({ ...prev, statementTitle: e.target.value }))
                        }
                        className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cms-editorial-title"
                        className="font-display mb-1 block text-xs font-bold uppercase"
                      >
                        Editorial Title
                      </label>
                      <input
                        id="cms-editorial-title"
                        name="editorialTitle"
                        type="text"
                        value={settings.editorialTitle}
                        onChange={(e) =>
                          setSettings((prev) => ({ ...prev, editorialTitle: e.target.value }))
                        }
                        className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cms-statement-body"
                        className="font-display mb-1 block text-xs font-bold uppercase"
                      >
                        Statement Body
                      </label>
                      <textarea
                        id="cms-statement-body"
                        name="statementBody"
                        rows={3}
                        value={settings.statementBody}
                        onChange={(e) =>
                          setSettings((prev) => ({ ...prev, statementBody: e.target.value }))
                        }
                        className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cms-editorial-body"
                        className="font-display mb-1 block text-xs font-bold uppercase"
                      >
                        Editorial Body
                      </label>
                      <textarea
                        id="cms-editorial-body"
                        name="editorialBody"
                        rows={3}
                        value={settings.editorialBody}
                        onChange={(e) =>
                          setSettings((prev) => ({ ...prev, editorialBody: e.target.value }))
                        }
                        className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cms-editorial-cta-label"
                        className="font-display mb-1 block text-xs font-bold uppercase"
                      >
                        Editorial CTA Label
                      </label>
                      <input
                        id="cms-editorial-cta-label"
                        name="editorialCtaLabel"
                        type="text"
                        value={settings.editorialCtaLabel}
                        onChange={(e) =>
                          setSettings((prev) => ({ ...prev, editorialCtaLabel: e.target.value }))
                        }
                        className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cms-editorial-cta-link"
                        className="font-display mb-1 block text-xs font-bold uppercase"
                      >
                        Editorial CTA Link
                      </label>
                      <input
                        id="cms-editorial-cta-link"
                        name="editorialCtaLink"
                        type="text"
                        value={settings.editorialCtaLink}
                        onChange={(e) =>
                          setSettings((prev) => ({ ...prev, editorialCtaLink: e.target.value }))
                        }
                        className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <ImageUploadField
                        label="Editorial Photograph"
                        value={settings.editorialImage}
                        onChange={(url) =>
                          setSettings((prev) => ({ ...prev, editorialImage: url }))
                        }
                        onUpload={(file) => uploadStorefrontAsset(file, 'storefront')}
                        aspectClass="aspect-4/3"
                      />
                    </div>
                  </div>
                </section>

                <section className="space-y-4 border border-brand-border bg-brand-white p-6">
                  <div className="flex items-center justify-between border-b border-brand-border pb-3">
                    <h2 className="font-display text-sm font-extrabold uppercase">
                      Lookbook Frames ({settings.lookbookImages.length})
                    </h2>
                    <Button variant="outline" size="sm" onClick={addLookbookTile}>
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Add Tile</span>
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {settings.lookbookImages.map((tile, idx) => (
                      <div
                        key={tile.id}
                        className="space-y-3 rounded-xs border border-brand-border p-4"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-display text-xs font-bold uppercase">
                            Frame #{idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeLookbookTile(idx)}
                            aria-label={`Remove lookbook tile ${idx + 1}`}
                            className="cursor-pointer text-brand-muted hover:text-brand-black"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>

                        <ImageUploadField
                          label="Lookbook Image"
                          value={tile.imageUrl}
                          onChange={(url) => updateLookbookTile(idx, 'imageUrl', url)}
                          onUpload={(file) => uploadStorefrontAsset(file, 'lookbook')}
                        />

                        <div className="grid grid-cols-2 gap-2">
                          <input
                            id={`cms-lookbook-alt-${idx}`}
                            name={`lookbookAlt-${idx}`}
                            aria-label={`Frame ${idx + 1} alt description`}
                            type="text"
                            value={tile.alt}
                            onChange={(e) => updateLookbookTile(idx, 'alt', e.target.value)}
                            placeholder="Alt description"
                            className="rounded-xs border border-brand-border px-2.5 py-1.5 text-xs focus:border-brand-black focus:outline-none"
                          />
                          <input
                            id={`cms-lookbook-slug-${idx}`}
                            name={`lookbookSlug-${idx}`}
                            aria-label={`Frame ${idx + 1} product slug`}
                            type="text"
                            value={tile.productSlug ?? ''}
                            onChange={(e) => updateLookbookTile(idx, 'productSlug', e.target.value)}
                            placeholder="Product slug (optional)"
                            className="rounded-xs border border-brand-border px-2.5 py-1.5 text-xs focus:border-brand-black focus:outline-none"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="space-y-4 border border-brand-border bg-brand-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-border pb-3">
                    <div>
                      <h2 className="font-display text-sm font-extrabold uppercase">
                        Additional Hero Slides ({settings.heroSlides?.length ?? 0})
                      </h2>
                      <p className="text-xs text-brand-muted">
                        Add extra slides to turn the homepage hero into a multi-slide showcase.
                      </p>
                    </div>
                    <Button variant="outline" size="sm" onClick={addHeroSlide}>
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Add Hero Slide</span>
                    </Button>
                  </div>

                  {(settings.heroSlides ?? []).length === 0 ? (
                    <p className="text-xs text-brand-muted">
                      Single hero active. Click &ldquo;Add Hero Slide&rdquo; to add carousel frames.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {(settings.heroSlides ?? []).map((slide, idx) => (
                        <div
                          key={slide.id}
                          className="space-y-3 rounded-xs border border-brand-border p-4"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-display text-xs font-bold uppercase">
                              Slide #{idx + 2}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeHeroSlide(idx)}
                              aria-label={`Remove hero slide ${idx + 2}`}
                              className="cursor-pointer text-brand-muted hover:text-brand-black"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <input
                              type="text"
                              value={slide.eyebrow}
                              onChange={(e) => updateHeroSlide(idx, 'eyebrow', e.target.value)}
                              placeholder="Eyebrow"
                              className="rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
                            />
                            <input
                              type="text"
                              value={slide.title}
                              onChange={(e) => updateHeroSlide(idx, 'title', e.target.value)}
                              placeholder="Slide headline"
                              className="rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
                            />
                            <input
                              type="text"
                              value={slide.subtitle}
                              onChange={(e) => updateHeroSlide(idx, 'subtitle', e.target.value)}
                              placeholder="Subtitle"
                              className="rounded-xs border border-brand-border px-2.5 py-1.5 text-xs sm:col-span-2"
                            />
                            <input
                              type="text"
                              value={slide.ctaLabel}
                              onChange={(e) => updateHeroSlide(idx, 'ctaLabel', e.target.value)}
                              placeholder="CTA Label"
                              className="rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
                            />
                            <input
                              type="text"
                              value={slide.ctaLink}
                              onChange={(e) => updateHeroSlide(idx, 'ctaLink', e.target.value)}
                              placeholder="CTA Link (/shop or /collective)"
                              className="rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
                            />
                            <ImageUploadField
                              label="Desktop Slide Image"
                              value={slide.desktopImage}
                              onChange={(url) => updateHeroSlide(idx, 'desktopImage', url)}
                              onUpload={(file) => uploadStorefrontAsset(file, 'hero-slides')}
                              aspectClass="aspect-video"
                            />
                            <ImageUploadField
                              label="Mobile Slide Image"
                              value={slide.mobileImage}
                              onChange={(url) => updateHeroSlide(idx, 'mobileImage', url)}
                              onUpload={(file) => uploadStorefrontAsset(file, 'hero-slides')}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}

            {/* Seasonal Promo Strip + Drop Countdown */}
            {activeTab === 'campaigns' && (
              <section className="space-y-4 border border-brand-border bg-brand-white p-6">
                <h2 className="font-display border-b border-brand-border pb-3 text-sm font-extrabold uppercase">
                  Promotional Offer Strip &amp; Drop Countdown
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label
                      htmlFor="cms-countdown-label"
                      className="font-display mb-1 block text-xs font-bold uppercase"
                    >
                      Drop Countdown Label
                    </label>
                    <input
                      id="cms-countdown-label"
                      name="dropCountdownLabel"
                      type="text"
                      value={settings.dropCountdownLabel}
                      onChange={(e) =>
                        setSettings((prev) => ({ ...prev, dropCountdownLabel: e.target.value }))
                      }
                      placeholder="DROP 10 LAUNCHING IN"
                      className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="cms-countdown-at"
                      className="font-display mb-1 block text-xs font-bold uppercase"
                    >
                      Drop Launch Date/Time
                    </label>
                    <input
                      id="cms-countdown-at"
                      name="dropCountdownAt"
                      type="datetime-local"
                      value={toDateTimeLocal(settings.dropCountdownAt)}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          dropCountdownAt: e.target.value
                            ? new Date(e.target.value).toISOString()
                            : null,
                        }))
                      }
                      className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2 flex items-end pb-2">
                    <label
                      htmlFor="cms-promo-enabled"
                      className="flex cursor-pointer items-center gap-2 text-xs font-semibold uppercase"
                    >
                      <input
                        id="cms-promo-enabled"
                        name="promoBannerEnabled"
                        type="checkbox"
                        checked={settings.promoBannerEnabled}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            promoBannerEnabled: e.target.checked,
                          }))
                        }
                        className="accent-brand-black"
                      />
                      <span>Enable Promotional Offer Strip on Storefront</span>
                    </label>
                  </div>

                  <div>
                    <label
                      htmlFor="cms-promo-title"
                      className="font-display mb-1 block text-xs font-bold uppercase"
                    >
                      Promo Title
                    </label>
                    <input
                      id="cms-promo-title"
                      name="promoBannerTitle"
                      type="text"
                      value={settings.promoBannerTitle}
                      onChange={(e) =>
                        setSettings((prev) => ({ ...prev, promoBannerTitle: e.target.value }))
                      }
                      placeholder="FIRST DROP ACCESS"
                      className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="cms-promo-code"
                      className="font-display mb-1 block text-xs font-bold uppercase"
                    >
                      Promo Code
                    </label>
                    <input
                      id="cms-promo-code"
                      name="promoBannerCode"
                      type="text"
                      value={settings.promoBannerCode}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          promoBannerCode: e.target.value.toUpperCase(),
                        }))
                      }
                      placeholder="DROP10"
                      className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm uppercase focus:border-brand-black focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="cms-promo-discount"
                      className="font-display mb-1 block text-xs font-bold uppercase"
                    >
                      Discount %
                    </label>
                    <input
                      id="cms-promo-discount"
                      name="promoBannerDiscountPercent"
                      type="number"
                      min={0}
                      max={90}
                      value={settings.promoBannerDiscountPercent}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          promoBannerDiscountPercent: Number(e.target.value) || 0,
                        }))
                      }
                      className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="cms-promo-subtitle"
                      className="font-display mb-1 block text-xs font-bold uppercase"
                    >
                      Promo Subtitle
                    </label>
                    <input
                      id="cms-promo-subtitle"
                      name="promoBannerSubtitle"
                      type="text"
                      value={settings.promoBannerSubtitle}
                      onChange={(e) =>
                        setSettings((prev) => ({ ...prev, promoBannerSubtitle: e.target.value }))
                      }
                      className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2 lg:col-span-4">
                    <ImageUploadField
                      label="Promo Banner Thumbnail / Image"
                      value={settings.promoBannerImage}
                      onChange={(url) =>
                        setSettings((prev) => ({ ...prev, promoBannerImage: url }))
                      }
                      onUpload={(file) => uploadStorefrontAsset(file, 'storefront')}
                    />
                  </div>

                  {settings.promoBannerEnabled && (
                    <div className="border border-brand-border bg-brand-offwhite p-4 sm:col-span-2 lg:col-span-4">
                      <p className="font-display mb-2 text-[10px] font-bold tracking-[0.14em] uppercase text-brand-muted">
                        Live Storefront Promo Strip Preview
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          {settings.promoBannerImage && (
                            <img
                              src={settings.promoBannerImage}
                              alt=""
                              className="h-12 w-12 rounded-xs border border-brand-border object-cover"
                            />
                          )}
                          <div>
                            <p className="font-display text-xs font-black uppercase">
                              {settings.promoBannerTitle || 'Seasonal Offer Active'}{' '}
                              {settings.promoBannerDiscountPercent > 0 &&
                                `(${settings.promoBannerDiscountPercent}% OFF)`}
                            </p>
                            <p className="text-xs text-brand-muted">
                              {settings.promoBannerSubtitle ||
                                'Shown below the homepage hero banner.'}
                            </p>
                          </div>
                        </div>
                        {settings.promoBannerCode && (
                          <span className="font-display border border-brand-black bg-brand-white px-3 py-1 text-[11px] font-bold uppercase">
                            Use {settings.promoBannerCode}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Shipping & SEO */}
            {activeTab === 'shipping' && (
              <>
                <section className="space-y-4 border border-brand-border bg-brand-white p-6">
                  <h2 className="font-display border-b border-brand-border pb-3 text-sm font-extrabold uppercase">
                    Shipping Thresholds &amp; Gift Wrapping
                  </h2>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="cms-free-shipping"
                        className="font-display mb-1 block text-xs font-bold uppercase"
                      >
                        Free Shipping Over (₹)
                      </label>
                      <input
                        id="cms-free-shipping"
                        name="freeShippingThresholdInr"
                        type="number"
                        min={0}
                        value={settings.freeShippingThresholdInr}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            freeShippingThresholdInr: Number(e.target.value) || 0,
                          }))
                        }
                        className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cms-std-shipping"
                        className="font-display mb-1 block text-xs font-bold uppercase"
                      >
                        Standard Shipping (₹)
                      </label>
                      <input
                        id="cms-std-shipping"
                        name="standardShippingInr"
                        type="number"
                        min={0}
                        value={settings.standardShippingInr}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            standardShippingInr: Number(e.target.value) || 0,
                          }))
                        }
                        className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                      />
                    </div>

                    <div className="flex items-end pb-2">
                      <label
                        htmlFor="cms-gift-wrap-enabled"
                        className="flex cursor-pointer items-center gap-2 text-xs font-semibold uppercase"
                      >
                        <input
                          id="cms-gift-wrap-enabled"
                          name="giftWrapEnabled"
                          type="checkbox"
                          checked={settings.giftWrapEnabled !== false}
                          onChange={(e) =>
                            setSettings((prev) => ({
                              ...prev,
                              giftWrapEnabled: e.target.checked,
                            }))
                          }
                          className="accent-brand-black"
                        />
                        <span>Offer Optional Gift Wrapping at Cart &amp; Checkout</span>
                      </label>
                    </div>

                    <div>
                      <label
                        htmlFor="cms-gift-wrap-fee"
                        className="font-display mb-1 block text-xs font-bold uppercase"
                      >
                        Gift Wrapping Fee (₹, 0 = Complimentary)
                      </label>
                      <input
                        id="cms-gift-wrap-fee"
                        name="giftWrapFeeInr"
                        type="number"
                        min={0}
                        value={settings.giftWrapFeeInr ?? 0}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            giftWrapFeeInr: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                      />
                    </div>
                  </div>
                </section>

                <section className="space-y-4 border border-brand-border bg-brand-white p-6">
                  <h2 className="font-display border-b border-brand-border pb-3 text-sm font-extrabold uppercase">
                    Homepage SEO &amp; OpenGraph Metadata
                  </h2>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="cms-seo-title"
                        className="font-display mb-1 block text-xs font-bold uppercase"
                      >
                        Homepage Meta Title
                      </label>
                      <input
                        id="cms-seo-title"
                        name="seoHomeTitle"
                        type="text"
                        value={settings.seoMeta?.homeTitle ?? ''}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            seoMeta: { ...prev.seoMeta, homeTitle: e.target.value },
                          }))
                        }
                        placeholder="NINE7EVEN® — Contemporary Fashion & Lifestyle"
                        className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                      />
                    </div>
                    <div>
                      <ImageUploadField
                        label="Default OpenGraph Image"
                        value={settings.seoMeta?.defaultOgImage ?? ''}
                        onChange={(url) =>
                          setSettings((prev) => ({
                            ...prev,
                            seoMeta: { ...prev.seoMeta, defaultOgImage: url },
                          }))
                        }
                        onUpload={(file) => uploadStorefrontAsset(file, 'storefront')}
                        aspectClass="aspect-video"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="cms-seo-description"
                        className="font-display mb-1 block text-xs font-bold uppercase"
                      >
                        Homepage Meta Description
                      </label>
                      <textarea
                        id="cms-seo-description"
                        name="seoHomeDescription"
                        rows={2}
                        value={settings.seoMeta?.homeDescription ?? ''}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            seoMeta: { ...prev.seoMeta, homeDescription: e.target.value },
                          }))
                        }
                        placeholder="Architectural silhouettes, heavyweight combed cotton, and creator capsules."
                        className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                      />
                    </div>
                  </div>
                </section>
              </>
            )}

            {activeTab === 'brand-story' && (
              <BrandStoryCmsPanel
                settings={settings}
                setSettings={setSettings}
                uploadingField={uploadingField}
                onUploadUrl={handleGenericAssetUpload}
              />
            )}

            {activeTab === 'community' && (
              <CommunityCmsPanel
                settings={settings}
                setSettings={setSettings}
                uploadingField={uploadingField}
                onUploadUrl={handleGenericAssetUpload}
              />
            )}

            {activeTab === 'faq' && <FaqCmsPanel settings={settings} setSettings={setSettings} />}

            <div className="flex justify-end">
              <Button type="submit" variant="primary" disabled={isSaving}>
                {isSaving
                  ? 'Publishing Changes...'
                  : activeTab === 'campaigns'
                    ? 'Save Promo & Countdown Settings'
                    : 'Save & Publish Settings'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
