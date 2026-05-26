import type { SupabaseClient } from '@supabase/supabase-js';
import type { Store, StoreWithOwner, CreateStoreInput, UpdateStoreInput } from '@hopper/types';
import { createStoreSchema, updateStoreSchema } from '@hopper/types';
import { handleError, type ApiResult, requireAuth } from './utils';

/**
 * Store API operations
 */
export function createStoresAPI(supabase: SupabaseClient) {
  return {
    /**
     * Get all stores with optional filtering
     */
    async getAll(options?: {
      isActive?: boolean;
    }): Promise<ApiResult<Store[]>> {
      try {
        let query = supabase.from('stores').select('*');

        if (options?.isActive !== undefined) {
          query = query.eq('is_active', options.isActive);
        }

        const { data, error } = await query.order('name');

        if (error) throw error;
        return { success: true, data: data as Store[] };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Get a single store by ID with owner details
     */
    async getById(id: string): Promise<ApiResult<StoreWithOwner>> {
      try {
        const { data, error } = await supabase
          .from('stores')
          .select(`
            *,
            owner:profiles!owner_id(*),
            products:products(*)
          `)
          .eq('id', id)
          .single();

        if (error) throw error;
        return { success: true, data: data as StoreWithOwner };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Get current user's store
     */
    async getMine(): Promise<ApiResult<Store>> {
      try {
        const userId = await requireAuth(supabase);

        const { data, error } = await supabase
          .from('stores')
          .select('*')
          .eq('owner_id', userId)
          .single();

        if (error) throw error;
        return { success: true, data: data as Store };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Create a new store
     */
    async create(input: CreateStoreInput): Promise<ApiResult<Store>> {
      try {
        // Validate input with Zod
        const validated = createStoreSchema.parse(input);

        // Get current user ID
        const userId = await requireAuth(supabase);

        const { data, error } = await supabase
          .from('stores')
          .insert({ ...validated, owner_id: userId })
          .select()
          .single();

        if (error) throw error;
        return { success: true, data: data as Store };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Update an existing store
     */
    async update(id: string, input: UpdateStoreInput): Promise<ApiResult<Store>> {
      try {
        // Validate input with Zod
        const validated = updateStoreSchema.parse(input);

        const { data, error } = await supabase
          .from('stores')
          .update(validated)
          .eq('id', id)
          .select()
          .single();

        if (error) throw error;
        return { success: true, data: data as Store };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Toggle store active status
     */
    async toggleActive(id: string): Promise<ApiResult<Store>> {
      try {
        // Get current state
        const { data: store, error: fetchError } = await supabase
          .from('stores')
          .select('is_active')
          .eq('id', id)
          .single();

        if (fetchError) throw fetchError;

        // Toggle
        const { data, error } = await supabase
          .from('stores')
          .update({ is_active: !store.is_active })
          .eq('id', id)
          .select()
          .single();

        if (error) throw error;
        return { success: true, data: data as Store };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Search stores by name or category
     */
    async search(query: string): Promise<ApiResult<Store[]>> {
      try {
        const { data, error } = await supabase
          .from('stores')
          .select('*')
          .or(`name.ilike.%${query}%,category.ilike.%${query}%`)
          .eq('is_active', true)
          .limit(20);

        if (error) throw error;
        return { success: true, data: data as Store[] };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },
  };
}
