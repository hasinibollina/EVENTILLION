-- Add scope for improvement column to reviews table
ALTER TABLE public.reviews
ADD COLUMN IF NOT EXISTS improvement_scope TEXT;
