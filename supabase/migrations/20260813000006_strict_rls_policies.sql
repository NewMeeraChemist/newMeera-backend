-- Migration 6: Strict Row Level Security (RLS) Policies
-- Target: Supabase Postgres

--------------------------------------------------------------------------------
-- 1. ENABLE ROW LEVEL SECURITY ON ALL TABLES
--------------------------------------------------------------------------------

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.concerns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_concerns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

--------------------------------------------------------------------------------
-- 2. PUBLIC (ANON & AUTHENTICATED) READ-ONLY CATALOG POLICIES
--------------------------------------------------------------------------------

-- Public read categories
DROP POLICY IF EXISTS "Public select categories" ON public.categories;
CREATE POLICY "Public select categories"
ON public.categories
FOR SELECT
TO anon, authenticated
USING (true);

-- Public read brands
DROP POLICY IF EXISTS "Public select brands" ON public.brands;
CREATE POLICY "Public select brands"
ON public.brands
FOR SELECT
TO anon, authenticated
USING (true);

-- Public read health concerns
DROP POLICY IF EXISTS "Public select concerns" ON public.concerns;
CREATE POLICY "Public select concerns"
ON public.concerns
FOR SELECT
TO anon, authenticated
USING (true);

-- Public read active products only (WHERE is_active = true)
DROP POLICY IF EXISTS "Public select active products" ON public.products;
CREATE POLICY "Public select active products"
ON public.products
FOR SELECT
TO anon, authenticated
USING (is_active = true);

-- Public read product images for active products
DROP POLICY IF EXISTS "Public select product images" ON public.product_images;
CREATE POLICY "Public select product images"
ON public.product_images
FOR SELECT
TO anon, authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.products p
        WHERE p.id = product_images.product_id AND p.is_active = true
    )
);

-- Public read product concerns for active products
DROP POLICY IF EXISTS "Public select product concerns" ON public.product_concerns;
CREATE POLICY "Public select product concerns"
ON public.product_concerns
FOR SELECT
TO anon, authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.products p
        WHERE p.id = product_concerns.product_id AND p.is_active = true
    )
);

-- Public read product reviews
DROP POLICY IF EXISTS "Public select product reviews" ON public.reviews;
CREATE POLICY "Public select product reviews"
ON public.reviews
FOR SELECT
TO anon, authenticated
USING (true);

--------------------------------------------------------------------------------
-- 3. CUSTOMER AUTHENTICATED POLICIES (OWNERSHIP ENFORCED VIA auth.uid())
--------------------------------------------------------------------------------

-- Customers: Customer profile
DROP POLICY IF EXISTS "Customer view own profile" ON public.customers;
CREATE POLICY "Customer view own profile"
ON public.customers
FOR SELECT
TO authenticated
USING (auth.uid() = id);

DROP POLICY IF EXISTS "Customer insert own profile" ON public.customers;
CREATE POLICY "Customer insert own profile"
ON public.customers
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Customer update own profile" ON public.customers;
CREATE POLICY "Customer update own profile"
ON public.customers
FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- Addresses: Full CRUD on OWN rows
DROP POLICY IF EXISTS "Customer view own addresses" ON public.addresses;
CREATE POLICY "Customer view own addresses"
ON public.addresses
FOR SELECT
TO authenticated
USING (auth.uid() = customer_id);

DROP POLICY IF EXISTS "Customer insert own addresses" ON public.addresses;
CREATE POLICY "Customer insert own addresses"
ON public.addresses
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = customer_id);

DROP POLICY IF EXISTS "Customer update own addresses" ON public.addresses;
CREATE POLICY "Customer update own addresses"
ON public.addresses
FOR UPDATE
TO authenticated
USING (auth.uid() = customer_id)
WITH CHECK (auth.uid() = customer_id);

DROP POLICY IF EXISTS "Customer delete own addresses" ON public.addresses;
CREATE POLICY "Customer delete own addresses"
ON public.addresses
FOR DELETE
TO authenticated
USING (auth.uid() = customer_id);

-- Prescriptions: Full CRUD on OWN rows
DROP POLICY IF EXISTS "Customer view own prescriptions" ON public.prescriptions;
CREATE POLICY "Customer view own prescriptions"
ON public.prescriptions
FOR SELECT
TO authenticated
USING (auth.uid() = customer_id);

DROP POLICY IF EXISTS "Customer insert own prescriptions" ON public.prescriptions;
CREATE POLICY "Customer insert own prescriptions"
ON public.prescriptions
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = customer_id);

DROP POLICY IF EXISTS "Customer update own prescriptions" ON public.prescriptions;
CREATE POLICY "Customer update own prescriptions"
ON public.prescriptions
FOR UPDATE
TO authenticated
USING (auth.uid() = customer_id)
WITH CHECK (auth.uid() = customer_id);

DROP POLICY IF EXISTS "Customer delete own prescriptions" ON public.prescriptions;
CREATE POLICY "Customer delete own prescriptions"
ON public.prescriptions
FOR DELETE
TO authenticated
USING (auth.uid() = customer_id);

-- Orders: SELECT & INSERT ONLY on OWN rows (Must NEVER be readable or writable by non-owner)
DROP POLICY IF EXISTS "Customer view own orders" ON public.orders;
CREATE POLICY "Customer view own orders"
ON public.orders
FOR SELECT
TO authenticated
USING (auth.uid() = customer_id);

DROP POLICY IF EXISTS "Customer insert own orders" ON public.orders;
CREATE POLICY "Customer insert own orders"
ON public.orders
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = customer_id);

-- Order Items: SELECT & INSERT ONLY on OWN order items
DROP POLICY IF EXISTS "Customer view own order items" ON public.order_items;
CREATE POLICY "Customer view own order items"
ON public.order_items
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.orders o
        WHERE o.id = order_items.order_id AND o.customer_id = auth.uid()
    )
);

DROP POLICY IF EXISTS "Customer insert own order items" ON public.order_items;
CREATE POLICY "Customer insert own order items"
ON public.order_items
FOR INSERT
TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.orders o
        WHERE o.id = order_items.order_id AND o.customer_id = auth.uid()
    )
);

-- Reviews: INSERT on OWN reviews (SELECT is public above)
DROP POLICY IF EXISTS "Customer insert own reviews" ON public.reviews;
CREATE POLICY "Customer insert own reviews"
ON public.reviews
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = customer_id);

--------------------------------------------------------------------------------
-- 4. ADMIN USERS & AUDIT LOGS (NO PUBLIC OR CUSTOMER ACCESS AT ALL)
--------------------------------------------------------------------------------
-- Note: admin_users and audit_logs have RLS enabled with NO policies created
-- for anon or authenticated roles. Access is ONLY granted via Supabase Service Role Key.
-- Every other unlisted operation (e.g. DELETE on orders, UPDATE on order_items) is
-- denied by default under Postgres RLS rules.
