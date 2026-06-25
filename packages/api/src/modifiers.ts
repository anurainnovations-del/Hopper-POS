import type { SupabaseClient } from '@supabase/supabase-js';
import type { ModifierGroup, Modifier } from '@hopper/types';
import { handleError, type ApiResult } from './utils';

/**
 * Modifiers API — CRUD for modifier groups and modifiers
 */
export function createModifiersAPI(supabase: SupabaseClient) {
    return {
        // ── Modifier Groups ──────────────────────────────────────

        async getAllGroups(storeId?: string): Promise<ApiResult<ModifierGroup[]>> {
            try {
                let query = supabase.from('modifier_groups').select('*, modifiers(*)').order('name');
                if (storeId) query = query.eq('store_id', storeId);
                const { data, error } = await query;

                if (error) throw error;

                // Sort modifiers within each group by sort_order
                const groups = (data ?? []).map((g: ModifierGroup & { modifiers?: Modifier[] }) => ({
                    ...g,
                    modifiers: (g.modifiers ?? []).sort((a: Modifier, b: Modifier) => a.sort_order - b.sort_order),
                }));

                return { success: true, data: groups as ModifierGroup[] };
            } catch (error) {
                return { success: false, error: handleError(error).message };
            }
        },

        async createGroup(input: { name: string; description?: string; required?: boolean; max_selections?: number; store_id?: string }): Promise<ApiResult<ModifierGroup>> {
            try {
                const { data, error } = await supabase
                    .from('modifier_groups')
                    .insert({
                        name: input.name,
                        description: input.description ?? null,
                        required: input.required ?? false,
                        max_selections: input.max_selections ?? 1,
                        store_id: input.store_id ?? null,
                    })
                    .select()
                    .single();

                if (error) throw error;
                return { success: true, data: data as ModifierGroup };
            } catch (error) {
                return { success: false, error: handleError(error).message };
            }
        },

        async updateGroup(id: string, input: { name?: string; description?: string; required?: boolean; max_selections?: number }): Promise<ApiResult<ModifierGroup>> {
            try {
                const { data, error } = await supabase
                    .from('modifier_groups')
                    .update(input)
                    .eq('id', id)
                    .select()
                    .single();

                if (error) throw error;
                return { success: true, data: data as ModifierGroup };
            } catch (error) {
                return { success: false, error: handleError(error).message };
            }
        },

        async deleteGroup(id: string): Promise<ApiResult<null>> {
            try {
                const { error } = await supabase
                    .from('modifier_groups')
                    .delete()
                    .eq('id', id);

                if (error) throw error;
                return { success: true, data: null };
            } catch (error) {
                return { success: false, error: handleError(error).message };
            }
        },

        // ── Individual Modifiers ─────────────────────────────────

        async createModifier(input: { group_id: string; name: string; price_delta?: number; sort_order?: number }): Promise<ApiResult<Modifier>> {
            try {
                const { data, error } = await supabase
                    .from('modifiers')
                    .insert({
                        group_id: input.group_id,
                        name: input.name,
                        price_delta: input.price_delta ?? 0,
                        sort_order: input.sort_order ?? 0,
                    })
                    .select()
                    .single();

                if (error) throw error;
                return { success: true, data: data as Modifier };
            } catch (error) {
                return { success: false, error: handleError(error).message };
            }
        },

        async updateModifier(id: string, input: { name?: string; price_delta?: number; is_available?: boolean; sort_order?: number }): Promise<ApiResult<Modifier>> {
            try {
                const { data, error } = await supabase
                    .from('modifiers')
                    .update(input)
                    .eq('id', id)
                    .select()
                    .single();

                if (error) throw error;
                return { success: true, data: data as Modifier };
            } catch (error) {
                return { success: false, error: handleError(error).message };
            }
        },

        async deleteModifier(id: string): Promise<ApiResult<null>> {
            try {
                const { error } = await supabase
                    .from('modifiers')
                    .delete()
                    .eq('id', id);

                if (error) throw error;
                return { success: true, data: null };
            } catch (error) {
                return { success: false, error: handleError(error).message };
            }
        },

        async toggleModifierAvailability(id: string, isAvailable: boolean): Promise<ApiResult<Modifier>> {
            try {
                const { data, error } = await supabase
                    .from('modifiers')
                    .update({ is_available: isAvailable })
                    .eq('id', id)
                    .select()
                    .single();

                if (error) throw error;
                return { success: true, data: data as Modifier };
            } catch (error) {
                return { success: false, error: handleError(error).message };
            }
        },

        // ── Product ↔ Modifier Group Links ───────────────────────

        async getGroupsForProduct(productId: number): Promise<ApiResult<ModifierGroup[]>> {
            try {
                const { data, error } = await supabase
                    .from('product_modifier_groups')
                    .select('modifier_groups(*, modifiers(*))')
                    .eq('product_id', productId);

                if (error) throw error;

                const groups = (data ?? [])
                    .map((row: any) => {
                        const g = Array.isArray(row.modifier_groups) ? row.modifier_groups[0] : row.modifier_groups;
                        if (!g) return null;

                        return {
                            ...g,
                            modifiers: (g.modifiers ?? [])
                                .filter((m: Modifier) => m.is_available)
                                .sort((a: Modifier, b: Modifier) => a.sort_order - b.sort_order),
                        };
                    })
                    .filter((g): g is ModifierGroup => g !== null);

                return { success: true, data: groups as ModifierGroup[] };
            } catch (error) {
                return { success: false, error: handleError(error).message };
            }
        },

        async setProductGroups(productId: number, groupIds: string[]): Promise<ApiResult<null>> {
            try {
                // Delete existing links
                await supabase
                    .from('product_modifier_groups')
                    .delete()
                    .eq('product_id', productId);

                // Insert new links
                if (groupIds.length > 0) {
                    const rows = groupIds.map(group_id => ({ product_id: productId, group_id }));
                    const { error } = await supabase
                        .from('product_modifier_groups')
                        .insert(rows);

                    if (error) throw error;
                }

                return { success: true, data: null };
            } catch (error) {
                return { success: false, error: handleError(error).message };
            }
        },
    };
}
