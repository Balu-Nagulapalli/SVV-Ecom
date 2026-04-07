-- Backfill product_name in order_items for old orders
UPDATE order_items 
SET product_name = p.name
FROM products p
WHERE order_items.product_id = p.id 
  AND order_items.product_name IS NULL;
