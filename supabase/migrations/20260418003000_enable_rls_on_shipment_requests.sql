-- Enable RLS on shipment_requests to satisfy security advisor checks.
-- Access should be backend-only via service role.

ALTER TABLE public.shipment_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role can manage shipment requests" ON public.shipment_requests;

CREATE POLICY "Service role can manage shipment requests"
  ON public.shipment_requests
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');
