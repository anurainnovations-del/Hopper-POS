'use client';

import { handleError, type ApiResult } from "@hopper/api";
import { supabase } from "@/utils/supabase/client";
import { type Profile, type Staff, type StaffStore } from "@/app/(main)/admin/management/controller/staffs";

export type { Profile, Staff, StaffStore };

export interface PendingInvitation {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  created_at: string;
  store_id: string;
}

export interface InvitationEmailPayload {
  email: string;
  full_name?: string;
  invitation_url: string;
  role?: string;
  store_id?: string;
}

// --- FETCH STAFF FOR SPECIFIC STORE ---
export async function fetchStaffs(store_id: string): Promise<ApiResult<Staff[]>> {
  try {
    const { data, error } = await supabase
      .from("staffs")
      .select(`
        is_verified,
        profiles!staff_id (
          id,
          role,
          full_name,
          phone,
          avatar_url,
          created_at,
          updated_at
        ),
        stores!store_id (
          id,
          name
        )
      `)
      .eq("store_id", store_id);

    if (error) throw error;

    // Filter out SUPER_ADMIN, ADMIN, OWNER roles on the client side
    // (filtering joined table columns via PostgREST .not() on joined tables is unreliable)
    const excludedRoles = ['SUPER_ADMIN', 'ADMIN', 'OWNER'];

    const formattedData: Staff[] = data
      .filter((item: Record<string, unknown>) => {
        const profile = Array.isArray(item.profiles) ? item.profiles[0] : item.profiles;
        if (!profile) return false;
        return !excludedRoles.includes((profile as Profile).role);
      })
      .map((item: Record<string, unknown>) => {
        const profileData = Array.isArray(item.profiles) ? item.profiles[0] : item.profiles;
        const storeRaw = Array.isArray(item.stores) ? item.stores[0] : item.stores;
        const storeData = storeRaw as { id: string; name: string } | undefined;

        return {
          profile: profileData as Profile,
          store: storeData ? {
            store_id: storeData.id,
            store_name: storeData.name
          } : null,
          is_verified: item.is_verified as boolean,
        };
      });

    return { success: true, data: formattedData };
  } catch (error) {
    const apiError = handleError(error);
    return { success: false, error: apiError.message };
  }
}

// --- FETCH ALLOWED ROLES FOR STORE STAFF ---
// Only returns roles that are appropriate to assign to store-level staff
export async function fetchStoreRoles(): Promise<ApiResult<string[]>> {
  try {
    const { data, error } = await supabase
      .from('user_roles')
      .select('role')
      // Exclude platform-wide and non-store roles
      .not('role', 'in', '("SUPER_ADMIN","ADMIN","OWNER","CUSTOMER","RIDER")');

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

// --- EDIT STAFF ---
export async function editStoreStaff(newProfile: Profile): Promise<ApiResult<Staff>> {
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

    // Fetch the existing store relationship to return a complete Staff object
    const { data: staffRel } = await supabase
      .from('staffs')
      .select('stores(id, name), is_verified')
      .eq('staff_id', newProfile.id)
      .single();

    const rawStore = staffRel?.stores;
    const storeData = Array.isArray(rawStore) ? rawStore[0] : rawStore;

    return {
      success: true,
      data: {
        profile: profileData as Profile,
        store: storeData ? { store_id: storeData.id, store_name: storeData.name } : null,
        is_verified: staffRel?.is_verified ?? false,
      }
    };

  } catch (error) {
    const apiError = handleError(error);
    return { success: false, error: apiError.message };
  }
}

// --- DELETE STAFF ---
// Deletes the profile, which cascades to the staffs table via FK
export async function deleteStaff(id: Profile['id']): Promise<ApiResult<null>> {
  try {
    // First remove from staffs to avoid FK violation if profile deletion doesn't cascade
    await supabase.from('staffs').delete().eq('staff_id', id);

    const { error } = await supabase.from('profiles').delete().eq('id', id);
    if (error) throw error;

    return { success: true, data: null };
  } catch (error) {
    return { success: false, error: handleError(error).message };
  }
}

// --- CREATE STAFF INVITATION ---
/**
 * Creates a new staff invitation record in new_staff table.
 * If an invitation for the same email already exists, it is replaced (upserted).
 * Returns the invitation ID which is used to generate the signup URL.
 */
export async function createStaffInvitation(staffData: {
  full_name: string;
  email: string;
  phone: string;
  role: string;
  store_id: string;
}): Promise<ApiResult<{
  id: string;
  invitation_url: string;
  email_sent: boolean;
  email_error?: string;
}>> {
  try {
    // ✅ Remove existing invite for same email
    await supabase
      .from("new_staff")
      .delete()
      .eq("email", staffData.email);

    // ✅ Insert new invite (expires 7 days from now)
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const { data: staff, error } = await supabase
      .from("new_staff")
      .insert([
        {
          full_name: staffData.full_name,
          email: staffData.email,
          phone: staffData.phone,
          role: staffData.role,
          store_id: staffData.store_id,
          expires_at: expiresAt,
        },
      ])
      .select("id, full_name, email, role, store_id")
      .single();

    if (error) throw error;

    // Build an absolute invite URL while keeping local dev on HTTP for localhost.
    const configuredBaseUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
    const runtimeOrigin = typeof window !== "undefined" ? window.location.origin : undefined;
    const baseUrl = configuredBaseUrl || runtimeOrigin || "https://pedrosroving.auvfoodsinc.com";
    const safeInviteBaseUrl = /https:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(baseUrl)
      ? baseUrl.replace(/^https:\/\//i, "http://")
      : baseUrl;

    const invitation_url = `${safeInviteBaseUrl}/signup/${staff.id}`;

    // Use same-origin API route to avoid protocol/host mismatches.
    const res = await fetch("/api/send-invite", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: staff.email,
        full_name: staff.full_name,
        invitation_url,
        role: staff.role,
      }),
    });

    const result = await res.json();

    return {
      success: true,
      data: {
        id: staff.id,
        invitation_url,
        email_sent: result.success,
        email_error: result.success ? undefined : result.error,
      },
    };

  } catch (error) {
    const apiError = handleError(error);
    return { success: false, error: apiError.message };
  }
}

export async function sendInvitationEmail(
  payload: InvitationEmailPayload
): Promise<ApiResult<null>> {
  try {
    const res = await fetch("/api/send-invite", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const result = await res.json();

    if (!result.success) {
      throw new Error(result.error || "Failed to send email");
    }

    return { success: true, data: null };
  } catch (error) {
    const apiError = handleError(error);
    return { success: false, error: apiError.message };
  }
}

// --- FETCH PENDING INVITATIONS ---
/**
 * Fetches all pending staff invitations for a specific store.
 * Only returns invitations that have not yet expired.
 */
export async function fetchPendingInvitations(store_id: string): Promise<ApiResult<PendingInvitation[]>> {
  try {
    const { data, error } = await supabase
      .from('new_staff')
      .select('id, full_name, email, phone, created_at, store_id')
      .eq('store_id', store_id)
      // Filter out expired invitations
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false });

    if (error) throw error;

    return { success: true, data: data || [] };
  } catch (error) {
    const apiError = handleError(error);
    return { success: false, error: apiError.message };
  }
}

// --- RESEND INVITATION ---
/**
 * Refreshes an invitation's expiry and returns a new URL.
 * Resets expires_at to 7 days from now.
 */
export async function resendInvitation(invitation_id: string): Promise<ApiResult<{ invitation_url: string }>> {
  try {
    // Extend the expiry window and verify the record exists
    const { data, error } = await supabase
      .from('new_staff')
      .update({
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
      })
      .eq('id', invitation_id)
      .select('id')
      .single();

    if (error) throw error;
    if (!data) throw new Error('Invitation not found');

    const baseUrl = window.location.origin;
    const invitation_url = `${baseUrl}/signup/${data.id}`;

    return {
      success: true,
      data: { invitation_url }
    };
  } catch (error) {
    const apiError = handleError(error);
    return { success: false, error: apiError.message };
  }
}

// --- CANCEL INVITATION ---
/**
 * Deletes a pending invitation, preventing the link from being usable.
 */
export async function cancelInvitation(invitation_id: string): Promise<ApiResult<null>> {
  try {
    const { error } = await supabase
      .from('new_staff')
      .delete()
      .eq('id', invitation_id);

    if (error) throw error;

    return { success: true, data: null };
  } catch (error) {
    const apiError = handleError(error);
    return { success: false, error: apiError.message };
  }
}