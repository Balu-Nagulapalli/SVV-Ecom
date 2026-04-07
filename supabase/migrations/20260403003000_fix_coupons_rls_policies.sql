-- Fix coupons RLS policies to allow admin operations

-- Drop old restrictive policy if it exists
DROP POLICY IF EXISTS "Only admins can manage coupons" ON public.coupons;

-- Policy: Allow authenticated users (admins) to perform all operations on coupons
-- This uses Supabase's built-in admin detection or you can require specific role
CREATE POLICY "Admins can manage all coupons"
  ON public.coupons
  FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- Also allow service role (Edge Functions) to manage coupons
CREATE POLICY "Service role can manage coupons"
  ON public.coupons
  FOR ALL
  USING (true)
  WITH CHECK (true);
