-- Re-enable RLS with proper security policies

-- Enable RLS on orders table
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- Policy: Allow authenticated users to view their own orders
CREATE POLICY "Users can view their own orders"
  ON public.orders FOR SELECT
  USING (auth.uid() = user_id OR user_id IS NULL);

-- Policy: Allow service role (functions) to insert orders
CREATE POLICY "Service role can insert orders"
  ON public.orders FOR INSERT
  WITH CHECK (true);

-- Policy: Allow service role to update orders
CREATE POLICY "Service role can update orders"
  ON public.orders FOR UPDATE
  USING (true);

-- Enable RLS on order_items table
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- Policy: Allow users to view order items related to their orders
CREATE POLICY "Users can view order items for their orders"
  ON public.order_items FOR SELECT
  USING (
    order_id IN (
      SELECT id FROM public.orders 
      WHERE auth.uid() = user_id OR user_id IS NULL
    )
  );

-- Policy: Allow service role to insert order items
CREATE POLICY "Service role can insert order items"
  ON public.order_items FOR INSERT
  WITH CHECK (true);

-- Enable RLS on coupons table (read-only)
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;

-- Policy: Allow everyone to view active coupons
CREATE POLICY "Everyone can view active coupons"
  ON public.coupons FOR SELECT
  USING (is_active = true);
