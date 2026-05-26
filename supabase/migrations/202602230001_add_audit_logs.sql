-- ============================================================
-- AUDIT LOGS TABLE
-- Tracks all significant mutations (inventory, orders, staff, etc.)
-- ============================================================

-- Drop if exists to ensure clean schema (safe for fresh migration)
DROP TABLE IF EXISTS audit_logs CASCADE;

CREATE TABLE audit_logs (
    id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    action      TEXT NOT NULL,                          -- e.g. 'CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'LOGOUT'
    table_name  TEXT NOT NULL,                          -- e.g. 'inventory_items', 'orders', 'staffs'
    record_id   TEXT,                                   -- PK of the affected row (nullable for login/logout)
    old_values  JSONB,
    new_values  JSONB,
    user_id     UUID REFERENCES profiles(id) ON DELETE SET NULL,
    store_id    UUID REFERENCES stores(id) ON DELETE SET NULL,
    description TEXT,                                   -- human-readable summary
    created_at  TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Indexes for common query patterns
CREATE INDEX idx_audit_logs_store_created   ON audit_logs (store_id, created_at DESC);
CREATE INDEX idx_audit_logs_table_action    ON audit_logs (table_name, action);
CREATE INDEX idx_audit_logs_user            ON audit_logs (user_id);
CREATE INDEX idx_audit_logs_created         ON audit_logs (created_at DESC);

-- ============================================================
-- RLS POLICIES
-- ============================================================
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Super-admins and admins can read all audit logs
CREATE POLICY "Admins can read all audit logs"
    ON audit_logs FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
              AND profiles.role IN ('SUPER_ADMIN', 'ADMIN')
        )
    );

-- Store staff can read audit logs for their own store
CREATE POLICY "Store staff can read own store audit logs"
    ON audit_logs FOR SELECT
    USING (
        store_id IN (
            SELECT s.store_id FROM staffs s WHERE s.staff_id = auth.uid()
        )
    );

-- Any authenticated user can INSERT audit logs (service-layer will control what gets logged)
CREATE POLICY "Authenticated users can insert audit logs"
    ON audit_logs FOR INSERT
    WITH CHECK (auth.uid() IS NOT NULL);
