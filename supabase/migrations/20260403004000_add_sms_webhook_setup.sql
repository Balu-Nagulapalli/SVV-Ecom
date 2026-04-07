-- Create webhook trigger for sending SMS on order status change
CREATE TABLE IF NOT EXISTS public.webhooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event TEXT NOT NULL,
  enabled BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW()
);

-- This migration assumes you'll set up webhooks via Supabase dashboard
-- For now, SMS notifications will be triggered by:
-- 1. Admin manually sending SMS via OrderSuccess page
-- 2. Or via scheduled edge function

-- Add SMS template ID to environment variables (you'll set this in Supabase)
-- MSG91_ORDER_SMS_TEMPLATE_ID=your_template_id_here
