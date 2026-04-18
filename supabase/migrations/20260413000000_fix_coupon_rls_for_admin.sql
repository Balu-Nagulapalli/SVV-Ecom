-- Fix RLS policies for coupons to allow authenticated admin users to manage coupons

-- Drop restrictive service_role-only policies
DROP POLICY IF EXISTS "Service role can insert coupons" ON public.coupons;
DROP POLICY IF EXISTS "Service role can update coupons" ON public.coupons;
DROP POLICY IF EXISTS "Service role can delete coupons" ON public.coupons;
DROP POLICY IF EXISTS "Anyone can read coupons" ON public.coupons;

-- Create new policies that allow authenticated users AND service role to manage coupons

-- Policy 1: Anyone can READ coupons (for checkout validation)
CREATE POLICY "Anyone can read coupons"
  ON public.coupons
  FOR SELECT
  USING (true);

-- Policy 2: Authenticated users can INSERT (for admin panel)
CREATE POLICY "Authenticated users can insert coupons"
  ON public.coupons
  FOR INSERT
  WITH CHECK (auth.role() IN ('authenticated', 'service_role'));

-- Policy 3: Authenticated users can UPDATE (for admin panel)
CREATE POLICY "Authenticated users can update coupons"
  ON public.coupons
  FOR UPDATE
  USING (auth.role() IN ('authenticated', 'service_role'))
  WITH CHECK (auth.role() IN ('authenticated', 'service_role'));

-- Policy 4: Authenticated users can DELETE (for admin panel)
CREATE POLICY "Authenticated users can delete coupons"
  ON public.coupons
  FOR DELETE
  USING (auth.role() IN ('authenticated', 'service_role'));
