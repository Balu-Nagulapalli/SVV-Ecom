-- Hardening migration for Supabase Security Advisor warnings:
-- 1) Replace permissive RLS policies that use unconditional TRUE checks.
-- 2) Set explicit search_path on sensitive functions to avoid mutable search_path warnings.

-- =============================
-- orders RLS hardening
-- =============================
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own orders" ON public.orders;
DROP POLICY IF EXISTS "Service role can insert orders" ON public.orders;
DROP POLICY IF EXISTS "Service role can update orders" ON public.orders;

CREATE POLICY "Users and admins can view orders"
  ON public.orders
  FOR SELECT
  USING (
    auth.role() = 'service_role'
    OR user_id = auth.uid()
    OR (
      auth.uid() IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = auth.uid()
          AND p.is_admin = TRUE
      )
    )
  );

CREATE POLICY "Service role can insert orders"
  ON public.orders
  FOR INSERT
  TO service_role
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role can update orders"
  ON public.orders
  FOR UPDATE
  TO service_role
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- =============================
-- order_items RLS hardening
-- =============================
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view order items" ON public.order_items;
DROP POLICY IF EXISTS "Users can view order items for their orders" ON public.order_items;
DROP POLICY IF EXISTS "Service role can insert order items" ON public.order_items;

CREATE POLICY "Users and admins can view order items"
  ON public.order_items
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.id = public.order_items.order_id
        AND (
          auth.role() = 'service_role'
          OR o.user_id = auth.uid()
          OR (
            auth.uid() IS NOT NULL
            AND EXISTS (
              SELECT 1
              FROM public.profiles p
              WHERE p.id = auth.uid()
                AND p.is_admin = TRUE
            )
          )
        )
    )
  );

CREATE POLICY "Service role can insert order items"
  ON public.order_items
  FOR INSERT
  TO service_role
  WITH CHECK (auth.role() = 'service_role');

-- =============================
-- contacts RLS hardening
-- =============================
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow anyone to insert contact messages" ON public.contacts;
DROP POLICY IF EXISTS "Allow authenticated users to view contacts" ON public.contacts;
DROP POLICY IF EXISTS "Allow authenticated users to update contacts" ON public.contacts;
DROP POLICY IF EXISTS "Allow authenticated users to delete contacts" ON public.contacts;

CREATE POLICY "Public can insert contact messages"
  ON public.contacts
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (auth.role() IN ('anon', 'authenticated'));

CREATE POLICY "Admins can view contacts"
  ON public.contacts
  FOR SELECT
  USING (
    auth.role() = 'service_role'
    OR (
      auth.uid() IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = auth.uid()
          AND p.is_admin = TRUE
      )
    )
  );

CREATE POLICY "Admins can update contacts"
  ON public.contacts
  FOR UPDATE
  USING (
    auth.role() = 'service_role'
    OR (
      auth.uid() IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = auth.uid()
          AND p.is_admin = TRUE
      )
    )
  )
  WITH CHECK (
    auth.role() = 'service_role'
    OR (
      auth.uid() IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = auth.uid()
          AND p.is_admin = TRUE
      )
    )
  );

CREATE POLICY "Admins can delete contacts"
  ON public.contacts
  FOR DELETE
  USING (
    auth.role() = 'service_role'
    OR (
      auth.uid() IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = auth.uid()
          AND p.is_admin = TRUE
      )
    )
  );

-- =============================
-- Function search_path hardening
-- =============================
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT
      n.nspname AS schema_name,
      p.proname AS function_name,
      pg_catalog.oidvectortypes(p.proargtypes) AS arg_types
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname IN ('public', 'auth')
      AND p.proname IN (
        'handle_new_user',
        'place_order',
        'place_order_service',
        'admin_update_order_status',
        'next_order_code'
      )
  LOOP
    EXECUTE format(
      'ALTER FUNCTION %I.%I(%s) SET search_path = public, auth, extensions, pg_temp',
      r.schema_name,
      r.function_name,
      r.arg_types
    );
  END LOOP;
END;
$$;
