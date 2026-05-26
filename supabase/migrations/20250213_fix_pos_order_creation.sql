-- =====================================================
-- Fix POS Order Creation - RLS + order_items.product_id type
-- Run this in your Supabase SQL Editor
-- =====================================================

-- =====================================================
-- 1. FIX: order_items.product_id UUID -> BIGINT
-- The products table now uses bigint IDs but order_items
-- still references product_id as UUID.
-- =====================================================

-- Drop the old foreign key constraint if it exists
ALTER TABLE order_items
  DROP CONSTRAINT IF EXISTS order_items_product_id_fkey;

-- Change column type from uuid to bigint
ALTER TABLE order_items
  ALTER COLUMN product_id TYPE bigint USING product_id::text::bigint;

-- Re-add the foreign key constraint
ALTER TABLE order_items
  ADD CONSTRAINT order_items_product_id_fkey
  FOREIGN KEY (product_id) REFERENCES products(id);

-- =====================================================
-- 2. FIX: Add INSERT policies for store owners
-- Store owners need to create orders and order items
-- for POS (walk-in) transactions.
-- =====================================================

-- Orders: Allow store owners to INSERT orders for their store
DROP POLICY IF EXISTS "Store owners can create orders" ON orders;
CREATE POLICY "Store owners can create orders"
ON orders FOR INSERT
WITH CHECK (
    exists (
        select 1 from stores
        where stores.id = orders.store_id
        and stores.owner_id = auth.uid()
    )
);

-- Order Items: Allow store owners to INSERT order items
DROP POLICY IF EXISTS "Store owners can create order items" ON order_items;
CREATE POLICY "Store owners can create order items"
ON order_items FOR INSERT
WITH CHECK (
    exists (
        select 1 from orders
        join stores on orders.store_id = stores.id
        where orders.id = order_items.order_id
        and stores.owner_id = auth.uid()
    )
);

-- =====================================================
-- 3. FIX: Allow store owners to UPDATE inventory
-- POS orders decrement stock after placing an order.
-- =====================================================

DROP POLICY IF EXISTS "Store owners can update inventory" ON inventory_items;
CREATE POLICY "Store owners can update inventory"
ON inventory_items FOR UPDATE
USING (
    exists (
        select 1 from stores
        where stores.id = inventory_items.store_id
        and stores.owner_id = auth.uid()
    )
);

-- Allow store owners to SELECT inventory (for stock check)
DROP POLICY IF EXISTS "Store owners can view inventory" ON inventory_items;
CREATE POLICY "Store owners can view inventory"
ON inventory_items FOR SELECT
USING (
    exists (
        select 1 from stores
        where stores.id = inventory_items.store_id
        and stores.owner_id = auth.uid()
    )
);
