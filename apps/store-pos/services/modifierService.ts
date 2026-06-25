import { createModifiersAPI } from '@hopper/api';
import type { ModifierGroup, Modifier } from '@hopper/types';
import type { ApiResult } from '@hopper/api';
import { supabase } from '@/utils/supabase/client';
import { logAudit } from './auditService';
import { AUDIT_ACTIONS, AUDIT_TABLES } from '@/constants/audit';

const modifiersAPI = createModifiersAPI(supabase);

// ── Modifier Groups ──────────────────────────────────────

export async function fetchModifierGroups(storeId?: string): Promise<ApiResult<ModifierGroup[]>> {
    return modifiersAPI.getAllGroups(storeId);
}

export async function createModifierGroup(input: {
    name: string;
    description?: string;
    required?: boolean;
    max_selections?: number;
    store_id?: string;
}): Promise<ApiResult<ModifierGroup>> {
    const result = await modifiersAPI.createGroup(input);
    if (result.success) {
        logAudit({
            action: AUDIT_ACTIONS.CREATE,
            table_name: AUDIT_TABLES.MODIFIER_GROUPS,
            record_id: result.data.id,
            store_id: input.store_id,
            new_values: input,
            description: `Created modifier group "${input.name}"`,
        });
    }
    return result;
}

export async function updateModifierGroup(
    id: string,
    input: { name?: string; description?: string; required?: boolean; max_selections?: number },
): Promise<ApiResult<ModifierGroup>> {
    const result = await modifiersAPI.updateGroup(id, input);
    if (result.success) {
        logAudit({
            action: AUDIT_ACTIONS.UPDATE,
            table_name: AUDIT_TABLES.MODIFIER_GROUPS,
            record_id: id,
            new_values: input,
            description: `Updated modifier group "${result.data.name}"`,
        });
    }
    return result;
}

export async function deleteModifierGroup(id: string): Promise<ApiResult<null>> {
    const result = await modifiersAPI.deleteGroup(id);
    if (result.success) {
        logAudit({
            action: AUDIT_ACTIONS.DELETE,
            table_name: AUDIT_TABLES.MODIFIER_GROUPS,
            record_id: id,
            description: `Deleted modifier group ${id}`,
        });
    }
    return result;
}

// ── Modifiers ────────────────────────────────────────────

export async function createModifier(input: {
    group_id: string;
    name: string;
    price_delta?: number;
    sort_order?: number;
}): Promise<ApiResult<Modifier>> {
    const result = await modifiersAPI.createModifier(input);
    if (result.success) {
        logAudit({
            action: AUDIT_ACTIONS.CREATE,
            table_name: AUDIT_TABLES.MODIFIERS,
            record_id: result.data.id,
            new_values: input,
            description: `Created modifier "${input.name}"`,
        });
    }
    return result;
}

export async function updateModifier(
    id: string,
    input: { name?: string; price_delta?: number; is_available?: boolean; sort_order?: number },
): Promise<ApiResult<Modifier>> {
    const result = await modifiersAPI.updateModifier(id, input);
    if (result.success) {
        logAudit({
            action: AUDIT_ACTIONS.UPDATE,
            table_name: AUDIT_TABLES.MODIFIERS,
            record_id: id,
            new_values: input,
            description: `Updated modifier "${result.data.name}"`,
        });
    }
    return result;
}

export async function deleteModifier(id: string): Promise<ApiResult<null>> {
    const result = await modifiersAPI.deleteModifier(id);
    if (result.success) {
        logAudit({
            action: AUDIT_ACTIONS.DELETE,
            table_name: AUDIT_TABLES.MODIFIERS,
            record_id: id,
            description: `Deleted modifier ${id}`,
        });
    }
    return result;
}

export async function toggleModifierAvailability(id: string, isAvailable: boolean): Promise<ApiResult<Modifier>> {
    return modifiersAPI.toggleModifierAvailability(id, isAvailable);
}

// ── Product ↔ Group Links ────────────────────────────────

export async function fetchProductModifierGroups(productId: number): Promise<ApiResult<ModifierGroup[]>> {
    return modifiersAPI.getGroupsForProduct(productId);
}

export async function setProductModifierGroups(productId: number, groupIds: string[]): Promise<ApiResult<null>> {
    const result = await modifiersAPI.setProductGroups(productId, groupIds);
    if (result.success) {
        logAudit({
            action: AUDIT_ACTIONS.UPDATE,
            table_name: AUDIT_TABLES.PRODUCT_MODIFIER_GROUPS,
            record_id: String(productId),
            new_values: { groupIds },
            description: `Set modifier groups for product #${productId}`,
        });
    }
    return result;
}
