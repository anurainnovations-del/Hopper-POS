-- Enable RLS on orders if not already
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- Policy for Store Owners to view orders of their stores
CREATE POLICY "Store Owners can view their store orders"
ON orders FOR SELECT
USING (
    exists (
        select 1 from stores
        where stores.id = orders.store_id
        and stores.owner_id = auth.uid()
    )
);

-- Policy for Store Staff (if table exists)
-- CREATE POLICY "Store Staff can view their store orders" ...

-- Policy for Admins (Global access)
CREATE POLICY "Admins can view all orders"
ON orders FOR SELECT
USING (
    exists (
        select 1 from profiles
        where profiles.id = auth.uid()
        and profiles.role = 'ADMIN'
    )
);

-- Also need to allow access to order_items?
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Store Owners can view order items"
ON order_items FOR SELECT
USING (
    exists (
        select 1 from orders
        join stores on orders.store_id = stores.id
        where orders.id = order_items.order_id
        and stores.owner_id = auth.uid()
    )
);

CREATE POLICY "Admins can view all order items"
ON order_items FOR SELECT
USING (
    exists (
        select 1 from profiles
        where profiles.id = auth.uid()
        and profiles.role = 'ADMIN'
    )
);
