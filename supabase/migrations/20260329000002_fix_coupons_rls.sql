-- Fix RLS policies for coupons table
-- Drop existing policies
DROP POLICY IF EXISTS "Anyone can view active coupons" ON public.coupons;
DROP POLICY IF EXISTS "Only admins can manage coupons" ON public.coupons;

-- Disable RLS temporarily for easier setup (you can enable it later with better policies)
ALTER TABLE public.coupons DISABLE ROW LEVEL SECURITY;

-- OR if you want to keep RLS, use these simpler policies:
-- ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;

-- CREATE POLICY "Anyone can view active coupons"
--   ON public.coupons
--   FOR SELECT
--   USING (is_active = true);

-- CREATE POLICY "Admins can manage coupons"
--   ON public.coupons
--   FOR ALL
--   USING (auth.jwt() ->> 'role' = 'authenticated')
--   WITH CHECK (auth.jwt() ->> 'role' = 'authenticated');
