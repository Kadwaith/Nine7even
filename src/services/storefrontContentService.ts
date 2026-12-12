import { getSupabaseClient } from '@/lib/supabase';
import type {
  BrandStoryContent,
  CampaignBanner,
  CommunityPageContent,
  FaqItem,
  HeroSlide,
  LookbookTile,
  SeoMetaSettings,
  StorefrontSettings,
} from '@/types';

export const DEFAULT_LOOKBOOK_TILES: LookbookTile[] = [
  {
    id: 'lookbook-1',
    imageUrl: '/images/ig-1.png',
    alt: 'NINE7EVEN Drop 09 studio lookbook portrait 1',
    caption: 'Look 01 — Studio Monolith',
  },
  {
    id: 'lookbook-2',
    imageUrl: '/images/ig-2.png',
    alt: 'NINE7EVEN Heavyweight hoodie editorial frame',
    caption: 'Look 02 — Heavyweight Fleece',
  },
  {
    id: 'lookbook-3',
    imageUrl: '/images/ig-3.png',
    alt: 'NINE7EVEN folded cotton essentials on concrete bench',
    caption: 'Look 03 — Folded Architecture',
  },
  {
    id: 'lookbook-4',
    imageUrl: '/images/ig-4.png',
    alt: 'NINE7EVEN textured knitwear close-up detail',
    caption: 'Look 04 — Raw Cotton Texture',
  },
];

export const DEFAULT_STOREFRONT_SETTINGS: StorefrontSettings = {
  id: 'default',
  announcementText: 'Drop 09 Live · Complimentary Shipping Over ₹1,999',
  heroEyebrow: 'DROP 09 AVAILABLE NOW',
  heroTitle: 'QUIETLY DIFFERENT.',
  heroSubtitle:
    "Modern essentials for those who don't need to be loud. Constructed from premium heavy weights and designed to drape architecturally.",
  heroCtaLabel: 'SHOP THE DROP',
  heroCtaLink: '/collections/new-arrivals',
  heroDesktopImage: '/images/hero-desktop.png',
  heroMobileImage: '/images/hero-mobile.png',
  statementTitle: 'LESS NOISE. MORE PRESENCE.',
  statementBody:
    'NINE7EVEN creates modern everyday pieces designed around simplicity, confidence and effortless style. Designed in-house, curated for the contemporary generation.',
  editorialTitle: 'ESSENTIALS, REDEFINED.',
  editorialBody:
    'A precise study in organic silhouettes, heavy drop-shoulder drapes, and premium combed cotton architecture. We craft basics that command space.',
  editorialImage: '/images/featured-essentials.png',
  editorialCtaLabel: 'EXPLORE THE COLLECTION',
  editorialCtaLink: '/collections/oversized',
  lookbookImages: DEFAULT_LOOKBOOK_TILES,
  freeShippingThresholdInr: 1999,
  standardShippingInr: 149,
  giftWrapEnabled: true,
  giftWrapFeeInr: 0,
  dropCountdownLabel: '',
  dropCountdownAt: null,
  promoBannerEnabled: false,
  promoBannerTitle: '',
  promoBannerSubtitle: '',
  promoBannerCode: '',
  promoBannerDiscountPercent: 0,
  promoBannerImage: '',
};

interface DbStorefrontSettingsRow {
  id: string;
  announcement_text: string | null;
  hero_eyebrow: string | null;
  hero_title: string | null;
  hero_subtitle: string | null;
  hero_cta_label: string | null;
  hero_cta_link: string | null;
  hero_desktop_image: string | null;
  hero_mobile_image: string | null;
  statement_title: string | null;
  statement_body: string | null;
  editorial_title: string | null;
  editorial_body: string | null;
  editorial_image: string | null;
  editorial_cta_label: string | null;
  editorial_cta_link: string | null;
  lookbook_images: unknown;
  hero_slides?: unknown;
  seo_meta?: unknown;
  brand_story_content?: unknown;
  community_content?: unknown;
  faq_items?: unknown;
  free_shipping_threshold_inr: number | null;
  standard_shipping_inr: number | null;
  gift_wrap_enabled?: boolean | null;
  gift_wrap_fee_inr?: number | null;
  drop_countdown_label: string | null;
  drop_countdown_at: string | null;
  promo_banner_enabled: boolean | null;
  promo_banner_title: string | null;
  promo_banner_subtitle: string | null;
  promo_banner_code: string | null;
  promo_banner_discount_percent: number | null;
  promo_banner_image: string | null;
}

interface DbCampaignRow {
  id: string;
  title: string;
  subtitle: string | null;
  badge_text: string | null;
  image_url: string | null;
  cta_label: string | null;
  cta_link: string | null;
  is_active: boolean | null;
  sort_order: number | null;
  starts_at?: string | null;
  ends_at?: string | null;
}

function normalizeHeroSlides(raw: unknown): HeroSlide[] {
  if (!Array.isArray(raw)) return [];
  const out: HeroSlide[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const title = typeof rec.title === 'string' ? rec.title.trim() : '';
    const desktopImage = typeof rec.desktopImage === 'string' ? rec.desktopImage.trim() : '';
    if (!title && !desktopImage) continue;
    out.push({
      id: typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim() : `slide-${i + 1}`,
      eyebrow: typeof rec.eyebrow === 'string' ? rec.eyebrow.trim() : '',
      title,
      subtitle: typeof rec.subtitle === 'string' ? rec.subtitle.trim() : '',
      ctaLabel: typeof rec.ctaLabel === 'string' ? rec.ctaLabel.trim() : 'EXPLORE',
      ctaLink: typeof rec.ctaLink === 'string' && rec.ctaLink.trim() ? rec.ctaLink.trim() : '/shop',
      desktopImage: desktopImage || DEFAULT_STOREFRONT_SETTINGS.heroDesktopImage,
      mobileImage:
        typeof rec.mobileImage === 'string' && rec.mobileImage.trim()
          ? rec.mobileImage.trim()
          : desktopImage || DEFAULT_STOREFRONT_SETTINGS.heroMobileImage,
    });
  }
  return out;
}

function normalizeSeoMeta(raw: unknown): SeoMetaSettings {
  if (!raw || typeof raw !== 'object') return {};
  const rec = raw as Record<string, unknown>;
  return {
    homeTitle: typeof rec.homeTitle === 'string' ? rec.homeTitle.trim() : undefined,
    homeDescription:
      typeof rec.homeDescription === 'string' ? rec.homeDescription.trim() : undefined,
    defaultOgImage: typeof rec.defaultOgImage === 'string' ? rec.defaultOgImage.trim() : undefined,
  };
}

function normalizeBrandStoryContent(raw: unknown): BrandStoryContent | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  return raw as BrandStoryContent;
}

function normalizeCommunityContent(raw: unknown): CommunityPageContent | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  return raw as CommunityPageContent;
}

function normalizeFaqItems(raw: unknown): FaqItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `faq-${idx + 1}`,
      category: typeof item.category === 'string' ? item.category.trim() : 'General',
      question: typeof item.question === 'string' ? item.question.trim() : '',
      answer: typeof item.answer === 'string' ? item.answer.trim() : '',
    }))
    .filter((f) => f.question.length > 0 && f.answer.length > 0);
}

function normalizeLookbook(raw: unknown): LookbookTile[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_LOOKBOOK_TILES;
  }

  const parsed: LookbookTile[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (item && typeof item === 'object') {
      const record = item as Record<string, unknown>;
      const imageUrl = typeof record.imageUrl === 'string' ? record.imageUrl.trim() : '';
      if (!imageUrl) continue;
      parsed.push({
        id:
          typeof record.id === 'string' && record.id.trim()
            ? record.id.trim()
            : `lookbook-${i + 1}`,
        imageUrl,
        alt:
          typeof record.alt === 'string' && record.alt.trim()
            ? record.alt.trim()
            : `NINE7EVEN lookbook image ${i + 1}`,
        caption: typeof record.caption === 'string' ? record.caption.trim() : undefined,
        productSlug: typeof record.productSlug === 'string' ? record.productSlug.trim() : undefined,
      });
    }
  }

  return parsed.length > 0 ? parsed : DEFAULT_LOOKBOOK_TILES;
}

function mapSettingsRow(row: DbStorefrontSettingsRow): StorefrontSettings {
  const seoMetaRec =
    row.seo_meta && typeof row.seo_meta === 'object'
      ? (row.seo_meta as Record<string, unknown>)
      : {};
  const metaGiftEnabled =
    typeof seoMetaRec.giftWrapEnabled === 'boolean' ? seoMetaRec.giftWrapEnabled : undefined;
  const metaGiftFee =
    typeof seoMetaRec.giftWrapFeeInr === 'number' ? seoMetaRec.giftWrapFeeInr : undefined;

  return {
    id: row.id || 'default',
    announcementText: row.announcement_text?.trim() || DEFAULT_STOREFRONT_SETTINGS.announcementText,
    heroEyebrow: row.hero_eyebrow?.trim() || DEFAULT_STOREFRONT_SETTINGS.heroEyebrow,
    heroTitle: row.hero_title?.trim() || DEFAULT_STOREFRONT_SETTINGS.heroTitle,
    heroSubtitle: row.hero_subtitle?.trim() || DEFAULT_STOREFRONT_SETTINGS.heroSubtitle,
    heroCtaLabel: row.hero_cta_label?.trim() || DEFAULT_STOREFRONT_SETTINGS.heroCtaLabel,
    heroCtaLink: row.hero_cta_link?.trim() || DEFAULT_STOREFRONT_SETTINGS.heroCtaLink,
    heroDesktopImage:
      row.hero_desktop_image?.trim() || DEFAULT_STOREFRONT_SETTINGS.heroDesktopImage,
    heroMobileImage: row.hero_mobile_image?.trim() || DEFAULT_STOREFRONT_SETTINGS.heroMobileImage,
    statementTitle: row.statement_title?.trim() || DEFAULT_STOREFRONT_SETTINGS.statementTitle,
    statementBody: row.statement_body?.trim() || DEFAULT_STOREFRONT_SETTINGS.statementBody,
    editorialTitle: row.editorial_title?.trim() || DEFAULT_STOREFRONT_SETTINGS.editorialTitle,
    editorialBody: row.editorial_body?.trim() || DEFAULT_STOREFRONT_SETTINGS.editorialBody,
    editorialImage: row.editorial_image?.trim() || DEFAULT_STOREFRONT_SETTINGS.editorialImage,
    editorialCtaLabel:
      row.editorial_cta_label?.trim() || DEFAULT_STOREFRONT_SETTINGS.editorialCtaLabel,
    editorialCtaLink:
      row.editorial_cta_link?.trim() || DEFAULT_STOREFRONT_SETTINGS.editorialCtaLink,
    lookbookImages: normalizeLookbook(row.lookbook_images),
    heroSlides: normalizeHeroSlides(row.hero_slides),
    seoMeta: normalizeSeoMeta(row.seo_meta),
    brandStoryContent: normalizeBrandStoryContent(row.brand_story_content),
    communityContent: normalizeCommunityContent(row.community_content),
    faqItems: normalizeFaqItems(row.faq_items),
    freeShippingThresholdInr:
      typeof row.free_shipping_threshold_inr === 'number'
        ? Math.max(0, row.free_shipping_threshold_inr)
        : DEFAULT_STOREFRONT_SETTINGS.freeShippingThresholdInr,
    standardShippingInr:
      typeof row.standard_shipping_inr === 'number'
        ? Math.max(0, row.standard_shipping_inr)
        : DEFAULT_STOREFRONT_SETTINGS.standardShippingInr,
    giftWrapEnabled:
      typeof row.gift_wrap_enabled === 'boolean'
        ? row.gift_wrap_enabled
        : (metaGiftEnabled ?? DEFAULT_STOREFRONT_SETTINGS.giftWrapEnabled),
    giftWrapFeeInr:
      typeof row.gift_wrap_fee_inr === 'number'
        ? Math.max(0, row.gift_wrap_fee_inr)
        : Math.max(0, metaGiftFee ?? DEFAULT_STOREFRONT_SETTINGS.giftWrapFeeInr ?? 0),
    dropCountdownLabel: row.drop_countdown_label ?? '',
    dropCountdownAt: row.drop_countdown_at ?? null,
    promoBannerEnabled: Boolean(row.promo_banner_enabled),
    promoBannerTitle: row.promo_banner_title ?? '',
    promoBannerSubtitle: row.promo_banner_subtitle ?? '',
    promoBannerCode: row.promo_banner_code ?? '',
    promoBannerDiscountPercent:
      typeof row.promo_banner_discount_percent === 'number' ? row.promo_banner_discount_percent : 0,
    promoBannerImage: row.promo_banner_image ?? '',
  };
}

function mapCampaignRow(row: DbCampaignRow): CampaignBanner {
  return {
    id: row.id,
    title: row.title,
    subtitle: row.subtitle ?? '',
    badgeText: row.badge_text ?? '',
    imageUrl: row.image_url ?? '',
    ctaLabel: row.cta_label?.trim() || 'EXPLORE',
    ctaLink: row.cta_link?.trim() || '/shop',
    isActive: row.is_active ?? true,
    sortOrder: row.sort_order ?? 0,
    startsAt: row.starts_at ?? null,
    endsAt: row.ends_at ?? null,
  };
}

export interface StorefrontContentSnapshot {
  settings: StorefrontSettings;
  campaigns: CampaignBanner[];
  migrationPending: boolean;
}

/**
 * Loads dynamic storefront settings and active campaign banners from Supabase.
 * Gracefully returns safe defaults when Supabase is unconfigured or before Phase B SQL runs.
 */
export async function fetchStorefrontContent(): Promise<StorefrontContentSnapshot> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      settings: DEFAULT_STOREFRONT_SETTINGS,
      campaigns: [],
      migrationPending: false,
    };
  }

  try {
    const [settingsRes, campaignsRes] = await Promise.all([
      supabase.from('storefront_settings').select('*').eq('id', 'default').maybeSingle(),
      supabase
        .from('campaigns')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true }),
    ]);

    const settings =
      !settingsRes.error && settingsRes.data
        ? mapSettingsRow(settingsRes.data as DbStorefrontSettingsRow)
        : DEFAULT_STOREFRONT_SETTINGS;

    const nowMs = Date.now();
    const campaigns =
      !campaignsRes.error && Array.isArray(campaignsRes.data)
        ? (campaignsRes.data as DbCampaignRow[]).map(mapCampaignRow).filter((c) => {
            if (!c.isActive) return false;
            const startMs = c.startsAt ? new Date(c.startsAt).getTime() : NaN;
            const endMs = c.endsAt ? new Date(c.endsAt).getTime() : NaN;
            const startOk = !c.startsAt || Number.isNaN(startMs) || startMs <= nowMs;
            const endOk = !c.endsAt || Number.isNaN(endMs) || endMs >= nowMs;
            return startOk && endOk;
          })
        : [];

    const isTableMissing = (err: { code?: string; message?: string } | null) =>
      Boolean(
        err &&
        (err.code === '42P01' ||
          err.code === 'PGRST205' ||
          err.message?.toLowerCase().includes('does not exist'))
      );

    const migrationPending =
      isTableMissing(settingsRes.error) || isTableMissing(campaignsRes.error);

    return {
      settings,
      campaigns,
      migrationPending,
    };
  } catch {
    return {
      settings: DEFAULT_STOREFRONT_SETTINGS,
      campaigns: [],
      migrationPending: true,
    };
  }
}

/**
 * Loads all storefront settings and all campaigns (including inactive) for the Admin CMS.
 */
export async function fetchAdminStorefrontContent(): Promise<StorefrontContentSnapshot> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const [settingsRes, campaignsRes] = await Promise.all([
    supabase.from('storefront_settings').select('*').eq('id', 'default').maybeSingle(),
    supabase.from('campaigns').select('*').order('sort_order', { ascending: true }),
  ]);

  const isTableMissing = (err: { code?: string; message?: string } | null) =>
    Boolean(
      err &&
      (err.code === '42P01' ||
        err.code === 'PGRST205' ||
        err.message?.toLowerCase().includes('does not exist'))
    );

  const migrationPending = isTableMissing(settingsRes.error) || isTableMissing(campaignsRes.error);

  return {
    settings:
      !settingsRes.error && settingsRes.data
        ? mapSettingsRow(settingsRes.data as DbStorefrontSettingsRow)
        : DEFAULT_STOREFRONT_SETTINGS,
    campaigns:
      !campaignsRes.error && Array.isArray(campaignsRes.data)
        ? (campaignsRes.data as DbCampaignRow[]).map(mapCampaignRow)
        : [],
    migrationPending,
  };
}

export async function saveStorefrontSettings(
  input: StorefrontSettings
): Promise<{ v3ColumnsPending?: boolean }> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const basePayload = {
    id: 'default',
    announcement_text: input.announcementText.trim(),
    hero_eyebrow: input.heroEyebrow.trim(),
    hero_title: input.heroTitle.trim(),
    hero_subtitle: input.heroSubtitle.trim(),
    hero_cta_label: input.heroCtaLabel.trim(),
    hero_cta_link: input.heroCtaLink.trim() || '/collections/new-arrivals',
    hero_desktop_image:
      input.heroDesktopImage.trim() || DEFAULT_STOREFRONT_SETTINGS.heroDesktopImage,
    hero_mobile_image: input.heroMobileImage.trim() || DEFAULT_STOREFRONT_SETTINGS.heroMobileImage,
    statement_title: input.statementTitle.trim(),
    statement_body: input.statementBody.trim(),
    editorial_title: input.editorialTitle.trim(),
    editorial_body: input.editorialBody.trim(),
    editorial_image: input.editorialImage.trim() || DEFAULT_STOREFRONT_SETTINGS.editorialImage,
    editorial_cta_label: input.editorialCtaLabel.trim(),
    editorial_cta_link: input.editorialCtaLink.trim() || '/shop',
    lookbook_images: input.lookbookImages,
    free_shipping_threshold_inr: Math.max(0, Math.floor(input.freeShippingThresholdInr)),
    standard_shipping_inr: Math.max(0, Math.floor(input.standardShippingInr)),
    drop_countdown_label: input.dropCountdownLabel.trim(),
    drop_countdown_at: input.dropCountdownAt ? input.dropCountdownAt : null,
    promo_banner_enabled: input.promoBannerEnabled,
    promo_banner_title: input.promoBannerTitle.trim(),
    promo_banner_subtitle: input.promoBannerSubtitle.trim(),
    promo_banner_code: input.promoBannerCode.trim().toUpperCase(),
    promo_banner_discount_percent: Math.min(
      90,
      Math.max(0, Math.floor(input.promoBannerDiscountPercent))
    ),
    promo_banner_image: input.promoBannerImage.trim(),
  };

  const v2Payload = {
    ...basePayload,
    hero_slides: input.heroSlides ?? [],
    seo_meta: {
      ...(input.seoMeta ?? {}),
      giftWrapEnabled: input.giftWrapEnabled ?? true,
      giftWrapFeeInr: Math.max(0, Math.floor(input.giftWrapFeeInr ?? 0)),
    },
  };

  const v3Payload = {
    ...v2Payload,
    brand_story_content: input.brandStoryContent ?? {},
    community_content: input.communityContent ?? {},
    faq_items: input.faqItems ?? [],
  };

  const { error } = await supabase
    .from('storefront_settings')
    .upsert(v3Payload, { onConflict: 'id' });
  if (error) {
    const msg = error.message.toLowerCase();
    if (
      msg.includes('brand_story_content') ||
      msg.includes('community_content') ||
      msg.includes('faq_items')
    ) {
      const { error: v2Err } = await supabase
        .from('storefront_settings')
        .upsert(v2Payload, { onConflict: 'id' });
      if (v2Err) {
        if (v2Err.message.includes('hero_slides') || v2Err.message.includes('seo_meta')) {
          const { error: baseErr } = await supabase
            .from('storefront_settings')
            .upsert(basePayload, { onConflict: 'id' });
          if (baseErr) throw new Error(baseErr.message);
          return { v3ColumnsPending: true };
        }
        throw new Error(v2Err.message);
      }
      return { v3ColumnsPending: true };
    }
    if (msg.includes('hero_slides') || msg.includes('seo_meta')) {
      const { error: fallbackErr } = await supabase
        .from('storefront_settings')
        .upsert(basePayload, { onConflict: 'id' });
      if (fallbackErr) throw new Error(fallbackErr.message);
      return { v3ColumnsPending: true };
    }
    throw new Error(error.message);
  }
  return {};
}

export interface SaveCampaignInput {
  id?: string;
  title: string;
  subtitle: string;
  badgeText: string;
  imageUrl: string;
  ctaLabel: string;
  ctaLink: string;
  isActive: boolean;
  sortOrder: number;
  startsAt?: string | null;
  endsAt?: string | null;
}

export async function saveCampaignBanner(input: SaveCampaignInput): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  if (input.startsAt && input.endsAt) {
    const sMs = new Date(input.startsAt).getTime();
    const eMs = new Date(input.endsAt).getTime();
    if (!Number.isNaN(sMs) && !Number.isNaN(eMs) && eMs <= sMs) {
      throw new Error('Campaign End Date/Time must be later than Start Date/Time.');
    }
  }

  const basePayload = {
    title: input.title.trim(),
    subtitle: input.subtitle.trim(),
    badge_text: input.badgeText.trim(),
    image_url: input.imageUrl.trim(),
    cta_label: input.ctaLabel.trim() || 'EXPLORE',
    cta_link: input.ctaLink.trim() || '/shop',
    is_active: input.isActive,
    sort_order: Math.floor(input.sortOrder),
  };

  const extendedPayload = {
    ...basePayload,
    starts_at: input.startsAt || null,
    ends_at: input.endsAt || null,
  };

  if (input.id) {
    const { error } = await supabase.from('campaigns').update(extendedPayload).eq('id', input.id);
    if (error) {
      if (error.message.includes('starts_at') || error.message.includes('ends_at')) {
        const { error: fb } = await supabase
          .from('campaigns')
          .update(basePayload)
          .eq('id', input.id);
        if (fb) throw new Error(fb.message);
        return;
      }
      throw new Error(error.message);
    }
  } else {
    const { error } = await supabase.from('campaigns').insert(extendedPayload);
    if (error) {
      if (error.message.includes('starts_at') || error.message.includes('ends_at')) {
        const { error: fb } = await supabase.from('campaigns').insert(basePayload);
        if (fb) throw new Error(fb.message);
        return;
      }
      throw new Error(error.message);
    }
  }
}

export async function deleteCampaignBanner(id: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const { error } = await supabase.from('campaigns').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function uploadStorefrontAsset(file: File, folder = 'storefront'): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const ext = file.name.split('.').pop()?.toLowerCase() || 'png';
  const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const cleanFolder = folder.replace(/[^a-z0-9-_]/gi, '') || 'storefront';
  const filePath = `${cleanFolder}/${safeName}`;

  const { error } = await supabase.storage.from('product-images').upload(filePath, file, {
    cacheControl: '3600',
    upsert: false,
  });

  if (error) throw new Error(error.message);

  const { data } = supabase.storage.from('product-images').getPublicUrl(filePath);
  return data.publicUrl;
}
