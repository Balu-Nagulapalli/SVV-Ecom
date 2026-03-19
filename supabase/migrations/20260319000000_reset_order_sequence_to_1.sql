-- Reset order number sequence so next generated code starts from 1.
-- This migration auto-detects any sequence referenced by public order functions.
DO $$
DECLARE
  seq_name text;
BEGIN
  FOR seq_name IN
    SELECT DISTINCT (regexp_match(pg_get_functiondef(p.oid), $re$nextval\('([^']+)'::regclass\)$re$))[1]
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN ('next_order_code', 'place_order', 'place_order_service')
  LOOP
    IF seq_name IS NOT NULL THEN
      EXECUTE format('SELECT setval(%L::regclass, 1, false);', seq_name);
    END IF;
  END LOOP;
END
$$;
