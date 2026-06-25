-- Scope raw_ingredients, modifier_groups, and product_categories to individual stores.
-- Existing rows (if any) will have NULL store_id — they remain visible until reassigned.

ALTER TABLE public.raw_ingredients
    ADD COLUMN IF NOT EXISTS store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE;

ALTER TABLE public.modifier_groups
    ADD COLUMN IF NOT EXISTS store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE;

ALTER TABLE public.product_categories
    ADD COLUMN IF NOT EXISTS store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_raw_ingredients_store_id     ON public.raw_ingredients(store_id);
CREATE INDEX IF NOT EXISTS idx_modifier_groups_store_id     ON public.modifier_groups(store_id);
CREATE INDEX IF NOT EXISTS idx_product_categories_store_id  ON public.product_categories(store_id);
