-- Enable RLS on coupons table with secure policies

-- First, enable RLS on coupons table
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;

-- Drop all existing policies to start fresh
DROP POLICY IF EXISTS "Admins can manage all coupons" ON public.coupons;
DROP POLICY IF EXISTS "Service role can manage coupons" ON public.coupons;
DROP POLICY IF EXISTS "Only admins can manage coupons" ON public.coupons;
DROP POLICY IF EXISTS "Everyone can view active coupons" ON public.coupons;

-- Policy 1: Allow anyone to READ all coupons (for validation during checkout)
-- Users need to verify coupon codes exist and are valid
CREATE POLICY "Anyone can read coupons"
  ON public.coupons
  FOR SELECT
  USING (true);

-- Policy 2: Allow ONLY authenticated service role to INSERT coupons
-- This is used by admin APIs and Edge Functions with service role key
CREATE POLICY "Service role can insert coupons"
  ON public.coupons
  FOR INSERT
  WITH CHECK (auth.role() = 'service_role');

-- Policy 3: Allow ONLY authenticated service role to UPDATE coupons
CREATE POLICY "Service role can update coupons"
  ON public.coupons
  FOR UPDATE
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- Policy 4: Allow ONLY authenticated service role to DELETE coupons
CREATE POLICY "Service role can delete coupons"
  ON public.coupons
  FOR DELETE
  USING (auth.role() = 'service_role');

