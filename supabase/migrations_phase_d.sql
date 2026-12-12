-- ==============================================================================
-- NINE7EVEN® Phase D Migration — Two Separate Review Systems, Newsletter & Restock Alerts
-- Non-destructive & idempotent: safe to run on your existing Supabase database.
-- Does NOT delete or overwrite existing products, collections, orders, or admin_users.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Link Orders to Authenticated Customer Accounts (Additive Column Only)
--    Required so the database can verify order ownership & delivery status
--    server-side before allowing a verified product review.
-- ------------------------------------------------------------------------------
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS customer_user_id uuid REFERENCES auth.users (id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_orders_customer_user_status
  ON public.orders (customer_user_id, status);

-- ------------------------------------------------------------------------------
-- 2. Server-Side Verified Purchase & Eligibility Helper Functions
--    SECURITY DEFINER ensures orders PII is never exposed to clients during checks.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.has_delivered_purchase(p_product_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.orders o
    JOIN public.order_items oi ON oi.order_id = o.id
    WHERE auth.uid() IS NOT NULL
      AND o.customer_user_id = auth.uid()
      AND o.status = 'delivered'
      AND oi.product_id = p_product_id::text
  );
$$;

-- ------------------------------------------------------------------------------
-- 3. System A: Homepage Customer Testimonials (Brand-level, Account Required)
--    Separate table from product reviews. No purchase required. No "Verified Purchase" badge.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.brand_testimonials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  author_name text NOT NULL CHECK (length(trim(author_name)) >= 2),
  location text NOT NULL DEFAULT '',
  rating integer NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  quote text NOT NULL CHECK (length(trim(quote)) >= 8),
  is_approved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.brand_testimonials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view approved testimonials" ON public.brand_testimonials;
CREATE POLICY "Public can view approved testimonials"
  ON public.brand_testimonials
  FOR SELECT
  TO anon, authenticated
  USING (is_approved = true OR auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Registered customers can submit testimonials" ON public.brand_testimonials;
CREATE POLICY "Registered customers can submit testimonials"
  ON public.brand_testimonials
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND auth.uid() = user_id
    AND is_approved = false
  );

DROP POLICY IF EXISTS "Admins can manage testimonials" ON public.brand_testimonials;
CREATE POLICY "Admins can manage testimonials"
  ON public.brand_testimonials
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP TRIGGER IF EXISTS trg_brand_testimonials_updated_at ON public.brand_testimonials;
CREATE TRIGGER trg_brand_testimonials_updated_at
  BEFORE UPDATE ON public.brand_testimonials
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Public reads use a projection that never exposes user_id.
CREATE OR REPLACE VIEW public.public_brand_testimonials
  WITH (security_barrier = true, security_invoker = false)
AS
SELECT id, author_name, location, rating, quote, created_at
FROM public.brand_testimonials
WHERE is_approved = true;

-- ------------------------------------------------------------------------------
-- 4. System B: Verified Product Reviews (Delivered Purchase Required, 1 Per Product)
--    Enforced strictly in database via UNIQUE constraint + has_delivered_purchase() RLS.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.product_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  author_name text NOT NULL CHECK (length(trim(author_name)) >= 2),
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text NOT NULL CHECK (length(trim(comment)) >= 4),
  verified_purchase boolean NOT NULL DEFAULT true CHECK (verified_purchase = true),
  is_approved boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_product_reviews_product_user UNIQUE (product_id, user_id)
);

-- Safely align column/constraint if product_reviews already exists from an earlier script
ALTER TABLE public.product_reviews
  ADD COLUMN IF NOT EXISTS verified_purchase boolean NOT NULL DEFAULT true;
ALTER TABLE public.product_reviews
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'uq_product_reviews_product_user'
  ) THEN
    ALTER TABLE public.product_reviews
      ADD CONSTRAINT uq_product_reviews_product_user UNIQUE (product_id, user_id);
  END IF;
END $$;

ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;

-- Remove any older unverified policy if present
DROP POLICY IF EXISTS "Anyone can submit validated product reviews" ON public.product_reviews;
DROP POLICY IF EXISTS "Authenticated users can submit reviews" ON public.product_reviews;

DROP POLICY IF EXISTS "Public can read approved reviews" ON public.product_reviews;
CREATE POLICY "Public can read approved reviews"
  ON public.product_reviews
  FOR SELECT
  TO anon, authenticated
  USING (is_approved = true OR auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Verified buyers can submit one review per delivered product" ON public.product_reviews;
CREATE POLICY "Verified buyers can submit one review per delivered product"
  ON public.product_reviews
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND auth.uid() = user_id
    AND verified_purchase = true
    AND is_approved = true
    AND public.has_delivered_purchase(product_id)
  );

DROP POLICY IF EXISTS "Admins can manage reviews" ON public.product_reviews;
CREATE POLICY "Admins can manage reviews"
  ON public.product_reviews
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP TRIGGER IF EXISTS trg_product_reviews_updated_at ON public.product_reviews;
CREATE TRIGGER trg_product_reviews_updated_at
  BEFORE UPDATE ON public.product_reviews
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Helper RPC returning buyer eligibility without exposing orders PII
CREATE OR REPLACE FUNCTION public.check_product_review_eligibility(p_product_id uuid)
RETURNS TABLE (
  has_delivered_purchase boolean,
  already_reviewed boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.has_delivered_purchase(p_product_id) AS has_delivered_purchase,
    EXISTS (
      SELECT 1
      FROM public.product_reviews r
      WHERE auth.uid() IS NOT NULL
        AND r.product_id = p_product_id
        AND r.user_id = auth.uid()
    ) AS already_reviewed;
$$;

-- ------------------------------------------------------------------------------
-- 5. Newsletter Subscribers & Back-in-Stock Alerts (Phase D Storefront Features)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can subscribe to newsletter" ON public.newsletter_subscribers;
CREATE POLICY "Public can subscribe to newsletter"
  ON public.newsletter_subscribers
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (length(trim(email)) > 3);

DROP POLICY IF EXISTS "Admins can view newsletter subscribers" ON public.newsletter_subscribers;
CREATE POLICY "Admins can view newsletter subscribers"
  ON public.newsletter_subscribers
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

CREATE TABLE IF NOT EXISTS public.back_in_stock_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id text NOT NULL,
  variant_id text NOT NULL,
  email text NOT NULL CHECK (length(trim(email)) > 3),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.back_in_stock_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can submit restock alerts" ON public.back_in_stock_requests;
CREATE POLICY "Public can submit restock alerts"
  ON public.back_in_stock_requests
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (length(trim(email)) > 3);

DROP POLICY IF EXISTS "Admins can view restock alerts" ON public.back_in_stock_requests;
CREATE POLICY "Admins can view restock alerts"
  ON public.back_in_stock_requests
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

-- ------------------------------------------------------------------------------
-- 6. Least-Privilege Permissions
-- ------------------------------------------------------------------------------
REVOKE ALL ON TABLE public.public_brand_testimonials FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.public_brand_testimonials TO anon, authenticated;

REVOKE ALL ON TABLE public.brand_testimonials FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, author_name, location, rating, quote, is_approved, created_at, updated_at)
  ON TABLE public.brand_testimonials TO authenticated;
GRANT INSERT (user_id, author_name, location, rating, quote, is_approved)
  ON TABLE public.brand_testimonials TO authenticated;
GRANT UPDATE (author_name, location, rating, quote, is_approved, updated_at)
  ON TABLE public.brand_testimonials TO authenticated;
GRANT DELETE ON TABLE public.brand_testimonials TO authenticated;

GRANT SELECT ON TABLE public.product_reviews TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.product_reviews TO authenticated;

GRANT INSERT ON TABLE public.newsletter_subscribers TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.newsletter_subscribers TO authenticated;

GRANT INSERT ON TABLE public.back_in_stock_requests TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.back_in_stock_requests TO authenticated;

REVOKE ALL ON FUNCTION public.has_delivered_purchase(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_delivered_purchase(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.check_product_review_eligibility(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_product_review_eligibility(uuid) TO authenticated;
