import { type ApiResult } from "@hopper/api";
import { supabase } from "@/utils/supabase/client";
import { type Profile, type Staff } from "@/app/(main)/admin/management/controller/staffs";
import { createStaffAPI } from "@hopper/api";
import { type Staff as ApiStaff } from "@hopper/types";

const staffAPI = createStaffAPI(supabase);

// --- FETCH STAFFS ---
export async function fetchStaffs(storeId: string): Promise<ApiResult<Staff[]>> {
    const result = await staffAPI.fetchStaffs(storeId);

    if (!result.success) {
        return { success: false, error: result.error };
    }

    if (!result.data) {
        return { success: true, data: [] };
    }

    return {
        success: true,
        data: result.data.map(mapApiStaffToLocal)
    };
}

// --- FETCH ALLOWED ROLES ---
export async function fetchStoreRoles(): Promise<ApiResult<string[]>> {
    return await staffAPI.fetchStoreRoles();
}

// Helper to map API Staff to local Staff type
function mapApiStaffToLocal(apiStaff: ApiStaff): Staff {
    const profile = apiStaff.profile as unknown as Profile;
    if (!profile) {
        // Fallback for safety — create a minimal profile placeholder
        return {
            profile: {
                id: '',
                role: 'STAFF',
                full_name: 'Unknown',
                phone: null,
                avatar_url: null,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
            } as Profile,
            store: null,
        };
    }
    return {
        profile,
        store: apiStaff.store ? {
            store_id: apiStaff.store.id,
            store_name: apiStaff.store.name
        } : null
    };
}

// --- CREATE STAFF ---
export async function createStoreStaff(params: {
    full_name: string;
    phone: string;
    role: string;
    store_id: string;
    email: string;
    password?: string;
}): Promise<ApiResult<Staff>> {
    const result = await staffAPI.createStoreStaff(params);

    if (!result.success) {
        return { success: false, error: result.error };
    }

    if (!result.data) {
        return { success: false, error: "No data returned from API" };
    }

    return {
        success: true,
        data: mapApiStaffToLocal(result.data)
    };
}

// --- EDIT STAFF ---
export async function editStoreStaff(newProfile: Profile): Promise<ApiResult<Staff>> {
    // Cast local Profile to API Profile if needed.
    // The API expects a Profile object which has the same structure.
    const result = await staffAPI.editStoreStaff(newProfile as unknown as import("@hopper/types").Profile);

    if (!result.success) {
        return { success: false, error: result.error };
    }

    if (!result.data) {
        return { success: false, error: "No data returned from API" };
    }

    return {
        success: true,
        data: mapApiStaffToLocal(result.data)
    };
}
