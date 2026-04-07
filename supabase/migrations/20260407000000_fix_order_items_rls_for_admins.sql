-- Fix RLS policy for order_items to allow admins to view all order items

-- First, check if profiles table has is_admin column, if not add it
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS is_admin BOOLEAN DEFAULT FALSE;

-- Drop the old restrictive policy
DROP POLICY IF EXISTS "Users can view order items for their orders" ON public.order_items;

-- Create new policy that allows:
-- 1. Users to view their own order items
-- 2. Admins to view all order items
-- 3. Guest orders (user_id IS NULL) to be viewable by anyone
CREATE POLICY "Users can view order items"
  ON public.order_items FOR SELECT
  USING (
    order_id IN (
      SELECT id FROM public.orders 
      WHERE auth.uid() = user_id 
        OR user_id IS NULL
        OR (
          SELECT is_admin FROM public.profiles 
          WHERE id = auth.uid()
        ) = TRUE
    )
  );
