"use server";

import { createClient } from "@supabase/supabase-js";
import { type ApiResult } from "@hopper/api";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export interface PendingRiderInfo {
  id: string; // user id
  full_name: string;
  email: string;
  phone: string;
  address: string;
  vehicle_type: string;
  vehicle_model: string;
  plate_number: string;
  license_number: string | null;
  license_expiry_date: string | null;
  government_id_front: string | null;
  government_id_back: string | null;
  drivers_license: string | null;
  profile_photo: string | null;
  created_at: string;
}

export async function fetchPendingRiders(): Promise<ApiResult<PendingRiderInfo[]>> {
  try {
    // 1. Get profiles with role 'RIDER' 
    const { data: profiles, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select(`
        id, created_at, full_name, phone, avatar_url,
        staffs ( staff_id, is_verified )
      `)
      .eq('role', 'RIDER');

    if (profileError) throw profileError;

    // Filter to only unverified ones (not in staffs or is_verified === false)
    const unverifiedRiderIds = profiles
      .filter((p: any) => {
         const staff = Array.isArray(p.staffs) ? p.staffs[0] : p.staffs;
         return !staff || staff.is_verified === false;
      })
      .map((p) => p.id);

    if (unverifiedRiderIds.length === 0) {
      return { success: true, data: [] };
    }

    const pendingRiders: PendingRiderInfo[] = [];

    // 2. Fetch the metadata from auth.users individually
    for (const userId of unverifiedRiderIds) {
      const { data: { user }, error: userError } = await supabaseAdmin.auth.admin.getUserById(userId);
      if (userError || !user) continue;
      
      const meta = user.user_metadata || {};
      const profileInfo = profiles.find((p) => p.id === userId);

      // We need the paths to images from storage
      const { data: files } = await supabaseAdmin.storage.from('rider-verification-docs').list(userId);
      
      let govIdFront = null;
      let govIdBack = null;
      let dLicense = null;

      if (files) {
        for (const file of files) {
          // rider-verification-docs is a private bucket, we must generate signed URLs (valid for 1 hour)
          const { data: signedData } = await supabaseAdmin.storage
             .from('rider-verification-docs')
             .createSignedUrl(`${userId}/${file.name}`, 3600);
             
          if (!signedData) continue;

          if (file.name.startsWith('government-id-front')) {
            govIdFront = signedData.signedUrl;
          }
          if (file.name.startsWith('government-id-back')) {
            govIdBack = signedData.signedUrl;
          }
          if (file.name.startsWith('drivers-license')) {
            dLicense = signedData.signedUrl;
          }
        }
      }

      pendingRiders.push({
        id: userId,
        full_name: profileInfo?.full_name || meta.full_name || 'Unknown',
        email: user.email || 'Unknown',
        phone: profileInfo?.phone || meta.phone || 'Unknown',
        address: meta.address || 'Unknown',
        vehicle_type: meta.vehicle_type || 'Unknown',
        vehicle_model: meta.vehicle_model || 'Unknown',
        plate_number: meta.plate_number || 'Unknown',
        license_number: meta.license_number || null,
        license_expiry_date: meta.license_expiry_date || null,
        government_id_front: govIdFront,
        government_id_back: govIdBack,
        drivers_license: dLicense,
        profile_photo: profileInfo?.avatar_url || null,
        created_at: profileInfo?.created_at || user.created_at,
      });
    }

    // Sort by newest registered first
    pendingRiders.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    return { success: true, data: pendingRiders };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
