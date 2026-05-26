import { supabase } from "@/utils/supabase/client";
import { ApiResult, handleError } from "@hopper/api";

/**
 * Checks if a staff invitation exists by ID and is not yet expired.
 */
export async function checkID(new_id: string): Promise<ApiResult<boolean>> {
    try {
        const { data, error } = await supabase
            .from('new_staff')
            .select('id, expires_at')
            .eq('id', new_id)
            .maybeSingle();

        if (error) throw error;

        if (!data) {
            return { success: true, data: false };
        }

        // Check if the invitation has expired
        const isExpired = data.expires_at 
            ? new Date(data.expires_at) < new Date() 
            : false;

        if (isExpired) {
            return { success: true, data: false };
        }

        return { success: true, data: true };
    } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
    }
}

/**
 * Retrieves staff invitation details including store_id.
 */
export async function getStaffInfo(
    new_id: string
): Promise<ApiResult<{ 
    full_name: string; 
    email: string; 
    phone: string;
    store_id: string;
    role: string;
}>> {
    try {
        const { data, error } = await supabase
            .from('new_staff')
            .select('full_name, email, phone, store_id, role')
            .eq('id', new_id)
            .single();

        if (error) throw error;

        return { success: true, data };
    } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
    }
}

/**
 * Deletes a staff invitation record after successful signup.
 */
export async function deleteNewStaff(new_id: string): Promise<ApiResult<null>> {
    try {
        const { error } = await supabase
            .from('new_staff')
            .delete()
            .eq('id', new_id);
        
        if (error) throw error;

        return { success: true, data: null };
    } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
    }
}

/**
 * Completes staff registration by creating a profile and a staff record.
 *
 * IMPORTANT: Only call this AFTER the Supabase Auth user has been created AND
 * confirmed (or if email confirmation is disabled in your Supabase project).
 *
 * If your project has a DB trigger that auto-creates a profile row on auth.user
 * insert, you should REMOVE the profile insert below and only do the staffs insert.
 *
 * The staff record is created with is_verified = false so that an admin/super-admin
 * must approve the account before it can be used.
 */
export async function completeStaffRegistration(params: {
    auth_user_id: string;
    full_name: string;
    phone: string;
    store_id: string;
    role: string;
}): Promise<ApiResult<{ profile_id: string }>> {
    try {
        // 1. Upsert profile with role 'STAFF'
        //    Using upsert so this is safe whether or not a DB trigger already created
        //    a bare profile row for this auth user.
        const { data: profileData, error: profileError } = await supabase
            .from('profiles')
            .upsert(
                {
                    id: params.auth_user_id,
                    full_name: params.full_name,
                    phone: params.phone,
                    role: params.role,
                    updated_at: new Date().toISOString(),
                },
                { onConflict: 'id' }
            )
            .select()
            .single();

        if (profileError) throw profileError;

        // 2. Ensure staff-store link exists; create it only if missing.
        const { data: existingStaff, error: existingStaffError } = await supabase
            .from('staffs')
            .select('staff_id')
            .eq('staff_id', params.auth_user_id)
            .eq('store_id', params.store_id)
            .maybeSingle();

        if (existingStaffError) throw existingStaffError;

        if (!existingStaff) {
            const { error: staffError } = await supabase
                .from('staffs')
                .insert({
                    staff_id: params.auth_user_id,
                    store_id: params.store_id,
                    is_verified: false,
                });

            if (staffError) throw staffError;
        }

        return { 
            success: true, 
            data: { profile_id: profileData.id } 
        };
    } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
    }
}