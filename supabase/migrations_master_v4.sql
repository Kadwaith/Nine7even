-- ==============================================================================
-- NINE7EVEN® Master v4 Migration — Order Automation, COD/Online Checkout,
-- Automatic GST Invoicing, Email Delivery Logs & Shipping/Tracking Milestones
-- Non-destructive & additive: safe to run after migrations_master_v3.sql.
-- DO NOT execute automatically without explicit owner review & approval.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Orders Extensions: Customer Link, Payment State, GST Invoice & Shipping
-- ------------------------------------------------------------------------------
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS customer_user_id uuid REFERENCES auth.users (id) ON DELETE SET NULL;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_method text NOT NULL DEFAULT 'demo'
    CHECK (payment_method IN ('cod', 'online', 'demo'));

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'pending'
    CHECK (payment_status IN ('pending', 'cod_pending', 'paid', 'failed', 'refunded'));

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_provider text NOT NULL DEFAULT '';

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_provider_ref text NOT NULL DEFAULT '';

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS paid_at timestamptz;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS gst_invoice_id uuid REFERENCES public.gst_invoices (id) ON DELETE SET NULL;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS shipping_provider text NOT NULL DEFAULT '';

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS tracking_number text NOT NULL DEFAULT '';

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS tracking_url text NOT NULL DEFAULT '';

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS shipment_status text NOT NULL DEFAULT 'unfulfilled'
    CHECK (
      shipment_status IN (
        'unfulfilled',
        'pending_pickup',
        'in_transit',
        'out_for_delivery',
        'delivered',
        'exception',
        'returned',
        'cancelled'
      )
    );

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS shipped_at timestamptz;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivered_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_orders_customer_user ON public.orders (customer_user_id);
CREATE INDEX IF NOT EXISTS idx_orders_tracking_number ON public.orders (tracking_number);
CREATE INDEX IF NOT EXISTS idx_orders_gst_invoice ON public.orders (gst_invoice_id);

-- Authenticated customers can read their own orders and line items; Finance admins can read orders for GST invoicing
DROP POLICY IF EXISTS "Customers can view own orders" ON public.orders;
CREATE POLICY "Customers can view own orders"
  ON public.orders
  FOR SELECT
  TO authenticated
  USING (
    (customer_user_id = (SELECT auth.uid()))
    OR public.is_admin()
    OR public.is_finance_admin()
  );

DROP POLICY IF EXISTS "Customers can view own order items" ON public.order_items;
CREATE POLICY "Customers can view own order items"
  ON public.order_items
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.id = order_items.order_id
        AND (o.customer_user_id = (SELECT auth.uid()) OR public.is_admin() OR public.is_finance_admin())
    )
  );

-- ------------------------------------------------------------------------------
-- 2. Finance Settings & GST Invoice Automation Extensions
-- ------------------------------------------------------------------------------
ALTER TABLE public.finance_settings
  ADD COLUMN IF NOT EXISTS cod_invoice_trigger text NOT NULL DEFAULT 'on_confirm'
    CHECK (cod_invoice_trigger IN ('on_order', 'on_confirm', 'on_dispatch', 'on_delivery'));

ALTER TABLE public.finance_settings
  ADD COLUMN IF NOT EXISTS auto_email_invoice boolean NOT NULL DEFAULT true;

ALTER TABLE public.finance_settings
  ADD COLUMN IF NOT EXISTS support_email text NOT NULL DEFAULT 'hello@nine7even.in';

ALTER TABLE public.finance_settings
  ADD COLUMN IF NOT EXISTS admin_alert_email text NOT NULL DEFAULT '';

ALTER TABLE public.gst_invoices
  ADD COLUMN IF NOT EXISTS email_delivery_status text NOT NULL DEFAULT 'pending'
    CHECK (email_delivery_status IN ('pending', 'sent', 'failed', 'skipped'));

ALTER TABLE public.gst_invoices
  ADD COLUMN IF NOT EXISTS emailed_at timestamptz;

ALTER TABLE public.gst_invoices
  ADD COLUMN IF NOT EXISTS email_retry_count integer NOT NULL DEFAULT 0;

ALTER TABLE public.gst_invoices
  ADD COLUMN IF NOT EXISTS email_last_error text NOT NULL DEFAULT '';

-- Guarantee at most ONE active GST Tax Invoice per order
CREATE UNIQUE INDEX IF NOT EXISTS uniq_gst_tax_invoice_per_order
  ON public.gst_invoices (order_id)
  WHERE invoice_type = 'tax_invoice' AND order_id IS NOT NULL AND status <> 'cancelled';

DROP POLICY IF EXISTS "Customers can view own issued GST invoices" ON public.gst_invoices;
CREATE POLICY "Customers can view own issued GST invoices"
  ON public.gst_invoices
  FOR SELECT
  TO authenticated
  USING (
    status = 'issued'
    AND EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.id = gst_invoices.order_id
        AND o.customer_user_id = (SELECT auth.uid())
    )
  );

-- ------------------------------------------------------------------------------
-- 3. Email Delivery & Idempotent Retry Log
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.email_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES public.orders (id) ON DELETE SET NULL,
  invoice_id uuid REFERENCES public.gst_invoices (id) ON DELETE SET NULL,
  recipient_email text NOT NULL,
  recipient_role text NOT NULL DEFAULT 'customer' CHECK (recipient_role IN ('customer', 'admin')),
  template_key text NOT NULL,
  subject text NOT NULL,
  provider text NOT NULL DEFAULT 'unconfigured',
  provider_message_id text NOT NULL DEFAULT '',
  idempotency_key text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'failed')),
  attempts integer NOT NULL DEFAULT 1 CHECK (attempts >= 1),
  error_message text NOT NULL DEFAULT '',
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_email_logs_order ON public.email_logs (order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_logs_invoice ON public.email_logs (invoice_id);
CREATE INDEX IF NOT EXISTS idx_email_logs_status ON public.email_logs (status, created_at DESC);

DROP TRIGGER IF EXISTS trg_email_logs_updated_at ON public.email_logs;
CREATE TRIGGER trg_email_logs_updated_at
  BEFORE UPDATE ON public.email_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.email_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins and finance admins manage email logs" ON public.email_logs;
CREATE POLICY "Admins and finance admins manage email logs"
  ON public.email_logs
  FOR ALL
  TO authenticated
  USING (public.is_admin() OR public.is_finance_admin())
  WITH CHECK (public.is_admin() OR public.is_finance_admin());

-- ------------------------------------------------------------------------------
-- 4. Shipments & Tracking Events (Provider-Agnostic)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.shipments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES public.orders (id) ON DELETE CASCADE,
  order_number text NOT NULL,
  provider text NOT NULL DEFAULT 'manual',
  provider_shipment_id text NOT NULL DEFAULT '',
  provider_order_id text NOT NULL DEFAULT '',
  courier_name text NOT NULL DEFAULT '',
  awb_code text NOT NULL DEFAULT '',
  label_url text NOT NULL DEFAULT '',
  manifest_url text NOT NULL DEFAULT '',
  tracking_url text NOT NULL DEFAULT '',
  pickup_scheduled_at timestamptz,
  estimated_delivery_date date,
  cod_amount_inr numeric(12, 2) NOT NULL DEFAULT 0 CHECK (cod_amount_inr >= 0),
  cod_remitted boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'draft'
    CHECK (
      status IN (
        'draft',
        'booked',
        'pickup_scheduled',
        'in_transit',
        'out_for_delivery',
        'delivered',
        'exception',
        'rto',
        'cancelled'
      )
    ),
  raw_provider_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_shipments_awb ON public.shipments (awb_code);

DROP TRIGGER IF EXISTS trg_shipments_updated_at ON public.shipments;
CREATE TRIGGER trg_shipments_updated_at
  BEFORE UPDATE ON public.shipments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage shipments" ON public.shipments;
CREATE POLICY "Admins manage shipments"
  ON public.shipments
  FOR ALL
  TO authenticated
  USING (public.is_admin() OR public.is_finance_admin())
  WITH CHECK (public.is_admin() OR public.is_finance_admin());

DROP POLICY IF EXISTS "Customers view own shipments" ON public.shipments;
CREATE POLICY "Customers view own shipments"
  ON public.shipments
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.id = shipments.order_id
        AND o.customer_user_id = auth.uid()
    )
  );

CREATE TABLE IF NOT EXISTS public.shipment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id uuid NOT NULL REFERENCES public.shipments (id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES public.orders (id) ON DELETE CASCADE,
  status_code text NOT NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  location text NOT NULL DEFAULT '',
  occurred_at timestamptz NOT NULL DEFAULT now(),
  source text NOT NULL DEFAULT 'admin' CHECK (source IN ('admin', 'webhook', 'sync')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_shipment_events_order ON public.shipment_events (order_id, occurred_at DESC);

ALTER TABLE public.shipment_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage shipment events" ON public.shipment_events;
CREATE POLICY "Admins manage shipment events"
  ON public.shipment_events
  FOR ALL
  TO authenticated
  USING (public.is_admin() OR public.is_finance_admin())
  WITH CHECK (public.is_admin() OR public.is_finance_admin());

DROP POLICY IF EXISTS "Customers view own shipment events" ON public.shipment_events;
CREATE POLICY "Customers view own shipment events"
  ON public.shipment_events
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.id = shipment_events.order_id
        AND o.customer_user_id = auth.uid()
    )
  );

-- ------------------------------------------------------------------------------
-- 5. Server-Validated Order Placement RPC (COD, Online Pending, Demo Test)
--    Never trusts client-supplied payment_status='paid'.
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
  p_items jsonb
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
  v_variant_id text;
  v_qty integer;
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
    GREATEST(0, p_subtotal_inr),
    GREATEST(0, p_discount_inr),
    GREATEST(0, p_shipping_inr),
    GREATEST(0, p_total_inr),
    NULLIF(trim(COALESCE(p_promo_code, '')), ''),
    COALESCE(NULLIF(trim(p_payment_adapter_id), ''), v_method),
    v_method,
    v_pay_status,
    v_order_status,
    v_is_test
  )
  RETURNING id, orders.created_at INTO v_order_id, v_created_at;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_variant_id := COALESCE(v_item->>'variantId', '');
    v_qty := GREATEST(1, COALESCE((v_item->>'quantity')::integer, 1));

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
      COALESCE(v_item->>'productId', ''),
      v_variant_id,
      COALESCE(v_item->>'productName', 'Garment'),
      COALESCE(v_item->>'size', 'M'),
      COALESCE(v_item->>'colorName', 'Default'),
      GREATEST(0, COALESCE((v_item->>'unitPriceInr')::integer, 0)),
      v_qty
    );

    -- For non-test COD orders, decrement variant inventory immediately when stock exists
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
    GREATEST(0, p_total_inr),
    v_created_at;
END;
$$;

REVOKE ALL ON FUNCTION public.create_storefront_order(
  text, text, text, text, text, text, text, text, text, text, text,
  integer, integer, integer, integer, text, text, text, jsonb
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_storefront_order(
  text, text, text, text, text, text, text, text, text, text, text,
  integer, integer, integer, integer, text, text, text, jsonb
) TO anon, authenticated;

-- ------------------------------------------------------------------------------
-- 6. Safe Public Tracking Lookup RPC (Non-PII Shipment & Payment Milestones)
-- ------------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.lookup_order_status(text, text);

CREATE FUNCTION public.lookup_order_status(p_order_number text, p_email text)
RETURNS TABLE (
  order_number text,
  status text,
  is_test_order boolean,
  total_inr integer,
  city text,
  state text,
  created_at timestamptz,
  payment_method text,
  payment_status text,
  shipping_provider text,
  tracking_number text,
  tracking_url text,
  shipment_status text,
  shipped_at timestamptz,
  delivered_at timestamptz,
  events jsonb
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    o.order_number,
    o.status,
    o.is_test_order,
    o.total_inr,
    o.city,
    o.state,
    o.created_at,
    o.payment_method,
    o.payment_status,
    o.shipping_provider,
    o.tracking_number,
    o.tracking_url,
    o.shipment_status,
    o.shipped_at,
    o.delivered_at,
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'statusCode', se.status_code,
            'title', se.title,
            'description', se.description,
            'location', se.location,
            'occurredAt', se.occurred_at
          )
          ORDER BY se.occurred_at DESC
        )
        FROM public.shipment_events se
        WHERE se.order_id = o.id
      ),
      '[]'::jsonb
    ) AS events
  FROM public.orders o
  WHERE upper(o.order_number) = upper(trim(p_order_number))
    AND lower(o.customer_email) = lower(trim(p_email))
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.lookup_order_status(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lookup_order_status(text, text) TO anon, authenticated;

-- ------------------------------------------------------------------------------
-- 7. Automatic Idempotent Order -> GST Tax Invoice Generator RPC
--    Uses finance_settings as Single Source of Truth + prevents duplicates.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.generate_gst_invoice_for_order(
  p_order_id uuid,
  p_issue_immediately boolean DEFAULT true
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing_id uuid;
  v_order public.orders%ROWTYPE;
  v_fin public.finance_settings%ROWTYPE;
  v_seller jsonb;
  v_supply_type text;
  v_pricing_mode text;
  v_inv_number text;
  v_new_id uuid;
  v_items jsonb := '[]'::jsonb;
  v_rec record;
  v_rate numeric(5, 2);
  v_hsn text;
  v_inclusive boolean;
  v_line_gross numeric(12, 2);
  v_line_discount numeric(12, 2);
  v_line_net numeric(12, 2);
  v_line_taxable numeric(12, 2);
  v_line_tax numeric(12, 2);
  v_cgst numeric(12, 2) := 0;
  v_sgst numeric(12, 2) := 0;
  v_igst numeric(12, 2) := 0;
  v_taxable_sum numeric(12, 2) := 0;
  v_tax_sum numeric(12, 2) := 0;
  v_ship_taxable numeric(12, 2) := 0;
  v_ship_tax numeric(12, 2) := 0;
  v_grand_total numeric(12, 2) := 0;
  v_order_gross integer := 0;
  v_remaining_discount numeric(12, 2);
  v_item_count integer := 0;
  v_idx integer := 0;
BEGIN
  -- Serialize invoice generation for this order
  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order % not found.', p_order_id;
  END IF;

  INSERT INTO public.finance_settings (id) VALUES ('default') ON CONFLICT (id) DO NOTHING;
  SELECT * INTO v_fin FROM public.finance_settings WHERE id = 'default' FOR UPDATE;

  -- Authorization check: service_role, general admin, finance admin, or eligible order owner
  IF COALESCE(auth.role(), '') <> 'service_role'
    AND NOT public.is_admin()
    AND NOT public.is_finance_admin()
    AND NOT (
      v_order.customer_user_id = auth.uid()
      AND NOT v_order.is_test_order
      AND (
        v_order.payment_status = 'paid'
        OR (v_order.payment_method = 'cod' AND v_fin.cod_invoice_trigger = 'on_order')
      )
    )
  THEN
    RAISE EXCEPTION 'Unauthorized: cannot generate GST invoice for this order state.';
  END IF;

  -- Idempotency: return existing non-cancelled tax invoice for this order
  SELECT id INTO v_existing_id
  FROM public.gst_invoices
  WHERE order_id = p_order_id
    AND invoice_type = 'tax_invoice'
    AND status <> 'cancelled'
  LIMIT 1;

  IF v_existing_id IS NOT NULL THEN
    RETURN v_existing_id;
  END IF;

  IF v_fin.default_gst_rate_percent IS NULL THEN
    RAISE EXCEPTION 'Configure Default GST Rate and Seller Profile in Finance -> GST Settings first.';
  END IF;

  v_seller := jsonb_build_object(
    'legalName', COALESCE(NULLIF(v_fin.legal_name, ''), NULLIF(v_fin.trade_name, ''), 'NINE7EVEN'),
    'tradeName', COALESCE(NULLIF(v_fin.trade_name, ''), 'NINE7EVEN®'),
    'gstin', v_fin.gstin,
    'pan', v_fin.pan,
    'registeredAddress', v_fin.registered_address,
    'registeredState', v_fin.registered_state,
    'registeredStateCode', v_fin.registered_state_code
  );

  v_supply_type := CASE
    WHEN lower(trim(v_fin.registered_state)) <> ''
      AND lower(trim(v_fin.registered_state)) = lower(trim(v_order.state))
      THEN 'intra_state'
    ELSE 'inter_state'
  END;

  v_pricing_mode := CASE WHEN v_fin.default_tax_inclusive THEN 'tax_inclusive' ELSE 'tax_exclusive' END;
  v_order_gross := GREATEST(1, COALESCE(v_order.subtotal_inr, 0));
  v_remaining_discount := GREATEST(0, COALESCE(v_order.discount_inr, 0));

  SELECT count(*) INTO v_item_count FROM public.order_items WHERE order_id = p_order_id;

  FOR v_rec IN
    SELECT
      oi.*,
      COALESCE(NULLIF(pc.hsn_code, ''), v_fin.default_hsn_code) AS resolved_hsn,
      COALESCE(pc.gst_rate_percent, v_fin.default_gst_rate_percent) AS resolved_rate,
      COALESCE(pc.tax_inclusive, v_fin.default_tax_inclusive) AS resolved_inclusive
    FROM public.order_items oi
    LEFT JOIN public.product_costs pc ON pc.product_id = oi.product_id
    WHERE oi.order_id = p_order_id
  LOOP
    v_idx := v_idx + 1;
    v_rate := COALESCE(v_rec.resolved_rate, 0);
    v_hsn := COALESCE(v_rec.resolved_hsn, '');
    v_inclusive := COALESCE(v_rec.resolved_inclusive, true);
    v_line_gross := (v_rec.unit_price_inr::numeric * v_rec.quantity::numeric);

    IF v_idx = v_item_count THEN
      v_line_discount := v_remaining_discount;
    ELSE
      v_line_discount := round((v_line_gross / v_order_gross::numeric) * COALESCE(v_order.discount_inr, 0)::numeric, 2);
      v_remaining_discount := GREATEST(0, v_remaining_discount - v_line_discount);
    END IF;

    v_line_net := GREATEST(0, v_line_gross - v_line_discount);

    IF v_inclusive THEN
      v_line_taxable := round(v_line_net / (1 + (v_rate / 100.0)), 2);
      v_line_tax := round(v_line_net - v_line_taxable, 2);
    ELSE
      v_line_taxable := round(v_line_net, 2);
      v_line_tax := round(v_line_taxable * (v_rate / 100.0), 2);
    END IF;

    v_taxable_sum := v_taxable_sum + v_line_taxable;
    v_tax_sum := v_tax_sum + v_line_tax;

    IF v_supply_type = 'intra_state' THEN
      v_cgst := v_cgst + round(v_line_tax / 2.0, 2);
      v_sgst := v_sgst + (v_line_tax - round(v_line_tax / 2.0, 2));
    ELSE
      v_igst := v_igst + v_line_tax;
    END IF;

    v_items := v_items || jsonb_build_array(
      jsonb_build_object(
        'productId', v_rec.product_id,
        'description', v_rec.product_name || ' (' || v_rec.size || ' · ' || v_rec.color_name || ')',
        'hsnSac', v_hsn,
        'qty', v_rec.quantity,
        'unitPriceInr', v_rec.unit_price_inr,
        'discountInr', v_line_discount,
        'gstRatePercent', v_rate,
        'taxInclusive', v_inclusive,
        'taxableValueInr', v_line_taxable,
        'cgstInr', CASE WHEN v_supply_type = 'intra_state' THEN round(v_line_tax / 2.0, 2) ELSE 0 END,
        'sgstInr', CASE WHEN v_supply_type = 'intra_state' THEN (v_line_tax - round(v_line_tax / 2.0, 2)) ELSE 0 END,
        'igstInr', CASE WHEN v_supply_type = 'inter_state' THEN v_line_tax ELSE 0 END,
        'lineTotalInr', v_line_taxable + v_line_tax
      )
    );
  END LOOP;

  -- Shipping GST rule from finance_settings
  IF COALESCE(v_order.shipping_inr, 0) > 0 THEN
    IF v_fin.shipping_taxable AND COALESCE(v_fin.shipping_gst_rate_percent, 0) > 0 THEN
      IF v_fin.default_tax_inclusive THEN
        v_ship_taxable := round(v_order.shipping_inr::numeric / (1 + (v_fin.shipping_gst_rate_percent / 100.0)), 2);
        v_ship_tax := round(v_order.shipping_inr::numeric - v_ship_taxable, 2);
      ELSE
        v_ship_taxable := v_order.shipping_inr::numeric;
        v_ship_tax := round(v_ship_taxable * (v_fin.shipping_gst_rate_percent / 100.0), 2);
      END IF;
    ELSE
      v_ship_taxable := v_order.shipping_inr::numeric;
      v_ship_tax := 0;
    END IF;

    v_taxable_sum := v_taxable_sum + v_ship_taxable;
    v_tax_sum := v_tax_sum + v_ship_tax;
    IF v_supply_type = 'intra_state' THEN
      v_cgst := v_cgst + round(v_ship_tax / 2.0, 2);
      v_sgst := v_sgst + (v_ship_tax - round(v_ship_tax / 2.0, 2));
    ELSE
      v_igst := v_igst + v_ship_tax;
    END IF;
  END IF;

  v_grand_total := round(v_taxable_sum + v_tax_sum, 2);

  -- Allocate FY sequence atomically
  UPDATE public.finance_settings
  SET next_invoice_seq = next_invoice_seq + 1
  WHERE id = 'default';

  v_inv_number := CASE
    WHEN COALESCE(trim(v_fin.financial_year_label), '') <> ''
      THEN COALESCE(NULLIF(trim(v_fin.invoice_prefix), ''), 'N7') || '/' || trim(v_fin.financial_year_label) || '/' || lpad(v_fin.next_invoice_seq::text, 4, '0')
    ELSE COALESCE(NULLIF(trim(v_fin.invoice_prefix), ''), 'N7') || '/' || lpad(v_fin.next_invoice_seq::text, 4, '0')
  END;

  INSERT INTO public.gst_invoices (
    invoice_number,
    invoice_type,
    order_id,
    order_number,
    financial_year,
    issue_date,
    seller_snapshot,
    customer_name,
    customer_email,
    customer_gstin,
    billing_address,
    place_of_supply_state,
    place_of_supply_code,
    supply_type,
    pricing_mode,
    line_items,
    shipping_inr,
    shipping_taxable,
    shipping_sac_code,
    shipping_gst_rate_percent,
    shipping_tax_inr,
    taxable_value_total_inr,
    cgst_total_inr,
    sgst_total_inr,
    igst_total_inr,
    tax_total_inr,
    discount_total_inr,
    grand_total_inr,
    status,
    notes,
    issued_at
  )
  VALUES (
    v_inv_number,
    'tax_invoice',
    p_order_id,
    v_order.order_number,
    v_fin.financial_year_label,
    current_date,
    v_seller,
    v_order.customer_name,
    v_order.customer_email,
    '',
    trim(concat_ws(', ', v_order.address_line1, NULLIF(v_order.address_line2, ''), v_order.city, v_order.state, v_order.postal_code, v_order.country)),
    v_order.state,
    '',
    v_supply_type,
    v_pricing_mode,
    v_items,
    COALESCE(v_order.shipping_inr, 0),
    v_fin.shipping_taxable,
    v_fin.shipping_sac_code,
    v_fin.shipping_gst_rate_percent,
    v_ship_tax,
    v_taxable_sum,
    v_cgst,
    v_sgst,
    v_igst,
    v_tax_sum,
    COALESCE(v_order.discount_inr, 0),
    v_grand_total,
    CASE WHEN p_issue_immediately THEN 'issued' ELSE 'draft' END,
    v_fin.invoice_footer_notes,
    CASE WHEN p_issue_immediately THEN now() ELSE NULL END
  )
  RETURNING id INTO v_new_id;

  UPDATE public.orders
  SET gst_invoice_id = v_new_id
  WHERE id = p_order_id;

  RETURN v_new_id;
END;
$$;

REVOKE ALL ON FUNCTION public.generate_gst_invoice_for_order(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.generate_gst_invoice_for_order(uuid, boolean) TO authenticated;

-- ------------------------------------------------------------------------------
-- 8. Role Grants for New Tables
-- ------------------------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE ON TABLE public.email_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.shipments TO authenticated;
GRANT SELECT, INSERT ON TABLE public.shipment_events TO authenticated;

-- ------------------------------------------------------------------------------
-- 9. Supabase Security Advisor Hardening
-- ------------------------------------------------------------------------------
ALTER FUNCTION public.set_updated_at() SET search_path = public;
ALTER FUNCTION public.prevent_issued_invoice_mutation() SET search_path = public;
REVOKE ALL ON FUNCTION public.guard_community_profile_fields() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.log_financial_mutation() FROM PUBLIC, anon, authenticated;
