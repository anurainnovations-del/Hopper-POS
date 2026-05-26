-- Ensure missing columns exist on products
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS category TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS price NUMERIC(10,2) NOT NULL DEFAULT 0.00;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS is_available BOOLEAN DEFAULT true;

-- Enable RLS for products
ALTER TABLE products ENABLE ROW LEVEL SECURITY;

-- Policy: Store Owners can ALL (Select, Insert, Update, Delete) their products
CREATE POLICY "Store Owners can manage their products"
ON products
USING (
    exists (
        select 1 from stores
        where stores.id = products.store_id
        and stores.owner_id = auth.uid()
    )
)
WITH CHECK (
    exists (
        select 1 from stores
        where stores.id = products.store_id
        and stores.owner_id = auth.uid()
    )
);

-- Policy: Admins can ALL products
CREATE POLICY "Admins can manage all products"
ON products
USING (
    exists (
        select 1 from profiles
        where profiles.id = auth.uid()
        and profiles.role = 'ADMIN'
    )
);

-- Policy: Public/Customers can SELECT available products
CREATE POLICY "Public can view available products"
ON products FOR SELECT
USING (
    is_available = true
);
