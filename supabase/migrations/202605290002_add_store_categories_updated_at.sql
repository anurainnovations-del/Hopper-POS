-- Add updated_at column to store_categories table if it does not exist
ALTER TABLE public.store_categories
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL;
