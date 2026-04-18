-- Add per-product shipment weight in kilograms.
ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS weight NUMERIC(8,3);

-- Backfill existing products with a safe default.
UPDATE public.products
SET weight = 0.5
WHERE weight IS NULL OR weight <= 0;

-- Enforce valid positive values going forward.
ALTER TABLE public.products
ALTER COLUMN weight SET DEFAULT 0.5;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'products_weight_positive'
      AND conrelid = 'public.products'::regclass
  ) THEN
    ALTER TABLE public.products
    ADD CONSTRAINT products_weight_positive CHECK (weight > 0);
  END IF;
END;
$$;
