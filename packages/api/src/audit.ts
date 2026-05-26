import type { SupabaseClient } from '@supabase/supabase-js';
import type { AuditLog, CreateAuditLogInput } from '@hopper/types';
import { handleError, type ApiResult } from './utils';

export interface AuditLogFilters {
    storeId?: string;
    tableName?: string;
    action?: string;
    userId?: string;
    from?: string;   // ISO date
    to?: string;     // ISO date
    limit?: number;
    offset?: number;
}

/**
 * Audit Log API operations
 */
export function createAuditLogAPI(supabase: SupabaseClient) {
    return {
        /**
         * Insert a new audit log entry
         */
        async create(input: CreateAuditLogInput): Promise<ApiResult<AuditLog>> {
            try {
                const { data, error } = await supabase
                    .from('audit_logs')
                    .insert({
                        action: input.action,
                        table_name: input.table_name,
                        record_id: input.record_id ?? null,
                        old_values: input.old_values ?? null,
                        new_values: input.new_values ?? null,
                        user_id: input.user_id ?? null,
                        store_id: input.store_id ?? null,
                        description: input.description ?? null,
                    })
                    .select()
                    .single();

                if (error) throw error;
                return { success: true, data: data as AuditLog };
            } catch (error) {
                const apiError = handleError(error);
                return { success: false, error: apiError.message };
            }
        },

        /**
         * Get audit logs with optional filters, ordered by most recent first
         */
        async getAll(filters?: AuditLogFilters): Promise<ApiResult<AuditLog[]>> {
            try {
                let query = supabase
                    .from('audit_logs')
                    .select('*')
                    .order('created_at', { ascending: false });

                if (filters?.storeId) {
                    query = query.eq('store_id', filters.storeId);
                }
                if (filters?.tableName) {
                    query = query.eq('table_name', filters.tableName);
                }
                if (filters?.action) {
                    query = query.eq('action', filters.action);
                }
                if (filters?.userId) {
                    query = query.eq('user_id', filters.userId);
                }
                if (filters?.from) {
                    query = query.gte('created_at', filters.from);
                }
                if (filters?.to) {
                    query = query.lte('created_at', filters.to);
                }

                const limit = filters?.limit ?? 100;
                const offset = filters?.offset ?? 0;
                query = query.range(offset, offset + limit - 1);

                const { data, error } = await query;

                if (error) throw error;
                return { success: true, data: (data ?? []) as AuditLog[] };
            } catch (error) {
                const apiError = handleError(error);
                return { success: false, error: apiError.message };
            }
        },
    };
}
