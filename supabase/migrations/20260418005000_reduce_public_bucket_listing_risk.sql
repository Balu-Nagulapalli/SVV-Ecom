-- Reduce broad listing access on storage.objects for product-images bucket.
-- This keeps public object delivery (via /object/public) intact, while removing
-- permissive SELECT policies that allow bucket listing through storage.objects.

DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT p.policyname
    FROM pg_policies p
    WHERE p.schemaname = 'storage'
      AND p.tablename = 'objects'
      AND p.cmd = 'SELECT'
      AND (
        COALESCE(p.qual, '') ILIKE '%product-images%'
        OR COALESCE(p.with_check, '') ILIKE '%product-images%'
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', r.policyname);
  END LOOP;
END;
$$;

-- Optional, least-privilege listing policy for admins only.
-- Public users can still fetch known object URLs from the public bucket,
-- but they cannot enumerate objects via storage.objects.
CREATE POLICY "Admins can list product-images objects"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'product-images'
    AND EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.is_admin = TRUE
    )
  );
