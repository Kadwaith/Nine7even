-- ==============================================================================
-- NINE7EVEN® Phase B Migration — Storefront CMS Settings & Campaign Banners ONLY
-- Non-destructive & idempotent: safe to run on your existing Supabase database.
-- Does NOT alter existing products, collections, orders, or admin_users tables.
-- ==============================================================================

-- 1. Storefront Settings (Homepage banners, announcement bar, editorial, lookbook, promo banner)
CREATE TABLE IF NOT EXISTS public.storefront_settings (
  id text PRIMARY KEY DEFAULT 'default',
  announcement_text text NOT NULL DEFAULT 'Drop 09 Live · Complimentary Shipping Over ₹1,999',
  hero_eyebrow text NOT NULL DEFAULT 'DROP 09 AVAILABLE NOW',
  hero_title text NOT NULL DEFAULT 'QUIETLY DIFFERENT.',
  hero_subtitle text NOT NULL DEFAULT 'Modern essentials for those who don''t need to be loud. Constructed from premium heavy weights and designed to drape architecturally.',
  hero_cta_label text NOT NULL DEFAULT 'SHOP THE DROP',
  hero_cta_link text NOT NULL DEFAULT '/collections/new-arrivals',
  hero_desktop_image text NOT NULL DEFAULT '/images/hero-desktop.png',
  hero_mobile_image text NOT NULL DEFAULT '/images/hero-mobile.png',
  statement_title text NOT NULL DEFAULT 'LESS NOISE. MORE PRESENCE.',
  statement_body text NOT NULL DEFAULT 'NINE7EVEN creates modern everyday pieces designed around simplicity, confidence and effortless style. Designed in-house, curated for the contemporary generation.',
  editorial_title text NOT NULL DEFAULT 'ESSENTIALS, REDEFINED.',
  editorial_body text NOT NULL DEFAULT 'A precise study in organic silhouettes, heavy drop-shoulder drapes, and premium combed cotton architecture. We craft basics that command space.',
  editorial_image text NOT NULL DEFAULT '/images/featured-essentials.png',
  editorial_cta_label text NOT NULL DEFAULT 'EXPLORE THE COLLECTION',
  editorial_cta_link text NOT NULL DEFAULT '/collections/oversized',
  lookbook_images jsonb NOT NULL DEFAULT '[]'::jsonb,
  free_shipping_threshold_inr integer NOT NULL DEFAULT 1999 CHECK (free_shipping_threshold_inr >= 0),
  standard_shipping_inr integer NOT NULL DEFAULT 149 CHECK (standard_shipping_inr >= 0),
  drop_countdown_label text NOT NULL DEFAULT '',
  drop_countdown_at timestamptz,
  promo_banner_enabled boolean NOT NULL DEFAULT false,
  promo_banner_title text NOT NULL DEFAULT '',
  promo_banner_subtitle text NOT NULL DEFAULT '',
  promo_banner_code text NOT NULL DEFAULT '',
  promo_banner_discount_percent integer NOT NULL DEFAULT 0 CHECK (promo_banner_discount_percent BETWEEN 0 AND 90),
  promo_banner_image text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.storefront_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view storefront settings" ON public.storefront_settings;
CREATE POLICY "Public can view storefront settings"
  ON public.storefront_settings
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins can manage storefront settings" ON public.storefront_settings;
CREATE POLICY "Admins can manage storefront settings"
  ON public.storefront_settings
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP TRIGGER IF EXISTS trg_storefront_settings_updated_at ON public.storefront_settings;
CREATE TRIGGER trg_storefront_settings_updated_at
  BEFORE UPDATE ON public.storefront_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Promotional Campaign Banners
CREATE TABLE IF NOT EXISTS public.campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  subtitle text NOT NULL DEFAULT '',
  badge_text text NOT NULL DEFAULT '',
  image_url text NOT NULL DEFAULT '',
  cta_label text NOT NULL DEFAULT 'EXPLORE',
  cta_link text NOT NULL DEFAULT '/shop',
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view active campaigns" ON public.campaigns;
CREATE POLICY "Public can view active campaigns"
  ON public.campaigns
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_admin());

DROP POLICY IF EXISTS "Admins can manage campaigns" ON public.campaigns;
CREATE POLICY "Admins can manage campaigns"
  ON public.campaigns
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP TRIGGER IF EXISTS trg_campaigns_updated_at ON public.campaigns;
CREATE TRIGGER trg_campaigns_updated_at
  BEFORE UPDATE ON public.campaigns
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Least-Privilege Permissions
GRANT SELECT ON TABLE public.storefront_settings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.storefront_settings TO authenticated;

GRANT SELECT ON TABLE public.campaigns TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.campaigns TO authenticated;
