-- Create order_code sequence
CREATE SEQUENCE IF NOT EXISTS public.order_code_seq START 1;

-- Drop all existing overloads of these functions
DROP FUNCTION IF EXISTS public.place_order() CASCADE;
DROP FUNCTION IF EXISTS public.place_order(text) CASCADE;
DROP FUNCTION IF EXISTS public.place_order(text, text) CASCADE;
DROP FUNCTION IF EXISTS public.place_order(text, text, text) CASCADE;
DROP FUNCTION IF EXISTS public.place_order(text, text, text, jsonb) CASCADE;
DROP FUNCTION IF EXISTS public.place_order(text, text, text, jsonb, text) CASCADE;
DROP FUNCTION IF EXISTS public.place_order(text, text, text, jsonb, text, jsonb) CASCADE;
DROP FUNCTION IF EXISTS public.place_order(text, text, text, jsonb, text, jsonb, text) CASCADE;
DROP FUNCTION IF EXISTS public.place_order(uuid, text, text, text, jsonb, text, text) CASCADE;

DROP FUNCTION IF EXISTS public.place_order_service() CASCADE;
DROP FUNCTION IF EXISTS public.place_order_service(uuid, text, text, text, jsonb, text) CASCADE;
DROP FUNCTION IF EXISTS public.place_order_service(uuid, text, text, text, jsonb, text, text) CASCADE;
DROP FUNCTION IF EXISTS public.place_order_service(uuid, text, text, text, jsonb, text, text, jsonb) CASCADE;

-- ✅ Function: next_order_code() - generates unique order codes
CREATE OR REPLACE FUNCTION public.next_order_code()
RETURNS TEXT AS $$
BEGIN
  RETURN 'ORD' || LPAD(nextval('public.order_code_seq')::TEXT, 8, '0');
END;
$$ LANGUAGE plpgsql STABLE;

-- ✅ Function: place_order() - for authenticated users (COD checkout)
CREATE OR REPLACE FUNCTION public.place_order(
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_items JSONB,
  p_payment_id TEXT,
  p_shipping_address JSONB,
  p_coupon_code TEXT DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  order_code TEXT
) AS $$
DECLARE
  v_order_id UUID;
  v_user_id UUID;
  v_order_code TEXT;
  v_total DECIMAL;
  v_item JSONB;
  v_product_id UUID;
  v_product_name TEXT;
  v_product_price DECIMAL;
  v_quantity INT;
  v_selected_size TEXT;
  v_coupon_discount DECIMAL := 0;
BEGIN
  -- Get current authenticated user
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Generate order code
  v_order_code := public.next_order_code();

  -- Calculate coupon discount if applicable
  IF p_coupon_code IS NOT NULL THEN
    SELECT COALESCE(discount_percent, 0) INTO v_coupon_discount
    FROM public.coupons
    WHERE code = p_coupon_code AND is_active = true;
  END IF;

  -- Calculate total from items
  v_total := 0;
  FOR v_item IN SELECT jsonb_array_elements(p_items)
  LOOP
    v_product_id := (v_item->>'product_id')::UUID;
    v_quantity := (v_item->>'quantity')::INT;
    v_selected_size := v_item->>'size';

    -- Get product details
    SELECT name, price INTO v_product_name, v_product_price
    FROM public.products
    WHERE id = v_product_id;

    -- Add to total
    v_total := v_total + (v_product_price * v_quantity);
  END LOOP;

  -- Apply coupon discount
  IF v_coupon_discount > 0 THEN
    v_total := v_total * (1 - v_coupon_discount / 100);
  END IF;

  -- Create order
  INSERT INTO public.orders (
    id,
    user_id,
    order_code,
    customer_name,
    customer_phone,
    customer_email,
    total,
    status,
    payment_method,
    payment_id,
    shipping_address,
    coupon_code,
    created_at,
    updated_at
  ) VALUES (
    gen_random_uuid(),
    v_user_id,
    v_order_code,
    p_customer_name,
    p_customer_phone,
    (SELECT email FROM profiles WHERE id = v_user_id LIMIT 1),
    v_total,
    'pending',
    'COD',
    p_payment_id,
    p_shipping_address,
    p_coupon_code,
    NOW(),
    NOW()
  ) RETURNING orders.id INTO v_order_id;

  -- Create order items
  FOR v_item IN SELECT jsonb_array_elements(p_items)
  LOOP
    v_product_id := (v_item->>'product_id')::UUID;
    v_quantity := (v_item->>'quantity')::INT;
    v_selected_size := v_item->>'size';

    -- Get product details
    SELECT name, price INTO v_product_name, v_product_price
    FROM public.products
    WHERE id = v_product_id;

    INSERT INTO public.order_items (
      order_id,
      product_id,
      product_name,
      quantity,
      price,
      selected_size,
      created_at
    ) VALUES (
      v_order_id,
      v_product_id,
      v_product_name,
      v_quantity,
      v_product_price,
      v_selected_size,
      NOW()
    );
  END LOOP;

  -- Return order details
  RETURN QUERY SELECT v_order_id, v_order_code;
END;
$$ LANGUAGE plpgsql SECURITY INVOKER;

-- ✅ Function: place_order_service() - for guest checkout via service role (called from Edge Function)
CREATE OR REPLACE FUNCTION public.place_order_service(
  p_user_id UUID,
  p_customer_name TEXT,
  p_customer_email TEXT,
  p_customer_phone TEXT,
  p_shipping_address JSONB,
  p_payment_id TEXT,
  p_payment_order_id TEXT DEFAULT NULL,
  p_items JSONB DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  order_code TEXT
) AS $$
DECLARE
  v_order_id UUID;
  v_order_code TEXT;
  v_total DECIMAL;
  v_item JSONB;
  v_product_id UUID;
  v_product_name TEXT;
  v_product_price DECIMAL;
  v_quantity INT;
  v_selected_size TEXT;
BEGIN
  -- Generate order code
  v_order_code := public.next_order_code();

  -- Calculate total from items
  v_total := 0;
  IF p_items IS NOT NULL THEN
    FOR v_item IN SELECT jsonb_array_elements(p_items)
    LOOP
      v_product_id := (v_item->>'product_id')::UUID;
      v_quantity := (v_item->>'quantity')::INT;

      -- Get product details
      SELECT name, price INTO v_product_name, v_product_price
      FROM public.products
      WHERE id = v_product_id;

      -- Add to total
      v_total := v_total + (v_product_price * v_quantity);
    END LOOP;
  END IF;

  -- Create order
  INSERT INTO public.orders (
    id,
    user_id,
    order_code,
    customer_name,
    customer_phone,
    customer_email,
    total,
    status,
    payment_method,
    payment_id,
    payment_order_id,
    shipping_address,
    created_at,
    updated_at
  ) VALUES (
    gen_random_uuid(),
    p_user_id,
    v_order_code,
    p_customer_name,
    p_customer_phone,
    p_customer_email,
    v_total,
    'pending',
    CASE WHEN p_payment_id = 'COD' THEN 'COD' ELSE 'Razorpay' END,
    p_payment_id,
    p_payment_order_id,
    p_shipping_address,
    NOW(),
    NOW()
  ) RETURNING orders.id INTO v_order_id;

  -- Create order items
  IF p_items IS NOT NULL THEN
    FOR v_item IN SELECT jsonb_array_elements(p_items)
    LOOP
      v_product_id := (v_item->>'product_id')::UUID;
      v_quantity := (v_item->>'quantity')::INT;
      v_selected_size := v_item->>'size';

      -- Get product details
      SELECT name, price INTO v_product_name, v_product_price
      FROM public.products
      WHERE id = v_product_id;

      INSERT INTO public.order_items (
        order_id,
        product_id,
        product_name,
        quantity,
        price,
        selected_size,
        created_at
      ) VALUES (
        v_order_id,
        v_product_id,
        v_product_name,
        v_quantity,
        v_product_price,
        v_selected_size,
        NOW()
      );
    END LOOP;
  END IF;

  -- Return order details
  RETURN QUERY SELECT v_order_id, v_order_code;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function created successfully
