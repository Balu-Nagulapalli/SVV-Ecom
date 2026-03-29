-- Insert test coupons directly for testing
INSERT INTO public.coupons (
  code, 
  discount_type, 
  discount_value, 
  max_uses, 
  uses_count, 
  min_order_value, 
  valid_from, 
  valid_until, 
  is_active
) 
VALUES 
(
  'WELCOME10',
  'percentage',
  10,
  1000,
  0,
  0,
  NOW(),
  NOW() + INTERVAL '1 month',
  true
),
(
  'SAVE100',
  'fixed',
  100,
  50,
  0,
  1000,
  NOW(),
  NOW() + INTERVAL '3 months',
  true
);
