-- ==============================================================================
-- NINE7EVEN® Master v5 Migration — Customer Address Book, Separate Billing &
-- Delivery Order Snapshots, Gift Wrapping, Contact Inquiries & Server-Side Total
-- Validation
-- Strictly additive & non-destructive. Safe to run after migrations_master_v4.sql.
-- DO NOT execute automatically without explicit owner review & approval.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Storefront Settings: Configurable Gift Wrapping
-- ------------------------------------------------------------------------------
ALTER TABLE public.storefront_settings
  ADD COLUMN IF NOT EXISTS gift_wrap_enabled boolean NOT NULL DEFAULT true;

ALTER TABLE public.storefront_settings
  ADD COLUMN IF NOT EXISTS gift_wrap_fee_inr integer NOT NULL DEFAULT 0
    CHECK (gift_wrap_fee_inr >= 0);

-- ------------------------------------------------------------------------------
-- 2. Customer Address Book (Strictly Owned by auth.uid())
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.customer_addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  label text NOT NULL DEFAULT 'Home' CHECK (label IN ('Home', 'Office', 'Family', 'Other')),
  recipient_name text NOT NULL,
  recipient_phone text NOT NULL,
  address_line1 text NOT NULL,
  address_line2 text,
  city text NOT NULL,
  state text NOT NULL,
  postal_code text NOT NULL,
  country text NOT NULL DEFAULT 'India',
  is_default_billing boolean NOT NULL DEFAULT false,
  is_default_delivery boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_customer_addresses_user
  ON public.customer_addresses (user_id, created_at);

ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Customers view own saved addresses" ON public.customer_addresses;
CREATE POLICY "Customers view own saved addresses"
  ON public.customer_addresses
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Customers insert own saved addresses" ON public.customer_addresses;
CREATE POLICY "Customers insert own saved addresses"
  ON public.customer_addresses
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Customers update own saved addresses" ON public.customer_addresses;
CREATE POLICY "Customers update own saved addresses"
  ON public.customer_addresses
  FOR UPDATE
  TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Customers delete own saved addresses" ON public.customer_addresses;
CREATE POLICY "Customers delete own saved addresses"
  ON public.customer_addresses
  FOR DELETE
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.customer_addresses TO authenticated;

-- ------------------------------------------------------------------------------
-- 3. Contact Inquiries Table (Write-Only Public, Read-Only Admin)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.contact_inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.contact_inquiries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can submit contact inquiry" ON public.contact_inquiries;
CREATE POLICY "Anyone can submit contact inquiry"
  ON public.contact_inquiries
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (char_length(trim(name)) >= 2 AND char_length(trim(message)) >= 10);

DROP POLICY IF EXISTS "Admins manage contact inquiries" ON public.contact_inquiries;
CREATE POLICY "Admins manage contact inquiries"
  ON public.contact_inquiries
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

GRANT INSERT ON TABLE public.contact_inquiries TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON TABLE public.contact_inquiries TO authenticated;

-- ------------------------------------------------------------------------------
-- 4. Orders Extensions: Separate Billing/Delivery Snapshots & Gift Wrapping
-- ------------------------------------------------------------------------------
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS same_as_billing boolean NOT NULL DEFAULT true;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS billing_address jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS shipping_address jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS gift_wrap boolean NOT NULL DEFAULT false;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS gift_wrap_fee_inr integer NOT NULL DEFAULT 0;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS gift_message text;

-- ------------------------------------------------------------------------------
-- 5. Server-Validated Order Creation RPC (v5 with Billing/Delivery + Gift Wrap)
--    Recomputes item prices, discounts, shipping & gift wrap fees server-side
--    against DB catalog and storefront_settings whenever DB products exist.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_storefront_order(
  p_order_number text,
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text,
  p_address_line1 text,
  p_address_line2 text,
  p_city text,
  p_state text,
  p_postal_code text,
  p_country text,
  p_notes text,
  p_subtotal_inr integer,
  p_discount_inr integer,
  p_shipping_inr integer,
  p_total_inr integer,
  p_promo_code text,
  p_payment_method text,
  p_payment_adapter_id text,
  p_items jsonb,
  p_same_as_billing boolean DEFAULT true,
  p_billing_address jsonb DEFAULT '{}'::jsonb,
  p_shipping_address jsonb DEFAULT '{}'::jsonb,
  p_gift_wrap boolean DEFAULT false,
  p_gift_wrap_fee_inr integer DEFAULT 0,
  p_gift_message text DEFAULT ''
)
RETURNS TABLE (
  order_id uuid,
  order_number text,
  status text,
  payment_method text,
  payment_status text,
  is_test_order boolean,
  total_inr integer,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_method text;
  v_pay_status text;
  v_is_test boolean;
  v_order_status text;
  v_order_id uuid;
  v_created_at timestamptz;
  v_item jsonb;
  v_product_id text;
  v_variant_id text;
  v_qty integer;
  v_db_price integer;
  v_db_stock integer;
  v_unit_price integer;
  v_calc_subtotal integer := 0;
  v_settings public.storefront_settings%ROWTYPE;
  v_promo text;
  v_discount_pct integer := 0;
  v_calc_discount integer := 0;
  v_after_discount integer := 0;
  v_calc_shipping integer := 0;
  v_calc_gift_fee integer := 0;
  v_calc_total integer := 0;
BEGIN
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Cannot place an empty order.';
  END IF;

  v_method := CASE
    WHEN p_payment_method IN ('cod', 'online', 'demo') THEN p_payment_method
    ELSE 'demo'
  END;

  v_is_test := (v_method = 'demo');
  v_pay_status := CASE
    WHEN v_method = 'cod' THEN 'cod_pending'
    ELSE 'pending'
  END;
  v_order_status := CASE
    WHEN v_method = 'cod' THEN 'confirmed'
    ELSE 'pending'
  END;

  SELECT * INTO v_settings FROM public.storefront_settings WHERE id = 'default' LIMIT 1;

  -- Compute authoritative subtotal server-side
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_product_id := COALESCE(v_item->>'productId', '');
    v_variant_id := COALESCE(v_item->>'variantId', '');
    v_qty := GREATEST(1, COALESCE((v_item->>'quantity')::integer, 1));

    SELECT price_inr INTO v_db_price
    FROM public.products
    WHERE id = v_product_id AND is_available = true;

    IF FOUND AND v_db_price IS NOT NULL THEN
      v_unit_price := v_db_price;
    ELSE
      IF NOT v_is_test AND EXISTS (SELECT 1 FROM public.products LIMIT 1) THEN
        RAISE EXCEPTION 'Product % is unavailable.', v_product_id;
      END IF;
      v_unit_price := GREATEST(0, COALESCE((v_item->>'unitPriceInr')::integer, 0));
    END IF;

    IF NOT v_is_test AND v_variant_id <> '' THEN
      SELECT stock_quantity INTO v_db_stock
      FROM public.product_variants
      WHERE id = v_variant_id;
      IF FOUND AND v_db_stock < v_qty THEN
        RAISE EXCEPTION 'Insufficient inventory for variant %.', v_variant_id;
      END IF;
    END IF;

    v_calc_subtotal := v_calc_subtotal + (v_unit_price * v_qty);
  END LOOP;

  -- Compute promo discount server-side
  v_promo := upper(trim(COALESCE(p_promo_code, '')));
  IF v_promo <> '' THEN
    IF v_settings.promo_banner_enabled AND upper(trim(COALESCE(v_settings.promo_banner_code, ''))) = v_promo THEN
      v_discount_pct := LEAST(90, GREATEST(0, COALESCE(v_settings.promo_banner_discount_percent, 0)));
    ELSIF v_is_test AND v_promo = 'NINE10' THEN
      v_discount_pct := 10;
    ELSIF v_is_test AND v_promo = 'DROP09' THEN
      v_discount_pct := 15;
    END IF;
  END IF;

  v_calc_discount := round((v_calc_subtotal * v_discount_pct) / 100.0)::integer;
  v_after_discount := GREATEST(0, v_calc_subtotal - v_calc_discount);

  -- Authoritative shipping + gift wrapping computation
  IF v_after_discount > 0 AND COALESCE(v_settings.free_shipping_threshold_inr, 1999) > 0
     AND v_after_discount < v_settings.free_shipping_threshold_inr THEN
    v_calc_shipping := GREATEST(0, COALESCE(v_settings.standard_shipping_inr, 149));
  ELSE
    v_calc_shipping := 0;
  END IF;

  IF COALESCE(p_gift_wrap, false) AND COALESCE(v_settings.gift_wrap_enabled, true) THEN
    v_calc_gift_fee := GREATEST(0, COALESCE(v_settings.gift_wrap_fee_inr, 0));
  ELSE
    v_calc_gift_fee := 0;
  END IF;

  v_calc_total := v_after_discount + v_calc_shipping + v_calc_gift_fee;

  INSERT INTO public.orders (
    order_number,
    customer_user_id,
    customer_name,
    customer_email,
    customer_phone,
    address_line1,
    address_line2,
    city,
    state,
    postal_code,
    country,
    notes,
    same_as_billing,
    billing_address,
    shipping_address,
    gift_wrap,
    gift_wrap_fee_inr,
    gift_message,
    subtotal_inr,
    discount_inr,
    shipping_inr,
    total_inr,
    promo_code,
    payment_adapter_id,
    payment_method,
    payment_status,
    status,
    is_test_order
  )
  VALUES (
    trim(p_order_number),
    auth.uid(),
    trim(p_customer_name),
    lower(trim(p_customer_email)),
    trim(p_customer_phone),
    trim(p_address_line1),
    NULLIF(trim(COALESCE(p_address_line2, '')), ''),
    trim(p_city),
    trim(p_state),
    trim(p_postal_code),
    COALESCE(NULLIF(trim(p_country), ''), 'India'),
    NULLIF(trim(COALESCE(p_notes, '')), ''),
    COALESCE(p_same_as_billing, true),
    COALESCE(p_billing_address, '{}'::jsonb),
    COALESCE(p_shipping_address, '{}'::jsonb),
    COALESCE(p_gift_wrap, false),
    v_calc_gift_fee,
    NULLIF(trim(COALESCE(p_gift_message, '')), ''),
    v_calc_subtotal,
    v_calc_discount,
    v_calc_shipping,
    v_calc_total,
    NULLIF(v_promo, ''),
    COALESCE(NULLIF(trim(p_payment_adapter_id), ''), v_method),
    v_method,
    v_pay_status,
    v_order_status,
    v_is_test
  )
  RETURNING id, orders.created_at INTO v_order_id, v_created_at;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_product_id := COALESCE(v_item->>'productId', '');
    v_variant_id := COALESCE(v_item->>'variantId', '');
    v_qty := GREATEST(1, COALESCE((v_item->>'quantity')::integer, 1));

    SELECT price_inr INTO v_db_price FROM public.products WHERE id = v_product_id;
    IF FOUND AND v_db_price IS NOT NULL THEN
      v_unit_price := v_db_price;
    ELSE
      v_unit_price := GREATEST(0, COALESCE((v_item->>'unitPriceInr')::integer, 0));
    END IF;

    INSERT INTO public.order_items (
      order_id,
      product_id,
      variant_id,
      product_name,
      size,
      color_name,
      unit_price_inr,
      quantity
    )
    VALUES (
      v_order_id,
      v_product_id,
      v_variant_id,
      COALESCE(v_item->>'productName', 'Garment'),
      COALESCE(v_item->>'size', 'M'),
      COALESCE(v_item->>'colorName', 'Default'),
      v_unit_price,
      v_qty
    );

    IF NOT v_is_test AND v_method = 'cod' AND v_variant_id <> '' THEN
      UPDATE public.product_variants
      SET stock_quantity = GREATEST(0, stock_quantity - v_qty)
      WHERE id = v_variant_id;
    END IF;
  END LOOP;

  RETURN QUERY
  SELECT
    v_order_id,
    trim(p_order_number),
    v_order_status,
    v_method,
    v_pay_status,
    v_is_test,
    v_calc_total,
    v_created_at;
END;
$$;

REVOKE ALL ON FUNCTION public.create_storefront_order(
  text, text, text, text, text, text, text, text, text, text, text,
  integer, integer, integer, integer, text, text, text, jsonb,
  boolean, jsonb, jsonb, boolean, integer, text
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_storefront_order(
  text, text, text, text, text, text, text, text, text, text, text,
  integer, integer, integer, integer, text, text, text, jsonb,
  boolean, jsonb, jsonb, boolean, integer, text
) TO anon, authenticated;
