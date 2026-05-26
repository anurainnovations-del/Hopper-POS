import type { StoreInventory } from "@hopper/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import { handleError, type ApiResult } from "./utils";

export function createInventoryAPI(supabase: SupabaseClient) {
    return {
        async getInventoryForStore(storeId: string): Promise<ApiResult<StoreInventory[]>> {
            try {
                const { data, error } = await supabase
                    .from('inventory_items')
                    .select('*')
                    .eq('store_id', storeId);
                if (error) throw error;
                return { success: true, data: data as StoreInventory[] };
            } catch (error) {
                const apiError = handleError(error);
                return { success: false, error: apiError.message };
            }
        },
        async getGlobalLowStock(threshold: number = 10, storeId?: string): Promise<ApiResult<any[]>> {
            try {
                let query = supabase
                    .from('inventory_items')
                    .select('*, store:stores(name), product:products(name)')
                    .lte('current_stock', threshold)
                    .order('current_stock', { ascending: true })
                    .limit(50);
                
                if (storeId && storeId !== 'all') {
                    query = query.eq('store_id', storeId);
                }

                const { data, error } = await query;
                if (error) throw error;
                return { success: true, data: data };
            } catch (error) {
                const apiError = handleError(error);
                return { success: false, error: apiError.message };
            }
        },
        async updateStock(storeId: string, productId: number, currentStock: number, price?: number): Promise<ApiResult<StoreInventory>> {
            try {
                const updatePayload: Record<string, any> = { current_stock: currentStock, updated_at: new Date().toISOString() };
                if (price !== undefined) updatePayload.price = price;
                const { data, error } = await supabase
                    .from('inventory_items')
                    .update(updatePayload)
                    .eq('store_id', storeId)
                    .eq('product_id', productId)
                    .select()
                    .single();
                if (error) throw error;
                return { success: true, data: data as StoreInventory };
            } catch (error) {
                const apiError = handleError(error);
                return { success: false, error: apiError.message };
            }
        },
        async addProductToStore(storeId: string, productId: number, initialStock: number = 0, price: number = 0): Promise<ApiResult<StoreInventory>> {
            try {
                const { data, error } = await supabase
                    .from('inventory_items')
                    .insert({
                        store_id: storeId,
                        product_id: productId,
                        current_stock: initialStock,
                        price: price
                    })
                    .select()
                    .single();
                if (error) throw error;
                return { success: true, data: data as StoreInventory };
            } catch (error) {
                const apiError = handleError(error);
                return { success: false, error: apiError.message };
            }
        },
        async removeFromStore(storeId: string, productId: number): Promise<ApiResult<void>> {
            try {
                const { error } = await supabase
                    .from('inventory_items')
                    .delete()
                    .eq('store_id', storeId)
                    .eq('product_id', productId);
                if (error) throw error;
                return { success: true, data: undefined };
            } catch (error) {
                const apiError = handleError(error);
                return { success: false, error: apiError.message };
            }
        }
    }
}