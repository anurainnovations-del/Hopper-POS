-- Migration: Add category_id to stores with FK to store_categories

CREATE TABLE IF NOT EXISTS public.store_categories (
    id BIGSERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS
ALTER TABLE public.store_categories ENABLE ROW LEVEL SECURITY;

-- Add RLS Policies
DROP POLICY IF EXISTS "Public can view store categories" ON public.store_categories;
CREATE POLICY "Public can view store categories" 
    ON public.store_categories 
    FOR SELECT 
    USING (true);

DROP POLICY IF EXISTS "Authenticated users can manage store categories" ON public.store_categories;
CREATE POLICY "Authenticated users can manage store categories" 
    ON public.store_categories 
    FOR ALL 
    TO authenticated 
    USING (true) 
    WITH CHECK (true);

-- store_categories table now exists, we can add category_id to stores

ALTER TABLE public.stores
  ADD COLUMN IF NOT EXISTS category_id bigint NULL,
  ADD CONSTRAINT stores_category_id_fkey
    FOREIGN KEY (category_id)
    REFERENCES public.store_categories (id)
    ON DELETE SET NULL;

-- Index for fast lookups by category
CREATE INDEX IF NOT EXISTS idx_stores_category_id ON public.stores (category_id);
