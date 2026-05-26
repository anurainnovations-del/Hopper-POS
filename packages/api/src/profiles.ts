import type { SupabaseClient } from '@supabase/supabase-js';
import type { Profile, CreateProfileInput, UpdateProfileInput } from '@hopper/types';
import { createProfileSchema, updateProfileSchema } from '@hopper/types';
import { handleError, type ApiResult, requireAuth } from './utils';

/**
 * Profile API operations
 */
export function createProfilesAPI(supabase: SupabaseClient) {
  return {
    /**
     * Get current user's profile
     */
    async getMe(): Promise<ApiResult<Profile>> {
      try {
        const userId = await requireAuth(supabase);

        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .single();

        if (error) throw error;
        return { success: true, data: data as Profile };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Get a profile by ID
     */
    async getById(id: string): Promise<ApiResult<Profile>> {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', id)
          .single();

        if (error) throw error;
        return { success: true, data: data as Profile };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Create a new profile
     */
    async create(input: CreateProfileInput): Promise<ApiResult<Profile>> {
      try {
        // Validate input with Zod
        const validated = createProfileSchema.parse(input);

        const { data, error } = await supabase
          .from('profiles')
          .insert(validated)
          .select()
          .single();

        if (error) throw error;
        return { success: true, data: data as Profile };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Update current user's profile
     */
    async updateMe(input: UpdateProfileInput): Promise<ApiResult<Profile>> {
      try {
        const userId = await requireAuth(supabase);

        // Validate input with Zod
        const validated = updateProfileSchema.parse(input);

        const { data, error } = await supabase
          .from('profiles')
          .update(validated)
          .eq('id', userId)
          .select()
          .single();

        if (error) throw error;
        return { success: true, data: data as Profile };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Update profile by ID (admin only)
     */
    async update(id: string, input: UpdateProfileInput): Promise<ApiResult<Profile>> {
      try {
        // Validate input with Zod
        const validated = updateProfileSchema.parse(input);

        const { data, error } = await supabase
          .from('profiles')
          .update(validated)
          .eq('id', id)
          .select()
          .single();

        if (error) throw error;
        return { success: true, data: data as Profile };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },
  };
}
