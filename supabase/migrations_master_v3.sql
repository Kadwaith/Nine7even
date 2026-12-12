-- ==============================================================================
-- NINE7EVEN® Master v3 Migration — Complete GST Engine, Settings, & Editorial CMS
-- Non-destructive & idempotent: preserves all existing tables, data, orders & policies.
-- DO NOT execute automatically without explicit owner review & approval.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Super Admin (Owner) Layer + Consistent Permission Helpers
--    - Finance Admin: GST settings, invoices, tax rules, expenses, P&L, royalties
--    - General Admin: Storefront CMS, Brand Story, Community, FAQ, Products, Orders
--    - Owner / Super Admin: Full access across both layers
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.super_admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.super_admins ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can check own super admin record" ON public.super_admins;
CREATE POLICY "Users can check own super admin record"
  ON public.super_admins
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.super_admins
    WHERE user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_super_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users WHERE user_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM public.super_admins WHERE user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.is_finance_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.finance_admins WHERE user_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM public.super_admins WHERE user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_finance_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_finance_admin() TO authenticated;

-- ------------------------------------------------------------------------------
-- 2. Storefront CMS Extensions (Brand Story, Separate Community Page, FAQs)
-- ------------------------------------------------------------------------------
ALTER TABLE public.storefront_settings
  ADD COLUMN IF NOT EXISTS brand_story_content jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.storefront_settings
  ADD COLUMN IF NOT EXISTS community_content jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.storefront_settings
  ADD COLUMN IF NOT EXISTS faq_items jsonb NOT NULL DEFAULT '[]'::jsonb;

-- ------------------------------------------------------------------------------
-- 3. Product-Level GST & HSN/SAC Extensions on product_costs
-- ------------------------------------------------------------------------------
ALTER TABLE public.product_costs
  ADD COLUMN IF NOT EXISTS hsn_code text NOT NULL DEFAULT '';

ALTER TABLE public.product_costs
  ADD COLUMN IF NOT EXISTS tax_inclusive boolean NOT NULL DEFAULT true;

ALTER TABLE public.product_costs
  ADD COLUMN IF NOT EXISTS tax_category text NOT NULL DEFAULT '';

-- ------------------------------------------------------------------------------
-- 4. Dedicated Finance & GST Configuration (Strictly Finance Admin / Owner Only)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.finance_settings (
  id text PRIMARY KEY DEFAULT 'default',
  legal_name text NOT NULL DEFAULT '',
  trade_name text NOT NULL DEFAULT 'NINE7EVEN®',
  gstin text NOT NULL DEFAULT '' CHECK (
    gstin = '' OR gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$'
  ),
  pan text NOT NULL DEFAULT '' CHECK (
    pan = '' OR pan ~ '^[A-Z]{5}[0-9]{4}[A-Z]{1}$'
  ),
  registered_address text NOT NULL DEFAULT '',
  registered_state text NOT NULL DEFAULT '',
  registered_state_code text NOT NULL DEFAULT '' CHECK (
    registered_state_code = '' OR registered_state_code ~ '^[0-9]{2}$'
  ),
  invoice_prefix text NOT NULL DEFAULT 'N7' CHECK (length(trim(invoice_prefix)) BETWEEN 1 AND 16),
  financial_year_label text NOT NULL DEFAULT '',
  next_invoice_seq integer NOT NULL DEFAULT 1 CHECK (next_invoice_seq >= 1),
  default_tax_inclusive boolean NOT NULL DEFAULT true,
  default_gst_rate_percent numeric(5, 2) CHECK (
    default_gst_rate_percent IS NULL OR (default_gst_rate_percent >= 0 AND default_gst_rate_percent <= 28)
  ),
  default_hsn_code text NOT NULL DEFAULT '',
  tax_categories jsonb NOT NULL DEFAULT '[]'::jsonb,
  hsn_sac_catalog jsonb NOT NULL DEFAULT '[]'::jsonb,
  shipping_taxable boolean NOT NULL DEFAULT false,
  shipping_sac_code text NOT NULL DEFAULT '',
  shipping_gst_rate_percent numeric(5, 2) NOT NULL DEFAULT 0 CHECK (
    shipping_gst_rate_percent >= 0 AND shipping_gst_rate_percent <= 28
  ),
  standard_shipping_inr integer NOT NULL DEFAULT 0 CHECK (standard_shipping_inr >= 0),
  free_shipping_threshold_inr integer NOT NULL DEFAULT 0 CHECK (free_shipping_threshold_inr >= 0),
  invoice_footer_notes text NOT NULL DEFAULT '',
  updated_by uuid REFERENCES auth.users (id) ON DELETE SET NULL DEFAULT auth.uid(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_finance_settings_updated_at ON public.finance_settings;
CREATE TRIGGER trg_finance_settings_updated_at
  BEFORE UPDATE ON public.finance_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.finance_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Finance admins manage finance settings" ON public.finance_settings;
CREATE POLICY "Finance admins manage finance settings"
  ON public.finance_settings
  FOR ALL
  TO authenticated
  USING (public.is_finance_admin())
  WITH CHECK (public.is_finance_admin());

DROP TRIGGER IF EXISTS trg_audit_finance_settings ON public.finance_settings;
CREATE TRIGGER trg_audit_finance_settings
  AFTER INSERT OR UPDATE OR DELETE ON public.finance_settings
  FOR EACH ROW EXECUTE FUNCTION public.log_financial_mutation();

-- ------------------------------------------------------------------------------
-- 5. Immutable Customer GST Invoices & Credit Notes
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.gst_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number text NOT NULL UNIQUE,
  invoice_type text NOT NULL DEFAULT 'tax_invoice' CHECK (invoice_type IN ('tax_invoice', 'credit_note', 'debit_note')),
  parent_invoice_id uuid REFERENCES public.gst_invoices (id) ON DELETE RESTRICT,
  order_id uuid REFERENCES public.orders (id) ON DELETE SET NULL,
  order_number text NOT NULL DEFAULT '',
  financial_year text NOT NULL DEFAULT '',
  issue_date date NOT NULL DEFAULT current_date,
  seller_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  customer_name text NOT NULL CHECK (length(trim(customer_name)) >= 2),
  customer_email text NOT NULL DEFAULT '',
  customer_gstin text NOT NULL DEFAULT '' CHECK (
    customer_gstin = '' OR customer_gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$'
  ),
  billing_address text NOT NULL DEFAULT '',
  place_of_supply_state text NOT NULL DEFAULT '',
  place_of_supply_code text NOT NULL DEFAULT '',
  supply_type text NOT NULL CHECK (supply_type IN ('intra_state', 'inter_state')),
  pricing_mode text NOT NULL DEFAULT 'tax_inclusive' CHECK (pricing_mode IN ('tax_inclusive', 'tax_exclusive')),
  line_items jsonb NOT NULL DEFAULT '[]'::jsonb,
  shipping_inr numeric(12, 2) NOT NULL DEFAULT 0 CHECK (shipping_inr >= 0),
  shipping_taxable boolean NOT NULL DEFAULT false,
  shipping_sac_code text NOT NULL DEFAULT '',
  shipping_gst_rate_percent numeric(5, 2) NOT NULL DEFAULT 0 CHECK (shipping_gst_rate_percent >= 0 AND shipping_gst_rate_percent <= 28),
  shipping_tax_inr numeric(12, 2) NOT NULL DEFAULT 0 CHECK (shipping_tax_inr >= 0),
  taxable_value_total_inr numeric(12, 2) NOT NULL DEFAULT 0 CHECK (taxable_value_total_inr >= 0),
  cgst_total_inr numeric(12, 2) NOT NULL DEFAULT 0 CHECK (cgst_total_inr >= 0),
  sgst_total_inr numeric(12, 2) NOT NULL DEFAULT 0 CHECK (sgst_total_inr >= 0),
  igst_total_inr numeric(12, 2) NOT NULL DEFAULT 0 CHECK (igst_total_inr >= 0),
  tax_total_inr numeric(12, 2) NOT NULL DEFAULT 0 CHECK (tax_total_inr >= 0),
  discount_total_inr numeric(12, 2) NOT NULL DEFAULT 0 CHECK (discount_total_inr >= 0),
  grand_total_inr numeric(12, 2) NOT NULL DEFAULT 0 CHECK (grand_total_inr >= 0),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'issued', 'credited', 'cancelled')),
  notes text NOT NULL DEFAULT '',
  issued_at timestamptz,
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_gst_invoices_date ON public.gst_invoices (issue_date DESC);
CREATE INDEX IF NOT EXISTS idx_gst_invoices_order ON public.gst_invoices (order_id);

DROP TRIGGER IF EXISTS trg_gst_invoices_updated_at ON public.gst_invoices;
CREATE TRIGGER trg_gst_invoices_updated_at
  BEFORE UPDATE ON public.gst_invoices
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent retroactive tampering with issued invoices (refunds/adjustments must issue a Credit Note row)
CREATE OR REPLACE FUNCTION public.prevent_issued_invoice_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status IN ('issued', 'credited') THEN
      RAISE EXCEPTION 'Issued or credited GST invoices cannot be deleted. Issue a Credit Note instead.';
    END IF;
    RETURN OLD;
  END IF;

  IF OLD.status IN ('issued', 'credited') THEN
    IF NEW.invoice_number IS DISTINCT FROM OLD.invoice_number
      OR NEW.invoice_type IS DISTINCT FROM OLD.invoice_type
      OR NEW.issue_date IS DISTINCT FROM OLD.issue_date
      OR NEW.seller_snapshot IS DISTINCT FROM OLD.seller_snapshot
      OR NEW.line_items IS DISTINCT FROM OLD.line_items
      OR NEW.taxable_value_total_inr IS DISTINCT FROM OLD.taxable_value_total_inr
      OR NEW.cgst_total_inr IS DISTINCT FROM OLD.cgst_total_inr
      OR NEW.sgst_total_inr IS DISTINCT FROM OLD.sgst_total_inr
      OR NEW.igst_total_inr IS DISTINCT FROM OLD.igst_total_inr
      OR NEW.tax_total_inr IS DISTINCT FROM OLD.tax_total_inr
      OR NEW.grand_total_inr IS DISTINCT FROM OLD.grand_total_inr
    THEN
      RAISE EXCEPTION 'Historical invoice snapshot fields are immutable after issuance.';
    END IF;

    IF NEW.status NOT IN ('issued', 'credited', 'cancelled') THEN
      RAISE EXCEPTION 'Cannot revert an issued GST invoice back to draft.';
    END IF;
  END IF;

  IF NEW.status = 'issued' AND OLD.status = 'draft' AND NEW.issued_at IS NULL THEN
    NEW.issued_at = now();
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_issued_gst_invoices ON public.gst_invoices;
CREATE TRIGGER trg_protect_issued_gst_invoices
  BEFORE UPDATE OR DELETE ON public.gst_invoices
  FOR EACH ROW EXECUTE FUNCTION public.prevent_issued_invoice_mutation();

ALTER TABLE public.gst_invoices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Finance admins manage GST invoices" ON public.gst_invoices;
CREATE POLICY "Finance admins manage GST invoices"
  ON public.gst_invoices
  FOR ALL
  TO authenticated
  USING (public.is_finance_admin())
  WITH CHECK (public.is_finance_admin());

DROP TRIGGER IF EXISTS trg_audit_gst_invoices ON public.gst_invoices;
CREATE TRIGGER trg_audit_gst_invoices
  AFTER INSERT OR UPDATE OR DELETE ON public.gst_invoices
  FOR EACH ROW EXECUTE FUNCTION public.log_financial_mutation();

-- Atomic invoice number allocation RPC (strictly Finance Admin / Owner only)
CREATE OR REPLACE FUNCTION public.allocate_next_invoice_number(p_invoice_type text DEFAULT 'tax_invoice')
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prefix text;
  v_fy text;
  v_seq integer;
  v_tag text;
BEGIN
  IF NOT public.is_finance_admin() THEN
    RAISE EXCEPTION 'Unauthorized: Finance admin permission required.';
  END IF;

  INSERT INTO public.finance_settings (id)
  VALUES ('default')
  ON CONFLICT (id) DO NOTHING;

  UPDATE public.finance_settings
  SET next_invoice_seq = next_invoice_seq + 1
  WHERE id = 'default'
  RETURNING invoice_prefix, financial_year_label, next_invoice_seq - 1
  INTO v_prefix, v_fy, v_seq;

  v_tag := CASE
    WHEN p_invoice_type = 'credit_note' THEN 'CN'
    WHEN p_invoice_type = 'debit_note' THEN 'DN'
    ELSE COALESCE(NULLIF(trim(v_prefix), ''), 'N7')
  END;

  IF COALESCE(trim(v_fy), '') <> '' THEN
    RETURN v_tag || '/' || trim(v_fy) || '/' || lpad(v_seq::text, 4, '0');
  END IF;

  RETURN v_tag || '/' || lpad(v_seq::text, 4, '0');
END;
$$;

REVOKE ALL ON FUNCTION public.allocate_next_invoice_number(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.allocate_next_invoice_number(text) TO authenticated;

-- ------------------------------------------------------------------------------
-- 6. Least-Privilege Role Grants
-- ------------------------------------------------------------------------------
GRANT SELECT ON TABLE public.super_admins TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.finance_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.gst_invoices TO authenticated;
