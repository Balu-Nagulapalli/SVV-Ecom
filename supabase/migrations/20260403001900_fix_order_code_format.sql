-- Fix: Update order code format from ORD to SVVF and set sequence to continue from 000057

-- Drop the sequence if it exists and recreate it starting at 58
DROP SEQUENCE IF EXISTS public.order_code_seq CASCADE;
CREATE SEQUENCE public.order_code_seq START 58;

-- Update the next_order_code function to use SVVF format with 6 digits
DROP FUNCTION IF EXISTS public.next_order_code() CASCADE;

CREATE FUNCTION public.next_order_code()
RETURNS TEXT AS $$
BEGIN
  RETURN 'SVVF-' || LPAD(nextval('public.order_code_seq')::TEXT, 6, '0');
END;
$$ LANGUAGE plpgsql STABLE;
