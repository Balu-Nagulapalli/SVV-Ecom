-- Fix COD path: place_order must persist product_name and selected_size in order_items

DROP FUNCTION IF EXISTS public.place_order(TEXT, TEXT, TEXT, JSONB, TEXT, JSONB, TEXT);

CREATE FUNCTION public.place_order(
  p_customer_name TEXT,
  p_customer_email TEXT,
  p_customer_phone TEXT,
  p_shipping_address JSONB,
  p_payment_id TEXT,
  p_items JSONB,
  p_coupon_code TEXT DEFAULT NULL
)
RETURNS TABLE (id UUID, order_code TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID;
  v_order_id UUID;
  v_order_code TEXT;
  v_total NUMERIC;
  v_item JSONB;
  v_product_id UUID;
  v_product_name TEXT;
  v_qty INT;
  v_price NUMERIC;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'User not authenticated';
  END IF;

  v_order_code := public.next_order_code();
  v_total := 0;

  FOR v_item IN SELECT jsonb_array_elements(p_items) LOOP
    v_product_id := (v_item->>'product_id')::UUID;
    v_qty := (v_item->>'quantity')::INT;
    SELECT products.price INTO v_price FROM products WHERE products.id = v_product_id;
    v_total := v_total + (COALESCE(v_price, 0) * v_qty);
  END LOOP;

  INSERT INTO orders (user_id, order_code, customer_name, customer_phone, customer_email, total, status, payment_method, payment_id, shipping_address, coupon_code, created_at, updated_at)
  VALUES (v_user_id, v_order_code, p_customer_name, p_customer_phone, p_customer_email, v_total, 'pending', 'COD', p_payment_id, p_shipping_address, p_coupon_code, NOW(), NOW())
  RETURNING orders.id INTO v_order_id;

  FOR v_item IN SELECT jsonb_array_elements(p_items) LOOP
    v_product_id := (v_item->>'product_id')::UUID;
    v_qty := (v_item->>'quantity')::INT;
    SELECT products.name, products.price INTO v_product_name, v_price FROM products WHERE products.id = v_product_id;

    INSERT INTO order_items (order_id, product_id, product_name, quantity, price, selected_size, created_at)
    VALUES (
      v_order_id,
      v_product_id,
      COALESCE(v_product_name, 'Unknown'),
      v_qty,
      COALESCE(v_price, 0),
      v_item->>'size',
      NOW()
    );

    UPDATE products SET stock = GREATEST(0, products.stock - v_qty) WHERE products.id = v_product_id;
  END LOOP;

  RETURN QUERY SELECT v_order_id, v_order_code;
END $$;

-- Safety backfill for any existing null product_name rows (including recent COD orders)
UPDATE order_items
SET product_name = p.name
FROM products p
WHERE order_items.product_id = p.id
  AND order_items.product_name IS NULL;
