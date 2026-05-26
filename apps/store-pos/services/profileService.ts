import { createProfilesAPI } from '@hopper/api';
import { supabase } from '@/utils/supabase/client';
import type { UpdateProfileInput } from '@hopper/types';

const profilesApi = createProfilesAPI(supabase);

export async function updateMyProfile(input: UpdateProfileInput) {
    return profilesApi.updateMe(input);
}

export async function getProfileById(id: string) {
    return profilesApi.getById(id);
}
