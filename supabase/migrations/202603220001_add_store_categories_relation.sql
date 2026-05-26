-- Migration: Change store category relationship from 1:N to M:N

-- 1. Create junction table
CREATE TABLE IF NOT EXISTS public.store_category_relations (
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    category_id bigint NOT NULL REFERENCES public.store_categories(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    PRIMARY KEY (store_id, category_id)
);

-- 2. Enable RLS
ALTER TABLE public.store_category_relations ENABLE ROW LEVEL SECURITY;

-- 3. Add RLS Policies
CREATE POLICY "Public can view store category relations" 
    ON public.store_category_relations 
    FOR SELECT 
    USING (true);

CREATE POLICY "Authenticated users can manage store category relations" 
    ON public.store_category_relations 
    FOR ALL 
    TO authenticated 
    USING (true) 
    WITH CHECK (true);

-- 4. Migrate existing data
INSERT INTO public.store_category_relations (store_id, category_id)
SELECT id, category_id
FROM public.stores
WHERE category_id IS NOT NULL
ON CONFLICT DO NOTHING;

-- 5. Drop old column
ALTER TABLE public.stores DROP COLUMN IF EXISTS category_id;
