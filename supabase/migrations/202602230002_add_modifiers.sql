-- ============================================================
-- PRODUCT ADD-ONS / MODIFIERS
-- Global modifier groups managed by admin, attached per product
-- ============================================================

-- Modifier Groups (e.g., "Size", "Add-ons", "Packaging")
CREATE TABLE IF NOT EXISTS modifier_groups (
    id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name            TEXT NOT NULL,
    description     TEXT,
    required        BOOLEAN DEFAULT false,     -- must the customer pick at least one?
    max_selections  INT DEFAULT 1,             -- 1 = radio, >1 = multi-select
    created_at      TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Individual modifiers within a group
CREATE TABLE IF NOT EXISTS modifiers (
    id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    group_id        UUID NOT NULL REFERENCES modifier_groups(id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    price_delta     NUMERIC DEFAULT 0,         -- additional cost (can be 0)
    is_available    BOOLEAN DEFAULT true,
    sort_order      INT DEFAULT 0,
    created_at      TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE INDEX idx_modifiers_group ON modifiers (group_id, sort_order);

-- Link modifier groups to products (many-to-many)
CREATE TABLE IF NOT EXISTS product_modifier_groups (
    product_id  BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    group_id    UUID NOT NULL REFERENCES modifier_groups(id) ON DELETE CASCADE,
    PRIMARY KEY (product_id, group_id)
);

-- Modifiers selected on each order item
CREATE TABLE IF NOT EXISTS order_item_modifiers (
    id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    order_item_id   UUID NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
    modifier_id     UUID NOT NULL REFERENCES modifiers(id),
    price_at_time   NUMERIC NOT NULL           -- snapshot of price_delta at order time
);

CREATE INDEX idx_order_item_modifiers_item ON order_item_modifiers (order_item_id);

-- ============================================================
-- RLS POLICIES
-- ============================================================
ALTER TABLE modifier_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE modifiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_modifier_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_item_modifiers ENABLE ROW LEVEL SECURITY;

-- Admins can do everything on modifier tables
CREATE POLICY "Admins manage modifier_groups"
    ON modifier_groups FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
              AND profiles.role IN ('SUPER_ADMIN', 'ADMIN')
        )
    );

CREATE POLICY "Admins manage modifiers"
    ON modifiers FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
              AND profiles.role IN ('SUPER_ADMIN', 'ADMIN')
        )
    );

CREATE POLICY "Admins manage product_modifier_groups"
    ON product_modifier_groups FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
              AND profiles.role IN ('SUPER_ADMIN', 'ADMIN')
        )
    );

-- Store staff can read modifier-related tables
CREATE POLICY "Authenticated users read modifier_groups"
    ON modifier_groups FOR SELECT
    USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users read modifiers"
    ON modifiers FOR SELECT
    USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users read product_modifier_groups"
    ON product_modifier_groups FOR SELECT
    USING (auth.uid() IS NOT NULL);

-- Order item modifiers: same policies as order_items
CREATE POLICY "Authenticated users insert order_item_modifiers"
    ON order_item_modifiers FOR INSERT
    WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users read order_item_modifiers"
    ON order_item_modifiers FOR SELECT
    USING (auth.uid() IS NOT NULL);
