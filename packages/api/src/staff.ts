import type { SupabaseClient } from '@supabase/supabase-js';
import { ApiResult, handleError } from './utils';
import { Staff, Profile } from '@hopper/types';

export function createStaffAPI(supabase: SupabaseClient) {
    async function fetchStaffs(store_id: string): Promise<ApiResult<Staff[]>> {
        try {
            const { data, error } = await supabase
                .from("staffs")
                .select("profile:profiles!staff_id( *, user_roles(role)), store:stores!store_id(id, name)")
                .eq("store_id", store_id)
                .not('profiles.role', 'in', '("SUPER_ADMIN","ADMIN","OWNER")');

            if (error) throw error;

            // const formattedData = data.map((item: Staff) => {
            //     // Handle array vs object returns from Supabase joins
            //     const profileData = Array.isArray(item.profile) ? item.profile[0] : item.profile;
            //     const storeData = Array.isArray(item.store) ? item.store[0] : item.store;

            //     return {
            //         profile: profileData as Profile,
            //         store: {
            //             store_id: storeData.id,
            //             store_name: storeData.name
            //         }
            //     };
            // });
            const formattedData: Staff[] = (data ?? [])
                .map((item) => {
                    // Handle array vs object returns from Supabase joins
                    const profileData = Array.isArray(item.profile) ? item.profile[0] : item.profile;
                    const storeData = Array.isArray(item.store) ? item.store[0] : item.store;
                    return {
                        profile: profileData as Profile,
                        store: storeData as Pick<import('@hopper/types').Store, 'id' | 'name'>,
                    };
                })
                .filter((item) => item.profile != null);
            return { success: true, data: formattedData };
        } catch (error) {
            const apiError = handleError(error);
            return { success: false, error: apiError.message };
        }
    }

    async function fetchStoreRoles(): Promise<ApiResult<string[]>> {
        try {
            const { data, error } = await supabase
                .from('user_roles')
                .select('role')
                .not('role', 'in', '("SUPER_ADMIN","ADMIN","OWNER","MANAGER","CUSTOMER","RIDER")');

            if (error) throw error;

            return {
                success: true,
                data: data?.map(item => item.role) ?? []
            };

        } catch (error) {
            const apiError = handleError(error);
            return { success: false, error: apiError.message };
        }
    }

    async function createStoreStaff(params: {
        full_name: string;
        phone: string;
        role: string;
        store_id: string;
        email: string; // Note: email/password are not used in profiles insertion yet but likely needed for auth signup which is separate
        password?: string;
    }): Promise<ApiResult<Staff>> {
        try {
            // 1. Create Profile
            const { data: profileData, error: profileError } = await supabase
                .from('profiles')
                .insert({
                    full_name: params.full_name,
                    phone: params.phone,
                    role: params.role,
                })
                .select()
                .single();

            if (profileError) throw profileError;

            let newStore: { id: string, name: string } | null = null; // Matches Pick<Store, 'id' | 'name'>

            if (profileData) {
                // 2. Link Staff to Store
                const { error: storeError } = await supabase
                    .from('staffs')
                    .insert({
                        staff_id: profileData.id,
                        store_id: params.store_id
                    });

                if (storeError) throw storeError;

                // 3. Get Store Details
                const { data: storeDetails } = await supabase
                    .from('stores')
                    .select('id, name')
                    .eq('id', params.store_id)
                    .single();

                if (storeDetails) {
                    newStore = { id: storeDetails.id, name: storeDetails.name };
                }
            }

            if (!profileData || !newStore) {
                throw new Error('Failed to create staff or link to store');
            }

            return {
                success: true,
                data: {
                    profile: profileData as Profile,
                    store: newStore
                }
            };

        } catch (error) {
            const apiError = handleError(error);
            return { success: false, error: apiError.message };
        }
    }

    async function editStoreStaff(newProfile: Profile): Promise<ApiResult<Staff>> {
        try {
            const { data: profileData, error } = await supabase
                .from('profiles')
                .update({
                    full_name: newProfile.full_name,
                    phone: newProfile.phone,
                    role: newProfile.role,
                    updated_at: new Date().toISOString()
                })
                .eq('id', newProfile.id)
                .select()
                .single();

            if (error) throw error;

            // Fetch the existing store to return the complete Staff object
            const { data: staffRel } = await supabase
                .from('staffs')
                .select('stores(id, name)')
                .eq('staff_id', newProfile.id)
                .single();

            // Safely handle if stores is returned as an array or an object
            // @ts-ignore
            const rawStore = staffRel?.stores;
            const storeData = Array.isArray(rawStore) ? rawStore[0] : rawStore;

            return {
                success: true,
                data: {
                    profile: profileData as Profile,
                    store: storeData ? { id: storeData.id, name: storeData.name } : { id: '', name: '' } // Fallback or handle null better if possible
                }
            };

        } catch (error) {
            const apiError = handleError(error);
            return { success: false, error: apiError.message };
        }
    }

    // Removed delete staff here and move the implementation to api function
    
    return {
        fetchStaffs,
        fetchStoreRoles,
        createStoreStaff,
        editStoreStaff
    };
}
