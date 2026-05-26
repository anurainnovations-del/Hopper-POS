import type { SupabaseClient } from '@supabase/supabase-js';
import type { Rider, CreateRiderInput } from '@hopper/types';
import { createRiderSchema, RiderStatus } from '@hopper/types';
import { handleError, type ApiResult, requireAuth } from './utils';

/**
 * Rider API operations
 */
export function createRidersAPI(supabase: SupabaseClient) {
  return {
    /**
     * Get all available riders
     */
    async getAvailable(): Promise<ApiResult<Rider[]>> {
      try {
        const { data, error } = await supabase
          .from('riders')
          .select('*')
          .eq('status', RiderStatus.ONLINE)
          .eq('is_active', true);

        if (error) throw error;
        return { success: true, data: data as Rider[] };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Get current rider's profile
     */
    async getMe(): Promise<ApiResult<Rider>> {
      try {
        const userId = await requireAuth(supabase);

        const { data, error } = await supabase
          .from('riders')
          .select('*')
          .eq('user_id', userId)
          .single();

        if (error) throw error;
        return { success: true, data: data as Rider };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Get rider by ID
     */
    async getById(id: string): Promise<ApiResult<Rider>> {
      try {
        const { data, error } = await supabase
          .from('riders')
          .select('*')
          .eq('id', id)
          .single();

        if (error) throw error;
        return { success: true, data: data as Rider };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Register as a rider
     */
    async register(input: CreateRiderInput): Promise<ApiResult<Rider>> {
      try {
        const userId = await requireAuth(supabase);

        // Validate input with Zod
        const validated = createRiderSchema.parse(input);

        const { data, error } = await supabase
          .from('riders')
          .insert({ ...validated, user_id: userId })
          .select()
          .single();

        if (error) throw error;
        return { success: true, data: data as Rider };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Update rider status
     */
    async updateStatus(status: RiderStatus): Promise<ApiResult<Rider>> {
      try {
        const userId = await requireAuth(supabase);

        const { data, error } = await supabase
          .from('riders')
          .update({ status })
          .eq('user_id', userId)
          .select()
          .single();

        if (error) throw error;
        return { success: true, data: data as Rider };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Update rider location
     */
    async updateLocation(lat: number, lng: number): Promise<ApiResult<Rider>> {
      try {
        const userId = await requireAuth(supabase);

        const { data, error } = await supabase
          .from('riders')
          .update({ 
            current_location: { lat, lng },
            updated_at: new Date().toISOString()
          })
          .eq('user_id', userId)
          .select()
          .single();

        if (error) throw error;
        return { success: true, data: data as Rider };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },
  };
}
