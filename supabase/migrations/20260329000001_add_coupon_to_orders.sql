-- Add coupon_code column to orders table
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS coupon_code VARCHAR(50) DEFAULT NULL;

-- Add index for coupon tracking
CREATE INDEX IF NOT EXISTS idx_orders_coupon_code ON public.orders(coupon_code);
