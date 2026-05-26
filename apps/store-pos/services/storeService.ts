import { createStoresAPI } from '@hopper/api';
import { supabase } from '@/utils/supabase/client';
import type { UpdateStoreInput } from '@hopper/types';
import { logAudit } from './auditService';
import { AUDIT_ACTIONS, AUDIT_TABLES } from '@/constants/audit';

const storesApi = createStoresAPI(supabase);

export async function updateStore(id: string, input: UpdateStoreInput) {
    return storesApi.update(id, input);
}

export async function toggleStoreOpen(id: string, isOpen: boolean, userId?: string) {
    const result = await storesApi.update(id, { is_open: isOpen });

    // In case of success and if we know who did it, log the audit
    if (result.success && userId) {
        logAudit({
            action: AUDIT_ACTIONS.UPDATE,
            table_name: AUDIT_TABLES.STORES,
            record_id: id,
            store_id: id,
            user_id: userId,
            new_values: { is_open: isOpen },
            description: `Store set to ${isOpen ? 'OPEN' : 'CLOSED'}`
        });
    }

    return result;
}

export async function getStoreById(id: string) {
    return storesApi.getById(id);
}

export async function uploadStoreImage(file: File) {
    try {
        const fileExt = file.name.split('.').pop();
        const fileName = `${Math.random().toString(36).substring(2, 15)}_${Date.now()}.${fileExt}`;
        const filePath = `${fileName}`;

        const { error: uploadError } = await supabase.storage
            .from('store-images')
            .upload(filePath, file);

        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage
            .from('store-images')
            .getPublicUrl(filePath);

        logAudit({
            action: AUDIT_ACTIONS.UPDATE,
            table_name: AUDIT_TABLES.STORES,
            description: `Updated Store Image: ${filePath}`
        })

        return { success: true, data: publicUrl };
    } catch (err: unknown) {
        console.error('Error uploading store image:', err);
        const message = err instanceof Error ? err.message : 'Unknown error';
        return { success: false, error: message };
    }
}