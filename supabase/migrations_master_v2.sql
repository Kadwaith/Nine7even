-- ==============================================================================
-- NINE7EVEN® Master v2 Migration — Collective + Google OAuth RBAC + Finance + Dynamic CMS
-- Non-destructive & idempotent: preserves all existing tables, data, orders & policies.
-- Run in Supabase Dashboard -> SQL Editor -> + New query -> Run.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Additive Upgrades to Existing Storefront CMS Tables
-- ------------------------------------------------------------------------------
ALTER TABLE public.storefront_settings
  ADD COLUMN IF NOT EXISTS hero_slides jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.storefront_settings
  ADD COLUMN IF NOT EXISTS seo_meta jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS starts_at timestamptz;

ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS ends_at timestamptz;

DROP POLICY IF EXISTS "Public can view active campaigns" ON public.campaigns;
CREATE POLICY "Public can view active campaigns"
  ON public.campaigns
  FOR SELECT
  TO anon, authenticated
  USING (
    public.is_admin()
    OR (
      is_active = true
      AND (starts_at IS NULL OR starts_at <= now())
      AND (ends_at IS NULL OR ends_at >= now())
    )
  );

-- ------------------------------------------------------------------------------
-- 2. Dedicated Finance Role Table & Permission Helpers (Separate from Content Admins)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.finance_admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  granted_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.finance_admins ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can check own finance admin record" ON public.finance_admins;
CREATE POLICY "Users can check own finance admin record"
  ON public.finance_admins
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.is_finance_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.finance_admins
    WHERE user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_finance_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_finance_admin() TO authenticated;

-- ------------------------------------------------------------------------------
-- 3. NINE7EVEN COLLECTIVE — Community Profiles & Role Protection
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.community_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE DEFAULT auth.uid(),
  handle text NOT NULL UNIQUE CHECK (handle ~ '^[a-z0-9_-]{3,30}$'),
  display_name text NOT NULL CHECK (length(trim(display_name)) >= 2),
  avatar_url text NOT NULL DEFAULT '',
  bio text NOT NULL DEFAULT '',
  portfolio_url text NOT NULL DEFAULT '',
  social_links jsonb NOT NULL DEFAULT '{}'::jsonb,
  role text NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'creator')),
  is_featured boolean NOT NULL DEFAULT false,
  is_suspended boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.is_creator()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.community_profiles
    WHERE user_id = auth.uid()
      AND role = 'creator'
      AND is_suspended = false
  );
$$;

REVOKE ALL ON FUNCTION public.is_creator() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_creator() TO authenticated;

-- Prevent customers from self-promoting role or un-suspending themselves
CREATE OR REPLACE FUNCTION public.guard_community_profile_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.role := 'customer';
    NEW.is_featured := false;
    NEW.is_suspended := false;
    RETURN NEW;
  END IF;

  NEW.role := OLD.role;
  NEW.is_featured := OLD.is_featured;
  NEW.is_suspended := OLD.is_suspended;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_community_profile_fields ON public.community_profiles;
CREATE TRIGGER trg_guard_community_profile_fields
  BEFORE INSERT OR UPDATE ON public.community_profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_community_profile_fields();

DROP TRIGGER IF EXISTS trg_community_profiles_updated_at ON public.community_profiles;
CREATE TRIGGER trg_community_profiles_updated_at
  BEFORE UPDATE ON public.community_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.community_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view active community profiles" ON public.community_profiles;
CREATE POLICY "Public can view active community profiles"
  ON public.community_profiles
  FOR SELECT
  TO anon, authenticated
  USING (is_suspended = false OR auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Users can create own community profile" ON public.community_profiles;
CREATE POLICY "Users can create own community profile"
  ON public.community_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own community profile" ON public.community_profiles;
CREATE POLICY "Users can update own community profile"
  ON public.community_profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id AND is_suspended = false)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can manage community profiles" ON public.community_profiles;
CREATE POLICY "Admins can manage community profiles"
  ON public.community_profiles
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- 4. Community Posts, Comments, Likes, Saves, Follows & Reports
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.community_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.community_profiles (user_id) ON DELETE CASCADE DEFAULT auth.uid(),
  title text NOT NULL CHECK (length(trim(title)) >= 2),
  caption text NOT NULL DEFAULT '',
  image_url text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'story' CHECK (category IN ('lookbook', 'story', 'design', 'collab')),
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'hidden')),
  is_featured boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_community_posts_updated_at ON public.community_posts;
CREATE TRIGGER trg_community_posts_updated_at
  BEFORE UPDATE ON public.community_posts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.community_posts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view published community posts" ON public.community_posts;
CREATE POLICY "Public can view published community posts"
  ON public.community_posts
  FOR SELECT
  TO anon, authenticated
  USING (
    public.is_admin()
    OR auth.uid() = user_id
    OR (
      status = 'published'
      AND EXISTS (
        SELECT 1 FROM public.community_profiles cp
        WHERE cp.user_id = community_posts.user_id AND cp.is_suspended = false
      )
    )
  );

DROP POLICY IF EXISTS "Active members can create community posts" ON public.community_posts;
CREATE POLICY "Active members can create community posts"
  ON public.community_posts
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND is_featured = false
    AND status = 'published'
    AND EXISTS (
      SELECT 1 FROM public.community_profiles cp
      WHERE cp.user_id = auth.uid() AND cp.is_suspended = false
    )
  );

DROP POLICY IF EXISTS "Authors can update or delete own posts" ON public.community_posts;
CREATE POLICY "Authors can update or delete own posts"
  ON public.community_posts
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND is_featured = false);

DROP POLICY IF EXISTS "Authors can delete own posts" ON public.community_posts;
CREATE POLICY "Authors can delete own posts"
  ON public.community_posts
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can manage community posts" ON public.community_posts;
CREATE POLICY "Admins can manage community posts"
  ON public.community_posts
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE TABLE IF NOT EXISTS public.community_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.community_posts (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.community_profiles (user_id) ON DELETE CASCADE DEFAULT auth.uid(),
  body text NOT NULL CHECK (length(trim(body)) >= 2),
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'hidden')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.community_comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view published comments" ON public.community_comments;
CREATE POLICY "Public can view published comments"
  ON public.community_comments
  FOR SELECT
  TO anon, authenticated
  USING (status = 'published' OR auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Active members can comment on published posts" ON public.community_comments;
CREATE POLICY "Active members can comment on published posts"
  ON public.community_comments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND status = 'published'
    AND EXISTS (
      SELECT 1 FROM public.community_profiles cp
      WHERE cp.user_id = auth.uid() AND cp.is_suspended = false
    )
  );

DROP POLICY IF EXISTS "Authors can delete own comments" ON public.community_comments;
CREATE POLICY "Authors can delete own comments"
  ON public.community_comments
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can manage comments" ON public.community_comments;
CREATE POLICY "Admins can manage comments"
  ON public.community_comments
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE TABLE IF NOT EXISTS public.community_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.community_posts (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (post_id, user_id)
);

ALTER TABLE public.community_likes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view likes" ON public.community_likes;
CREATE POLICY "Public can view likes"
  ON public.community_likes
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Members can toggle own likes" ON public.community_likes;
CREATE POLICY "Members can toggle own likes"
  ON public.community_likes
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Members can unlike own likes" ON public.community_likes;
CREATE POLICY "Members can unlike own likes"
  ON public.community_likes
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.community_follows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE DEFAULT auth.uid(),
  creator_user_id uuid NOT NULL REFERENCES public.community_profiles (user_id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (follower_user_id <> creator_user_id),
  UNIQUE (follower_user_id, creator_user_id)
);

ALTER TABLE public.community_follows ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view follow counts" ON public.community_follows;
CREATE POLICY "Public can view follow counts"
  ON public.community_follows
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Users can follow creators" ON public.community_follows;
CREATE POLICY "Users can follow creators"
  ON public.community_follows
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = follower_user_id);

DROP POLICY IF EXISTS "Users can unfollow creators" ON public.community_follows;
CREATE POLICY "Users can unfollow creators"
  ON public.community_follows
  FOR DELETE
  TO authenticated
  USING (auth.uid() = follower_user_id);

CREATE TABLE IF NOT EXISTS public.community_saves (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE DEFAULT auth.uid(),
  target_type text NOT NULL CHECK (target_type IN ('post', 'design')),
  target_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, target_type, target_id)
);

ALTER TABLE public.community_saves ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage own saved community items" ON public.community_saves;
CREATE POLICY "Users can manage own saved community items"
  ON public.community_saves
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.community_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE DEFAULT auth.uid(),
  target_type text NOT NULL CHECK (target_type IN ('post', 'comment', 'profile', 'design')),
  target_id text NOT NULL,
  reason text NOT NULL CHECK (length(trim(reason)) >= 4),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'dismissed')),
  admin_notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.community_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can submit reports" ON public.community_reports;
CREATE POLICY "Users can submit reports"
  ON public.community_reports
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = reporter_user_id AND status = 'open');

DROP POLICY IF EXISTS "Admins can manage reports" ON public.community_reports;
CREATE POLICY "Admins can manage reports"
  ON public.community_reports
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- 5. Creator Applications, Design Submissions, Agreements & Royalties
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.creator_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.community_profiles (user_id) ON DELETE CASCADE DEFAULT auth.uid(),
  specialty text NOT NULL,
  portfolio_url text NOT NULL DEFAULT '',
  pitch text NOT NULL CHECK (length(trim(pitch)) >= 10),
  sample_work_urls jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_notes text NOT NULL DEFAULT '',
  reviewed_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_creator_applications_updated_at ON public.creator_applications;
CREATE TRIGGER trg_creator_applications_updated_at
  BEFORE UPDATE ON public.creator_applications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.creator_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Applicants and admins can view creator applications" ON public.creator_applications;
CREATE POLICY "Applicants and admins can view creator applications"
  ON public.creator_applications
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Members can apply to join collective creators" ON public.creator_applications;
CREATE POLICY "Members can apply to join collective creators"
  ON public.creator_applications
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id AND status = 'pending');

DROP POLICY IF EXISTS "Admins can manage creator applications" ON public.creator_applications;
CREATE POLICY "Admins can manage creator applications"
  ON public.creator_applications
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE TABLE IF NOT EXISTS public.design_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_user_id uuid NOT NULL REFERENCES public.community_profiles (user_id) ON DELETE CASCADE DEFAULT auth.uid(),
  title text NOT NULL CHECK (length(trim(title)) >= 2),
  concept_notes text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'T-Shirts',
  mockup_urls jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'changes_requested', 'approved', 'rejected')),
  admin_feedback text NOT NULL DEFAULT '',
  assigned_product_id uuid REFERENCES public.products (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_design_submissions_updated_at ON public.design_submissions;
CREATE TRIGGER trg_design_submissions_updated_at
  BEFORE UPDATE ON public.design_submissions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.design_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view approved designs; creators see own" ON public.design_submissions;
CREATE POLICY "Public can view approved designs; creators see own"
  ON public.design_submissions
  FOR SELECT
  TO anon, authenticated
  USING (status = 'approved' OR auth.uid() = creator_user_id OR public.is_admin());

DROP POLICY IF EXISTS "Approved creators can submit pending designs" ON public.design_submissions;
CREATE POLICY "Approved creators can submit pending designs"
  ON public.design_submissions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = creator_user_id
    AND public.is_creator()
    AND status = 'pending'
    AND assigned_product_id IS NULL
  );

DROP POLICY IF EXISTS "Creators can revise pending or requested submissions" ON public.design_submissions;
CREATE POLICY "Creators can revise pending or requested submissions"
  ON public.design_submissions
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = creator_user_id AND status IN ('pending', 'changes_requested'))
  WITH CHECK (
    auth.uid() = creator_user_id
    AND status = 'pending'
    AND assigned_product_id IS NULL
  );

DROP POLICY IF EXISTS "Admins can manage design submissions" ON public.design_submissions;
CREATE POLICY "Admins can manage design submissions"
  ON public.design_submissions
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Per-agreement configurable royalty rate (never hardcoded universal rate)
CREATE TABLE IF NOT EXISTS public.creator_agreements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_user_id uuid NOT NULL REFERENCES public.community_profiles (user_id) ON DELETE CASCADE,
  design_submission_id uuid REFERENCES public.design_submissions (id) ON DELETE SET NULL,
  product_id uuid NOT NULL REFERENCES public.products (id) ON DELETE CASCADE,
  royalty_rate_percent numeric(5, 2) NOT NULL CHECK (royalty_rate_percent >= 0 AND royalty_rate_percent <= 100),
  effective_from date NOT NULL DEFAULT current_date,
  is_active boolean NOT NULL DEFAULT true,
  notes text NOT NULL DEFAULT '',
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_creator_agreements_updated_at ON public.creator_agreements;
CREATE TRIGGER trg_creator_agreements_updated_at
  BEFORE UPDATE ON public.creator_agreements
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.creator_agreements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Creators read own agreements; admins and finance manage" ON public.creator_agreements;
CREATE POLICY "Creators read own agreements; admins and finance manage"
  ON public.creator_agreements
  FOR SELECT
  TO authenticated
  USING (auth.uid() = creator_user_id OR public.is_admin() OR public.is_finance_admin());

DROP POLICY IF EXISTS "Admins and finance manage creator agreements" ON public.creator_agreements;
CREATE POLICY "Admins and finance manage creator agreements"
  ON public.creator_agreements
  FOR ALL
  TO authenticated
  USING (public.is_admin() OR public.is_finance_admin())
  WITH CHECK (public.is_admin() OR public.is_finance_admin());

CREATE TABLE IF NOT EXISTS public.creator_royalties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agreement_id uuid NOT NULL REFERENCES public.creator_agreements (id) ON DELETE RESTRICT,
  creator_user_id uuid NOT NULL REFERENCES public.community_profiles (user_id) ON DELETE CASCADE,
  design_submission_id uuid REFERENCES public.design_submissions (id) ON DELETE SET NULL,
  product_id uuid NOT NULL REFERENCES public.products (id) ON DELETE RESTRICT,
  order_id uuid NOT NULL REFERENCES public.orders (id) ON DELETE CASCADE,
  units_sold integer NOT NULL CHECK (units_sold >= 1),
  eligible_sales_inr integer NOT NULL CHECK (eligible_sales_inr >= 0),
  royalty_rate_percent numeric(5, 2) NOT NULL,
  royalty_amount_inr integer NOT NULL CHECK (royalty_amount_inr >= 0),
  status text NOT NULL DEFAULT 'accrued' CHECK (status IN ('accrued', 'void', 'paid')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (agreement_id, order_id)
);

ALTER TABLE public.creator_royalties ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Creators read own royalties" ON public.creator_royalties;
CREATE POLICY "Creators read own royalties"
  ON public.creator_royalties
  FOR SELECT
  TO authenticated
  USING (auth.uid() = creator_user_id OR public.is_finance_admin());

DROP POLICY IF EXISTS "Finance admins manage creator royalties" ON public.creator_royalties;
CREATE POLICY "Finance admins manage creator royalties"
  ON public.creator_royalties
  FOR ALL
  TO authenticated
  USING (public.is_finance_admin())
  WITH CHECK (public.is_finance_admin());

CREATE TABLE IF NOT EXISTS public.royalty_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_user_id uuid NOT NULL REFERENCES public.community_profiles (user_id) ON DELETE RESTRICT,
  agreement_id uuid REFERENCES public.creator_agreements (id) ON DELETE SET NULL,
  amount_inr integer NOT NULL CHECK (amount_inr > 0),
  payment_date date NOT NULL DEFAULT current_date,
  payment_method text NOT NULL DEFAULT 'Bank Transfer',
  reference_number text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.royalty_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Creators view own payouts; finance manages" ON public.royalty_payments;
CREATE POLICY "Creators view own payouts; finance manages"
  ON public.royalty_payments
  FOR SELECT
  TO authenticated
  USING (auth.uid() = creator_user_id OR public.is_finance_admin());

DROP POLICY IF EXISTS "Finance admins record royalty payments" ON public.royalty_payments;
CREATE POLICY "Finance admins record royalty payments"
  ON public.royalty_payments
  FOR ALL
  TO authenticated
  USING (public.is_finance_admin())
  WITH CHECK (public.is_finance_admin());

-- ------------------------------------------------------------------------------
-- 6. Finance Module Tables (Strictly Protected by public.is_finance_admin())
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.product_costs (
  product_id uuid PRIMARY KEY REFERENCES public.products (id) ON DELETE CASCADE,
  cost_price_inr integer NOT NULL DEFAULT 0 CHECK (cost_price_inr >= 0),
  packaging_cost_inr integer NOT NULL DEFAULT 0 CHECK (packaging_cost_inr >= 0),
  gst_rate_percent numeric(5, 2) NOT NULL DEFAULT 12.00 CHECK (gst_rate_percent >= 0 AND gst_rate_percent <= 28),
  updated_by uuid REFERENCES auth.users (id) ON DELETE SET NULL DEFAULT auth.uid(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_product_costs_updated_at ON public.product_costs;
CREATE TRIGGER trg_product_costs_updated_at
  BEFORE UPDATE ON public.product_costs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.product_costs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Finance admins manage product costs" ON public.product_costs;
CREATE POLICY "Finance admins manage product costs"
  ON public.product_costs
  FOR ALL
  TO authenticated
  USING (public.is_finance_admin())
  WITH CHECK (public.is_finance_admin());

CREATE TABLE IF NOT EXISTS public.inventory_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid REFERENCES public.products (id) ON DELETE SET NULL,
  variant_id uuid REFERENCES public.product_variants (id) ON DELETE SET NULL,
  quantity_delta integer NOT NULL,
  reason text NOT NULL CHECK (reason IN ('restock', 'sale', 'return', 'adjustment', 'damage')),
  reference_id text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Finance and inventory admins view movements" ON public.inventory_movements;
CREATE POLICY "Finance and inventory admins view movements"
  ON public.inventory_movements
  FOR SELECT
  TO authenticated
  USING (public.is_finance_admin() OR public.is_admin());

DROP POLICY IF EXISTS "Finance and inventory admins record movements" ON public.inventory_movements;
CREATE POLICY "Finance and inventory admins record movements"
  ON public.inventory_movements
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_finance_admin() OR public.is_admin());

CREATE TABLE IF NOT EXISTS public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (length(trim(title)) >= 2),
  category text NOT NULL CHECK (
    category IN (
      'Marketing and advertising',
      'Manufacturing and purchasing',
      'Packaging',
      'Shipping and logistics',
      'Software and subscriptions',
      'Operations',
      'Salaries and contractors',
      'Miscellaneous'
    )
  ),
  amount_inr integer NOT NULL CHECK (amount_inr >= 0),
  expense_date date NOT NULL DEFAULT current_date,
  vendor text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  payment_method text NOT NULL DEFAULT 'UPI / Bank',
  receipt_url text NOT NULL DEFAULT '',
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_expenses_date ON public.expenses (expense_date DESC);

DROP TRIGGER IF EXISTS trg_expenses_updated_at ON public.expenses;
CREATE TRIGGER trg_expenses_updated_at
  BEFORE UPDATE ON public.expenses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Finance admins manage expenses" ON public.expenses;
CREATE POLICY "Finance admins manage expenses"
  ON public.expenses
  FOR ALL
  TO authenticated
  USING (public.is_finance_admin())
  WITH CHECK (public.is_finance_admin());

CREATE TABLE IF NOT EXISTS public.financial_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES public.orders (id) ON DELETE SET NULL,
  order_number text NOT NULL DEFAULT '',
  customer_name text NOT NULL DEFAULT '',
  gross_amount_inr integer NOT NULL CHECK (gross_amount_inr >= 0),
  discount_inr integer NOT NULL DEFAULT 0 CHECK (discount_inr >= 0),
  gst_amount_inr integer NOT NULL DEFAULT 0 CHECK (gst_amount_inr >= 0),
  net_amount_inr integer NOT NULL CHECK (net_amount_inr >= 0),
  shipping_cost_inr integer NOT NULL DEFAULT 0 CHECK (shipping_cost_inr >= 0),
  gateway_fee_inr integer NOT NULL DEFAULT 0 CHECK (gateway_fee_inr >= 0),
  refund_amount_inr integer NOT NULL DEFAULT 0 CHECK (refund_amount_inr >= 0),
  payment_method text NOT NULL DEFAULT 'Razorpay / UPI',
  payment_gateway text NOT NULL DEFAULT 'Manual / Demo',
  transaction_id text NOT NULL DEFAULT '',
  payment_status text NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'settled', 'refunded', 'failed')),
  refund_status text NOT NULL DEFAULT 'none' CHECK (refund_status IN ('none', 'partial', 'full')),
  settled_at timestamptz,
  transaction_date timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_fin_tx_date ON public.financial_transactions (transaction_date DESC);

DROP TRIGGER IF EXISTS trg_financial_transactions_updated_at ON public.financial_transactions;
CREATE TRIGGER trg_financial_transactions_updated_at
  BEFORE UPDATE ON public.financial_transactions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.financial_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Finance admins manage financial transactions" ON public.financial_transactions;
CREATE POLICY "Finance admins manage financial transactions"
  ON public.financial_transactions
  FOR ALL
  TO authenticated
  USING (public.is_finance_admin())
  WITH CHECK (public.is_finance_admin());

-- Immutable Finance Audit Log (written automatically by triggers; read-only to finance admins)
CREATE TABLE IF NOT EXISTS public.financial_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  actor_email text NOT NULL DEFAULT '',
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  summary text NOT NULL DEFAULT '',
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_fin_audit_created ON public.financial_audit_logs (created_at DESC);

ALTER TABLE public.financial_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Finance admins view audit logs" ON public.financial_audit_logs;
CREATE POLICY "Finance admins view audit logs"
  ON public.financial_audit_logs
  FOR SELECT
  TO authenticated
  USING (public.is_finance_admin());

CREATE OR REPLACE FUNCTION public.log_financial_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_email text;
  v_entity_id text;
BEGIN
  SELECT email INTO v_actor_email FROM auth.users WHERE id = auth.uid();
  IF TG_OP = 'DELETE' THEN
    v_entity_id := COALESCE(to_jsonb(OLD)->>'id', to_jsonb(OLD)->>'product_id', '');
    INSERT INTO public.financial_audit_logs (
      actor_user_id, actor_email, action, entity_type, entity_id, summary, before_data
    ) VALUES (
      auth.uid(), COALESCE(v_actor_email, ''), TG_OP, TG_TABLE_NAME, v_entity_id,
      TG_OP || ' on ' || TG_TABLE_NAME, to_jsonb(OLD)
    );
    RETURN OLD;
  END IF;

  v_entity_id := COALESCE(to_jsonb(NEW)->>'id', to_jsonb(NEW)->>'product_id', '');
  INSERT INTO public.financial_audit_logs (
    actor_user_id, actor_email, action, entity_type, entity_id, summary, before_data, after_data
  ) VALUES (
    auth.uid(), COALESCE(v_actor_email, ''), TG_OP, TG_TABLE_NAME, v_entity_id,
    TG_OP || ' on ' || TG_TABLE_NAME,
    CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) ELSE NULL END,
    to_jsonb(NEW)
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_expenses ON public.expenses;
CREATE TRIGGER trg_audit_expenses
  AFTER INSERT OR UPDATE OR DELETE ON public.expenses
  FOR EACH ROW EXECUTE FUNCTION public.log_financial_mutation();

DROP TRIGGER IF EXISTS trg_audit_financial_transactions ON public.financial_transactions;
CREATE TRIGGER trg_audit_financial_transactions
  AFTER INSERT OR UPDATE OR DELETE ON public.financial_transactions
  FOR EACH ROW EXECUTE FUNCTION public.log_financial_mutation();

DROP TRIGGER IF EXISTS trg_audit_product_costs ON public.product_costs;
CREATE TRIGGER trg_audit_product_costs
  AFTER INSERT OR UPDATE OR DELETE ON public.product_costs
  FOR EACH ROW EXECUTE FUNCTION public.log_financial_mutation();

DROP TRIGGER IF EXISTS trg_audit_royalty_payments ON public.royalty_payments;
CREATE TRIGGER trg_audit_royalty_payments
  AFTER INSERT OR UPDATE OR DELETE ON public.royalty_payments
  FOR EACH ROW EXECUTE FUNCTION public.log_financial_mutation();

DROP TRIGGER IF EXISTS trg_audit_creator_agreements ON public.creator_agreements;
CREATE TRIGGER trg_audit_creator_agreements
  AFTER INSERT OR UPDATE OR DELETE ON public.creator_agreements
  FOR EACH ROW EXECUTE FUNCTION public.log_financial_mutation();

-- ------------------------------------------------------------------------------
-- 7. Storage Buckets for Community Media & Private Finance Receipts
-- ------------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('community-media', 'community-media', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('finance-receipts', 'finance-receipts', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public can view community media" ON storage.objects;
CREATE POLICY "Public can view community media"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'community-media');

DROP POLICY IF EXISTS "Members can upload own community media" ON storage.objects;
CREATE POLICY "Members can upload own community media"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'community-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Finance admins manage private receipts" ON storage.objects;
CREATE POLICY "Finance admins manage private receipts"
  ON storage.objects
  FOR ALL
  TO authenticated
  USING (bucket_id = 'finance-receipts' AND public.is_finance_admin())
  WITH CHECK (bucket_id = 'finance-receipts' AND public.is_finance_admin());

-- ------------------------------------------------------------------------------
-- 8. Least-Privilege Permissions
-- ------------------------------------------------------------------------------
GRANT SELECT ON TABLE public.finance_admins TO authenticated;

GRANT SELECT ON TABLE public.community_profiles TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.community_profiles TO authenticated;

GRANT SELECT ON TABLE public.community_posts TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.community_posts TO authenticated;

GRANT SELECT ON TABLE public.community_comments TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.community_comments TO authenticated;

GRANT SELECT ON TABLE public.community_likes TO anon;
GRANT SELECT, INSERT, DELETE ON TABLE public.community_likes TO authenticated;

GRANT SELECT ON TABLE public.community_follows TO anon;
GRANT SELECT, INSERT, DELETE ON TABLE public.community_follows TO authenticated;

GRANT SELECT, INSERT, DELETE ON TABLE public.community_saves TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.community_reports TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.creator_applications TO authenticated;

GRANT SELECT ON TABLE public.design_submissions TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.design_submissions TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.creator_agreements TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.creator_royalties TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.royalty_payments TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.product_costs TO authenticated;
GRANT SELECT, INSERT ON TABLE public.inventory_movements TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.expenses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.financial_transactions TO authenticated;
GRANT SELECT ON TABLE public.financial_audit_logs TO authenticated;

-- ==============================================================================
-- POST-MIGRATION SETUP FOR FINANCE ACCESS:
-- Finance access is strictly separated from ordinary content admin.
-- Replace with your own Supabase auth user UUID and email to enable /admin/finance:
--
-- INSERT INTO public.finance_admins (user_id, email)
-- VALUES ('<YOUR_AUTH_USER_UUID>', 'owner@yourdomain.com');
-- ==============================================================================
