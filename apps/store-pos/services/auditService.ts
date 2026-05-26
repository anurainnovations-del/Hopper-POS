import { createAuditLogAPI } from '@hopper/api';
import type { CreateAuditLogInput, AuditLog } from '@hopper/types';
import type { ApiResult } from '@hopper/api';
import { supabase } from '@/utils/supabase/client';

const auditAPI = createAuditLogAPI(supabase);

/**
 * Log an audit event. Fire-and-forget — does not throw on failure.
 */
export async function logAudit(input: CreateAuditLogInput): Promise<void> {
    try {
        if (!input.user_id) {
            const { data: { session } } = await supabase.auth.getSession();
            if (session?.user) {
                input.user_id = session.user.id;
            }
        }
        await auditAPI.create(input);
    } catch (e) {
        console.error('[AuditLog] Failed to write audit log:', e);
    }
}

/**
 * Fetch audit logs with optional filters
 */
export async function fetchAuditLogs(filters?: {
    storeId?: string;
    tableName?: string;
    action?: string;
    userId?: string;
    from?: string;
    to?: string;
    limit?: number;
    offset?: number;
}): Promise<ApiResult<AuditLog[]>> {
    return auditAPI.getAll(filters);
}
