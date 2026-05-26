import { handleError, type ApiResult } from "@hopper/api";
import { supabase } from "@/utils/supabase/client";
import { RolePermissions } from "@/contexts/PermissionContext";
import { type Store } from "@hopper/types";
import { fetchRoles } from "../../roles/controller/roles";

export interface Profile {
  id: string;
  role: RolePermissions["role"];
  full_name: string | null;
  phone: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface StaffStore {
  store_id: Store["id"];
  store_name: Store["name"];
}

export interface Staff {
  profile: Profile;
  store: StaffStore | null;
  is_verified?: boolean;
}

export interface PendingStaff {
  staff_id: string;
  store_id: string;
  store_name: string;
  is_verified: boolean;
  // `staffs` table has NO `created_at` column — use profile.created_at for registration time
  profile: Profile;
}

// --- FETCH ALL STAFF (Admin / Super Admin view) ---
export async function getAllStaff(): Promise<ApiResult<Staff[]>> {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select(`
        id, role, full_name, phone, avatar_url, created_at, updated_at,
        staffs (
          is_verified,
          stores (
            id,
            name
          )
        )
      `)
      .neq('role', 'CUSTOMER');

    if (error) throw error;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const formattedData: Staff[] = data.map((item: any) => {
      const staffsArr = item.staffs as Array<{
        is_verified: boolean;
        stores: { id: string; name: string };
      }> | undefined;
      const staffEntry = staffsArr?.[0];
      const storeData = staffEntry?.stores;

      const store: StaffStore | null = storeData
        ? { store_id: storeData.id, store_name: storeData.name }
        : null;

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { staffs: _staffs, ...profileData } = item;

      return {
        profile: profileData as unknown as Profile,
        store,
        is_verified: staffEntry?.is_verified,
      };
    });

    return { success: true, data: formattedData };
  } catch (error) {
    const apiError = handleError(error);
    return { success: false, error: apiError.message };
  }
}

// --- FETCH ALL STORES (for store reassignment dropdown) ---
export async function fetchStores(): Promise<ApiResult<StaffStore[]>> {
  try {
    const { data, error } = await supabase
      .from("stores")
      .select("store_id:id, store_name:name");

    if (error) throw error;

    return { success: true, data: data as StaffStore[] };
  } catch (error) {
    const apiError = handleError(error);
    return { success: false, error: apiError.message };
  }
}

// --- EDIT STAFF (Admin — can edit role AND reassign store) ---
export async function editStaff(newProfile: Profile, newStoreId?: string): Promise<ApiResult<Staff>> {
  try {
    // 1. Update profile fields
    const { data: profileData, error: profileError } = await supabase
      .from('profiles')
      .update({
        full_name: newProfile.full_name,
        phone: newProfile.phone,
        role: newProfile.role,
        updated_at: new Date().toISOString(),
      })
      .eq('id', newProfile.id)
      .select()
      .single();

    if (profileError) throw profileError;

    let updatedStore: StaffStore | null = null;

    // 2. Upsert store association if a store was provided
    if (newStoreId) {
      const { data: existingEntry, error: fetchError } = await supabase
        .from('staffs')
        .select('staff_id')
        .eq('staff_id', newProfile.id)
        .maybeSingle();

      if (fetchError) throw fetchError;

      if (existingEntry) {
        const { error: updateError } = await supabase
          .from('staffs')
          .update({ store_id: newStoreId })
          .eq('staff_id', newProfile.id);
        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase
          .from('staffs')
          .insert({ staff_id: newProfile.id, store_id: newStoreId });
        if (insertError) throw insertError;
      }

      const { data: storeData, error: storeFetchError } = await supabase
        .from('stores')
        .select('id, name')
        .eq('id', newStoreId)
        .single();

      if (!storeFetchError && storeData) {
        updatedStore = { store_id: storeData.id, store_name: storeData.name };
      }
    }

    return {
      success: true,
      data: { profile: profileData as Profile, store: updatedStore },
    };
  } catch (error) {
    const apiError = handleError(error);
    return { success: false, error: apiError.message };
  }
}

// --- DELETE STAFF ---
export async function deleteStaff(id: Profile["id"]): Promise<ApiResult<null>> {
  try {
    // 1️⃣ Remove from 'staffs' table first (prevent FK violations)
    await supabase.from('staffs').delete().eq('staff_id', id);

    // 2️⃣ Remove from 'profiles' table
    const { error: profileError } = await supabase.from('profiles').delete().eq('id', id);
    if (profileError) throw profileError;

    // 3️⃣ Remove from Supabase Auth (server-side only)
    await fetch('/api/delete-auth-user', {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });

    return { success: true, data: null };
  } catch (error) {
    const apiError = handleError(error);
    return { success: false, error: apiError.message };
  }
}

// --- FETCH STAFF ROLES (admin can assign any non-customer/rider role) ---
export async function fetchStaffRoles(): Promise<ApiResult<string[]>> {
  try {
    const rolesResult = await fetchRoles();
    if (!rolesResult.success) {
      return { success: false, error: rolesResult.error || 'Failed to fetch roles' };
    }

    const roleNames = Array.from(new Set((rolesResult.data ?? []).map((role) => role.role)));
    return { success: true, data: roleNames };
  } catch (error) {
    const apiError = handleError(error);
    return { success: false, error: apiError.message };
  }
}

// --- FETCH PENDING VERIFICATION ---
// IMPORTANT: `staffs` table has NO `created_at` — we don't select it from there.
// Registration time is available via `profiles.created_at`.
export async function fetchPendingVerification(): Promise<ApiResult<PendingStaff[]>> {
  try {
    const { data, error } = await supabase
      .from('staffs')
      .select(`
        staff_id,
        store_id,
        is_verified,
        profiles!staff_id (
          id, role, full_name, phone, avatar_url, created_at, updated_at
        ),
        stores!store_id (
          id,
          name
        )
      `)
      .eq('is_verified', false);

    if (error) throw error;

    const formatted: PendingStaff[] = (data ?? [])
      .filter((item) => {
        const profile = Array.isArray(item.profiles) ? item.profiles[0] : item.profiles;
        return profile != null;
      })
      .map((item) => {
        const profile = Array.isArray(item.profiles) ? item.profiles[0] : item.profiles;
        const storeRaw = Array.isArray(item.stores) ? item.stores[0] : item.stores;
        const store = storeRaw as { id: string; name: string } | undefined;

        return {
          staff_id: item.staff_id,
          store_id: item.store_id,
          store_name: store?.name ?? 'Unknown Store',
          is_verified: item.is_verified ?? false,
          profile: profile as unknown as Profile,
        };
      });

    return { success: true, data: formatted };
  } catch (error) {
    const apiError = handleError(error);
    return { success: false, error: apiError.message };
  }
}

// --- APPROVE PENDING STAFF ---
export async function approveStaff(staffId: string): Promise<ApiResult<null>> {
  try {
    const { data: existing, error: fetchError } = await supabase
      .from('staffs')
      .select('staff_id')
      .eq('staff_id', staffId)
      .maybeSingle();

    if (fetchError) throw fetchError;

    if (existing) {
      const { error } = await supabase
        .from('staffs')
        .update({ is_verified: true })
        .eq('staff_id', staffId);
      if (error) throw error;
    } else {
      const { error } = await supabase
        .from('staffs')
        .insert({ staff_id: staffId, is_verified: true });
      if (error) throw error;
    }

    return { success: true, data: null };
  } catch (error) {
    const apiError = handleError(error);
    return { success: false, error: apiError.message };
  }
}

// --- REJECT PENDING STAFF ---
// Removes the staffs row so they can't log in as staff.
// Keeps auth.users + profiles intact so the manager can re-invite without
// needing to manually delete the auth user from the Supabase dashboard.
export async function rejectStaff(staffId: string): Promise<ApiResult<null>> {
  try {
    const { error } = await supabase
      .from('staffs')
      .delete()
      .eq('staff_id', staffId);

    if (error) throw error;
    return { success: true, data: null };
  } catch (error) {
    const apiError = handleError(error);
    return { success: false, error: apiError.message };
  }
}