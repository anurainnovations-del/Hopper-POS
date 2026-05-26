-- =====================================================
-- Fix inventory_items RLS: allow store staff (not just owners)
-- to SELECT, UPDATE, and INSERT inventory_items.
-- This is required for the "Record Production" (logBatchUsage)
-- flow where kitchen staff increment finished-product stock.
-- =====================================================

-- ── SELECT ──────────────────────────────────────────────────────────
DROP POLICY IF EXISTS "Store owners can view inventory" ON inventory_items;
CREATE POLICY "Store members can view inventory"
ON inventory_items FOR SELECT
USING (
    exists (
        select 1 from stores
        where stores.id = inventory_items.store_id
        and stores.owner_id = auth.uid()
    )
    OR exists (
        select 1 from staffs
        where staffs.store_id = inventory_items.store_id
        and staffs.staff_id = auth.uid()
    )
);

-- ── UPDATE ──────────────────────────────────────────────────────────
DROP POLICY IF EXISTS "Store owners can update inventory" ON inventory_items;
CREATE POLICY "Store members can update inventory"
ON inventory_items FOR UPDATE
USING (
    exists (
        select 1 from stores
        where stores.id = inventory_items.store_id
        and stores.owner_id = auth.uid()
    )
    OR exists (
        select 1 from staffs
        where staffs.store_id = inventory_items.store_id
        and staffs.staff_id = auth.uid()
    )
);

-- ── INSERT ──────────────────────────────────────────────────────────
DROP POLICY IF EXISTS "Store members can insert inventory" ON inventory_items;
CREATE POLICY "Store members can insert inventory"
ON inventory_items FOR INSERT
WITH CHECK (
    exists (
        select 1 from stores
        where stores.id = inventory_items.store_id
        and stores.owner_id = auth.uid()
    )
    OR exists (
        select 1 from staffs
        where staffs.store_id = inventory_items.store_id
        and staffs.staff_id = auth.uid()
    )
);
