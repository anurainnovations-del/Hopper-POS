import { createProfilesAPI } from '@pedro/api';
import { supabase } from '@/utils/supabase/client';
import type { UpdateProfileInput } from '@pedro/types';

const profilesApi = createProfilesAPI(supabase);

export async function updateMyProfile(input: UpdateProfileInput) {
    return profilesApi.updateMe(input);
}

export async function getProfileById(id: string) {
    return profilesApi.getById(id);
}
