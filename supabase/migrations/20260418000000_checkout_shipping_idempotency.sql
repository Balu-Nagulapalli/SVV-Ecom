-- Checkout and shipping idempotency for order_id-based retries.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS order_id UUID,
  ADD COLUMN IF NOT EXISTS cart_total NUMERIC,
  ADD COLUMN IF NOT EXISTS delivery_fee NUMERIC DEFAULT 0,
  ADD COLUMN IF NOT EXISTS discount_amount NUMERIC DEFAULT 0,
  ADD COLUMN IF NOT EXISTS final_total NUMERIC,
  ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS courier_name TEXT DEFAULT 'Delhivery',
  ADD COLUMN IF NOT EXISTS tracking_id TEXT,
  ADD COLUMN IF NOT EXISTS shipping_status TEXT DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS shipment_requested_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS shipment_created_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS shipment_response JSONB;

UPDATE public.orders
SET order_id = COALESCE(order_id, gen_random_uuid())
WHERE order_id IS NULL;

ALTER TABLE public.orders
  ALTER COLUMN order_id SET DEFAULT gen_random_uuid(),
  ALTER COLUMN order_id SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'unique_order_id'
      AND conrelid = 'public.orders'::regclass
  ) THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT unique_order_id UNIQUE (order_id);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.shipment_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL UNIQUE REFERENCES public.orders(order_id) ON DELETE CASCADE,
  payment_method TEXT NOT NULL DEFAULT 'Prepaid',
  status TEXT NOT NULL DEFAULT 'processing',
  tracking_id TEXT,
  response JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP FUNCTION IF EXISTS public.place_order_service(UUID, TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, JSONB) CASCADE;
DROP FUNCTION IF EXISTS public.place_order_service(UUID, UUID, TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, TEXT, NUMERIC, NUMERIC, NUMERIC, NUMERIC, TEXT, JSONB) CASCADE;

CREATE FUNCTION public.place_order_service(
  p_order_id UUID,
  p_user_id UUID,
  p_customer_name TEXT,
  p_customer_email TEXT,
  p_customer_phone TEXT,
  p_shipping_address JSONB,
  p_payment_id TEXT,
  p_payment_order_id TEXT DEFAULT NULL,
  p_payment_method TEXT DEFAULT NULL,
  p_payment_status TEXT DEFAULT NULL,
  p_cart_total NUMERIC DEFAULT NULL,
  p_delivery_fee NUMERIC DEFAULT NULL,
  p_discount_amount NUMERIC DEFAULT NULL,
  p_final_total NUMERIC DEFAULT NULL,
  p_coupon_code TEXT DEFAULT NULL,
  p_items JSONB DEFAULT NULL
)
RETURNS TABLE (id UUID, order_code TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_order_id UUID;
  v_order_code TEXT;
  v_total NUMERIC;
  v_item JSONB;
  v_product_id UUID;
  v_product_name TEXT;
  v_qty INT;
  v_price NUMERIC;
  v_existing RECORD;
  v_effective_order_id UUID := COALESCE(p_order_id, gen_random_uuid());
  v_effective_cart_total NUMERIC := COALESCE(p_cart_total, 0);
  v_effective_delivery_fee NUMERIC := COALESCE(p_delivery_fee, 0);
  v_effective_discount NUMERIC := COALESCE(p_discount_amount, 0);
  v_effective_final_total NUMERIC := COALESCE(p_final_total, COALESCE(p_cart_total, 0) + COALESCE(p_delivery_fee, 0) - COALESCE(p_discount_amount, 0));
  v_effective_payment_method TEXT := COALESCE(p_payment_method, CASE WHEN p_payment_id = 'COD' THEN 'COD' ELSE 'Razorpay' END);
  v_effective_payment_status TEXT := COALESCE(p_payment_status, CASE WHEN p_payment_id = 'COD' THEN 'pending' ELSE 'paid' END);
BEGIN
  SELECT id, order_code INTO v_existing
  FROM public.orders
  WHERE orders.order_id = v_effective_order_id
  LIMIT 1;

  IF FOUND THEN
    RETURN QUERY SELECT v_existing.id, v_existing.order_code;
    RETURN;
  END IF;

  v_order_code := public.next_order_code();
  v_total := COALESCE(v_effective_cart_total, 0);

  IF p_items IS NOT NULL AND jsonb_typeof(p_items) = 'array' THEN
    IF v_total = 0 THEN
      FOR v_item IN SELECT jsonb_array_elements(p_items) LOOP
        v_product_id := NULLIF(v_item->>'product_id', '')::UUID;
        v_qty := COALESCE(NULLIF(v_item->>'quantity', '')::INT, 1);
        SELECT products.price INTO v_price FROM public.products WHERE products.id = v_product_id;
        v_total := v_total + (COALESCE(v_price, 0) * v_qty);
      END LOOP;
      v_effective_cart_total := v_total;
    END IF;
  END IF;

  INSERT INTO public.orders (
    order_id,
    user_id,
    order_code,
    customer_name,
    customer_phone,
    customer_email,
    total,
    cart_total,
    delivery_fee,
    discount_amount,
    final_total,
    status,
    payment_method,
    payment_id,
    payment_order_id,
    payment_status,
    shipping_address,
    courier_name,
    shipping_status,
    tracking_id,
    shipment_requested_at,
    shipment_created_at,
    created_at,
    updated_at,
    coupon_code
  )
  VALUES (
    v_effective_order_id,
    p_user_id,
    v_order_code,
    p_customer_name,
    p_customer_phone,
    p_customer_email,
    v_effective_final_total,
    v_effective_cart_total,
    v_effective_delivery_fee,
    v_effective_discount,
    v_effective_final_total,
    CASE WHEN v_effective_payment_method = 'COD' THEN 'pending' ELSE 'paid' END,
    v_effective_payment_method,
    p_payment_id,
    p_payment_order_id,
    v_effective_payment_status,
    p_shipping_address,
    'Delhivery',
    'pending',
    NULL,
    NULL,
    NULL,
    NOW(),
    NOW(),
    p_coupon_code
  )
  RETURNING id, order_code INTO v_order_id, v_order_code;

  IF p_items IS NOT NULL AND jsonb_typeof(p_items) = 'array' THEN
    FOR v_item IN SELECT jsonb_array_elements(p_items) LOOP
      v_product_id := NULLIF(v_item->>'product_id', '')::UUID;
      v_qty := COALESCE(NULLIF(v_item->>'quantity', '')::INT, 1);
      SELECT products.name, products.price INTO v_product_name, v_price FROM public.products WHERE products.id = v_product_id;

      INSERT INTO public.order_items (order_id, product_id, product_name, quantity, price, selected_size, created_at)
      VALUES (
        v_order_id,
        v_product_id,
        COALESCE(v_product_name, 'Unknown'),
        v_qty,
        COALESCE(v_price, 0),
        v_item->>'size',
        NOW()
      );

      UPDATE public.products
      SET stock = GREATEST(0, public.products.stock - v_qty)
      WHERE public.products.id = v_product_id;
    END LOOP;
  END IF;

  RETURN QUERY SELECT v_order_id, v_order_code;
END $$;
