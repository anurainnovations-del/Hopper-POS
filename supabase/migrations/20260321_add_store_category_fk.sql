-- Migration: Add category_id to stores with FK to store_categories
-- store_categories table already exists, we just need to add category_id to stores

ALTER TABLE public.stores
  ADD COLUMN IF NOT EXISTS category_id bigint NULL,
  ADD CONSTRAINT stores_category_id_fkey
    FOREIGN KEY (category_id)
    REFERENCES public.store_categories (id)
    ON DELETE SET NULL;

-- Index for fast lookups by category
CREATE INDEX IF NOT EXISTS idx_stores_category_id ON public.stores (category_id);
