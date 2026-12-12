-- ==============================================================================
-- NINE7EVEN® Ecommerce — Supabase Schema, RLS Policies & Storage Setup
-- Run this script in the Supabase SQL Editor (Dashboard -> SQL Editor -> New Query)
-- ==============================================================================

-- 1. Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Admin allowlist table (used by RLS policies via is_admin())
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

-- Security-definer helper so RLS policies can check admin membership safely
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE user_id = auth.uid()
  );
$$;

DROP POLICY IF EXISTS "Users can check own admin record" ON public.admin_users;
CREATE POLICY "Users can check own admin record"
  ON public.admin_users
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- 3. Collections
CREATE TABLE IF NOT EXISTS public.collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  image_url text NOT NULL DEFAULT '',
  is_visible boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view visible collections" ON public.collections;
CREATE POLICY "Public can view visible collections"
  ON public.collections
  FOR SELECT
  TO anon, authenticated
  USING (is_visible = true OR public.is_admin());

DROP POLICY IF EXISTS "Admins can manage collections" ON public.collections;
CREATE POLICY "Admins can manage collections"
  ON public.collections
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 4. Products
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  fit_and_size text,
  fabric_and_care text,
  price_inr integer NOT NULL CHECK (price_inr >= 0),
  compare_at_price_inr integer CHECK (compare_at_price_inr IS NULL OR compare_at_price_inr >= 0),
  collection_id uuid REFERENCES public.collections (id) ON DELETE SET NULL,
  category text NOT NULL DEFAULT 'T-Shirts',
  images text[] NOT NULL DEFAULT '{}',
  is_featured boolean NOT NULL DEFAULT false,
  is_new_arrival boolean NOT NULL DEFAULT false,
  is_best_seller boolean NOT NULL DEFAULT false,
  is_available boolean NOT NULL DEFAULT true,
  is_sample boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view available products" ON public.products;
CREATE POLICY "Public can view available products"
  ON public.products
  FOR SELECT
  TO anon, authenticated
  USING (is_available = true OR public.is_admin());

DROP POLICY IF EXISTS "Admins can manage products" ON public.products;
CREATE POLICY "Admins can manage products"
  ON public.products
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 5. Product Variants (Sizes, Colors & Stock)
CREATE TABLE IF NOT EXISTS public.product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products (id) ON DELETE CASCADE,
  sku text NOT NULL UNIQUE,
  size text NOT NULL,
  color_name text NOT NULL,
  color_hex text NOT NULL DEFAULT '#0A0A0A',
  stock_quantity integer NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view variants of available products" ON public.product_variants;
CREATE POLICY "Public can view variants of available products"
  ON public.product_variants
  FOR SELECT
  TO anon, authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_variants.product_id AND p.is_available = true
    )
  );

DROP POLICY IF EXISTS "Admins can manage product variants" ON public.product_variants;
CREATE POLICY "Admins can manage product variants"
  ON public.product_variants
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 6. Orders & Order Items
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  customer_phone text NOT NULL,
  address_line1 text NOT NULL,
  address_line2 text,
  city text NOT NULL,
  state text NOT NULL,
  postal_code text NOT NULL,
  country text NOT NULL DEFAULT 'India',
  notes text,
  subtotal_inr integer NOT NULL CHECK (subtotal_inr >= 0),
  discount_inr integer NOT NULL DEFAULT 0 CHECK (discount_inr >= 0),
  shipping_inr integer NOT NULL DEFAULT 0 CHECK (shipping_inr >= 0),
  total_inr integer NOT NULL CHECK (total_inr >= 0),
  promo_code text,
  payment_adapter_id text NOT NULL DEFAULT 'demo-test',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled')),
  is_test_order boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- Public checkout can insert test orders; customer PII cannot be listed publicly
DROP POLICY IF EXISTS "Public can create test checkout orders" ON public.orders;
CREATE POLICY "Public can create test checkout orders"
  ON public.orders
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (is_test_order = true AND status = 'pending');

DROP POLICY IF EXISTS "Admins can view and manage orders" ON public.orders;
CREATE POLICY "Admins can view and manage orders"
  ON public.orders
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders (id) ON DELETE CASCADE,
  product_id text NOT NULL,
  variant_id text NOT NULL,
  product_name text NOT NULL,
  size text NOT NULL,
  color_name text NOT NULL,
  unit_price_inr integer NOT NULL CHECK (unit_price_inr >= 0),
  quantity integer NOT NULL CHECK (quantity >= 1)
);

ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_valid_test_order(p_order_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.orders o
    WHERE o.id = p_order_id AND o.is_test_order = true
  );
$$;

DROP POLICY IF EXISTS "Public can insert order items for test orders" ON public.order_items;
CREATE POLICY "Public can insert order items for test orders"
  ON public.order_items
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (public.is_valid_test_order(order_id));

DROP POLICY IF EXISTS "Admins can view and manage order items" ON public.order_items;
CREATE POLICY "Admins can view and manage order items"
  ON public.order_items
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Safe order-status lookup RPC for Track Order page (never exposes other customers' orders)
CREATE OR REPLACE FUNCTION public.lookup_order_status(p_order_number text, p_email text)
RETURNS TABLE (
  order_number text,
  status text,
  is_test_order boolean,
  total_inr integer,
  city text,
  state text,
  created_at timestamptz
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
    o.created_at
  FROM public.orders o
  WHERE upper(o.order_number) = upper(trim(p_order_number))
    AND lower(o.customer_email) = lower(trim(p_email))
  LIMIT 1;
$$;

-- 7. Updated-at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_collections_updated_at ON public.collections;
CREATE TRIGGER trg_collections_updated_at
  BEFORE UPDATE ON public.collections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_variants_updated_at ON public.product_variants;
CREATE TRIGGER trg_variants_updated_at
  BEFORE UPDATE ON public.product_variants
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_orders_updated_at ON public.orders;
CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 8. Storage bucket for product images
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public can view product images" ON storage.objects;
CREATE POLICY "Public can view product images"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "Admins can upload product images" ON storage.objects;
CREATE POLICY "Admins can upload product images"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'product-images' AND public.is_admin());

DROP POLICY IF EXISTS "Admins can update or delete product images" ON storage.objects;
CREATE POLICY "Admins can update or delete product images"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'product-images' AND public.is_admin());

-- 9. Least-Privilege Role Grants (Required alongside RLS)
GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT ON TABLE public.admin_users TO authenticated;

GRANT SELECT ON TABLE public.collections TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.collections TO authenticated;

GRANT SELECT ON TABLE public.products TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.products TO authenticated;

GRANT SELECT ON TABLE public.product_variants TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.product_variants TO authenticated;

GRANT INSERT ON TABLE public.orders TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.orders TO authenticated;

GRANT INSERT ON TABLE public.order_items TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.order_items TO authenticated;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

REVOKE ALL ON FUNCTION public.is_valid_test_order(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_valid_test_order(uuid) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.lookup_order_status(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lookup_order_status(text, text) TO anon, authenticated;

-- ==============================================================================
-- POST-SETUP STEP (Run manually after creating your admin user in Auth -> Users):
--
-- INSERT INTO public.admin_users (user_id, email)
-- VALUES ('<YOUR_AUTH_USER_UUID>', 'owner@yourdomain.com');
-- ==============================================================================
