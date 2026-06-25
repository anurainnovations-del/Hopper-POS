import type { SupabaseClient } from '@supabase/supabase-js';
import type {
    RawIngredient,
    CreateRawIngredientInput,
    UpdateRawIngredientInput,
    IngredientInventory,
    IngredientUsageLog,
    CreateBatchUsageLogInput,
} from '@hopper/types';
import { createRawIngredientSchema, createBatchUsageLogSchema } from '@hopper/types';
import { handleError, type ApiResult } from './utils';

export function createIngredientsAPI(supabase: SupabaseClient) {
    return {
        // ── Global Catalog CRUD ─────────────────────────────────────────

        /**
         * Get ingredients catalog for a specific store (or all if no storeId given)
         */
        async getAll(storeId?: string): Promise<ApiResult<RawIngredient[]>> {
            try {
                let query = supabase.from('raw_ingredients').select('*').order('name');
                if (storeId) query = query.eq('store_id', storeId);
                const { data, error } = await query;
                if (error) throw error;
                return { success: true, data: data as RawIngredient[] };
            } catch (error) {
                return { success: false, error: handleError(error).message };
            }
        },

        async getByID(id: string): Promise<ApiResult<RawIngredient>> {
            try {
                const { data, error } = await supabase
                    .from('raw_ingredients')
                    .select('*')
                    .eq("id", id)
                    .single();

                if (error) throw error;
                return { success: true, data: data as RawIngredient };
            } catch (error) {
                return { success: false, error: handleError(error).message };
            }
        },

        /**
         * Create a new ingredient (global)
         */
        async create(input: CreateRawIngredientInput): Promise<ApiResult<RawIngredient>> {
            try {
                const validated = createRawIngredientSchema.parse(input);
                const { data, error } = await supabase
                    .from('raw_ingredients')
                    .insert(validated)
                    .select()
                    .single();
                if (error) throw error;
                return { success: true, data: data as RawIngredient };
            } catch (error) {
                return { success: false, error: handleError(error).message };
            }
        },

        /**
         * Update an ingredient (global)
         */
        async update(id: string, input: UpdateRawIngredientInput): Promise<ApiResult<RawIngredient>> {
            try {
                const { data, error } = await supabase
                    .from('raw_ingredients')
                    .update({ ...input, updated_at: new Date().toISOString() })
                    .eq('id', id)
                    .select()
                    .single();
                if (error) throw error;
                return { success: true, data: data as RawIngredient };
            } catch (error) {
                return { success: false, error: handleError(error).message };
            }
        },

        /**
         * Delete an ingredient (global)
         */
        async delete(id: string): Promise<ApiResult<void>> {
            try {
                const { error } = await supabase
                    .from('raw_ingredients')
                    .delete()
                    .eq('id', id);
                if (error) throw error;
                return { success: true, data: undefined };
            } catch (error) {
                return { success: false, error: handleError(error).message };
            }
        },

        // ── Per-Store Inventory ─────────────────────────────────────────

        /**
         * Get ingredient inventory for a store (with ingredient details)
         */
        async getInventoryForStore(storeId: string): Promise<ApiResult<(IngredientInventory & { ingredient: RawIngredient })[]>> {
            try {
                const { data, error } = await supabase
                    .from('ingredient_inventory')
                    .select(`
            *,
            ingredient:raw_ingredients(*)
          `)
                    .eq('store_id', storeId);

                if (error) throw error;

                const transformed = (data || []).map(item => ({
                    ...item,
                    ingredient: Array.isArray(item.ingredient) ? item.ingredient[0] : item.ingredient
                }));

                return { success: true, data: transformed as (IngredientInventory & { ingredient: RawIngredient })[] };
            } catch (error) {
                return { success: false, error: handleError(error).message };
            }
        },

        /**
         * Add ingredient to a store's inventory
         */
        async addToStore(storeId: string, ingredientId: string, initialStock: number = 0, costPerUnit: number = 0): Promise<ApiResult<IngredientInventory>> {
            try {
                const { data, error } = await supabase
                    .from('ingredient_inventory')
                    .insert({
                        store_id: storeId,
                        ingredient_id: ingredientId,
                        current_stock: initialStock,
                        cost_per_unit: costPerUnit,
                    })
                    .select()
                    .single();
                if (error) throw error;
                return { success: true, data: data as IngredientInventory };
            } catch (error) {
                return { success: false, error: handleError(error).message };
            }
        },

        /**
         * Remove ingredient from a store's inventory
         */
        async removeFromStore(storeId: string, ingredientId: string): Promise<ApiResult<void>> {
            try {
                const { error } = await supabase
                    .from('ingredient_inventory')
                    .delete()
                    .eq('store_id', storeId)
                    .eq('ingredient_id', ingredientId);
                if (error) throw error;
                return { success: true, data: undefined };
            } catch (error) {
                return { success: false, error: handleError(error).message };
            }
        },

        /**
         * Update per-store stock/cost for an ingredient
         */
        async updateInventory(storeId: string, ingredientId: string, fields: {
            current_stock?: number;
            cost_per_unit?: number;
            reorder_point?: number;
        }): Promise<ApiResult<IngredientInventory>> {
            try {
                const { data, error } = await supabase
                    .from('ingredient_inventory')
                    .update({ ...fields, updated_at: new Date().toISOString() })
                    .eq('store_id', storeId)
                    .eq('ingredient_id', ingredientId)
                    .select()
                    .single();
                if (error) throw error;
                return { success: true, data: data as IngredientInventory };
            } catch (error) {
                return { success: false, error: handleError(error).message };
            }
        },

        // ── Product-Centric Usage Logging ───────────────────────────────

        /**
         * Log batch usage: pick a product, log all ingredient quantities at once
         * Auto-deducts stock from ingredient_inventory
         */
        async logBatchUsage(storeId: string, loggedBy: string, input: CreateBatchUsageLogInput): Promise<ApiResult<IngredientUsageLog[]>> {
            try {
                const validated = createBatchUsageLogSchema.parse(input);
                const logs: IngredientUsageLog[] = [];

                for (const item of validated.items) {
                    // Deduct stock
                    const { data: inv, error: invErr } = await supabase
                        .from('ingredient_inventory')
                        .select('current_stock')
                        .eq('store_id', storeId)
                        .eq('ingredient_id', item.ingredient_id)
                        .single();

                    if (invErr || !inv) throw new Error(`Ingredient inventory not found`);

                    const newStock = Math.max(0, inv.current_stock - item.quantity_used);
                    const { error: updateErr } = await supabase
                        .from('ingredient_inventory')
                        .update({ current_stock: newStock, updated_at: new Date().toISOString() })
                        .eq('store_id', storeId)
                        .eq('ingredient_id', item.ingredient_id);

                    if (updateErr) throw updateErr;

                    // Insert usage log
                    const { data, error } = await supabase
                        .from('ingredient_usage_logs')
                        .insert({
                            store_id: storeId,
                            product_id: validated.product_id,
                            ingredient_id: item.ingredient_id,
                            quantity_used: item.quantity_used,
                            units_produced: validated.units_produced,
                            logged_by: loggedBy,
                            notes: validated.notes || null,
                        })
                        .select()
                        .single();

                    if (error) throw error;
                    logs.push(data as IngredientUsageLog);
                }

                // ── Increment product stock in inventory_items ──────────
                const { data: existingInv } = await supabase
                    .from('inventory_items')
                    .select('current_stock')
                    .eq('store_id', storeId)
                    .eq('product_id', validated.product_id)
                    .single();

                if (existingInv) {
                    // Update existing inventory row
                    const newProductStock = existingInv.current_stock + validated.units_produced;
                    const { data: updated, error: updateErr } = await supabase
                        .from('inventory_items')
                        .update({ current_stock: newProductStock, updated_at: new Date().toISOString() })
                        .eq('store_id', storeId)
                        .eq('product_id', validated.product_id)
                        .select('current_stock')
                        .single();
                    if (updateErr) throw updateErr;
                    if (!updated) throw new Error('Failed to update product inventory — check RLS policies');
                } else {
                    // Insert new inventory row for this product
                    const { data: inserted, error: insertErr } = await supabase
                        .from('inventory_items')
                        .insert({
                            store_id: storeId,
                            product_id: validated.product_id,
                            current_stock: validated.units_produced,
                            price: 0,
                        })
                        .select('current_stock')
                        .single();
                    if (insertErr) throw insertErr;
                    if (!inserted) throw new Error('Failed to insert product inventory — check RLS policies');
                }

                return { success: true, data: logs };
            } catch (error) {
                return { success: false, error: handleError(error).message };
            }
        },

        /**
         * Get usage logs for a store
         */
        async getUsageLogs(storeId: string, options?: {
            productId?: number;
            limit?: number;
            startDate?: string;
            endDate?: string;
        }): Promise<ApiResult<IngredientUsageLog[]>> {
            try {
                let query = supabase
                    .from('ingredient_usage_logs')
                    .select('*')
                    .eq('store_id', storeId);

                if (options?.productId) query = query.eq('product_id', options.productId);
                if (options?.startDate) query = query.gte('created_at', options.startDate);
                if (options?.endDate) query = query.lte('created_at', options.endDate);

                const { data, error } = await query
                    .order('created_at', { ascending: false })
                    .limit(options?.limit || 50);

                if (error) throw error;
                return { success: true, data: data as IngredientUsageLog[] };
            } catch (error) {
                return { success: false, error: handleError(error).message };
            }
        },

        /**
         * Get suggested recipe ratios from usage logs via DB function
         */
        async getSuggestedRatios(productId: number): Promise<ApiResult<{ ingredient_id: string; suggested_ratio: number }[]>> {
            try {
                const { data: recipe, error: recipeErr } = await supabase
                    .from('product_recipes')
                    .select('ingredient_id')
                    .eq('product_id', productId);

                if (recipeErr) throw recipeErr;
                if (!recipe || recipe.length === 0) return { success: true, data: [] };

                const results: { ingredient_id: string; suggested_ratio: number }[] = [];
                for (const row of recipe) {
                    const { data, error } = await supabase.rpc('fn_suggested_recipe_ratio', {
                        p_product_id: productId,
                        p_ingredient_id: row.ingredient_id,
                    });
                    if (error) throw error;
                    results.push({
                        ingredient_id: row.ingredient_id,
                        suggested_ratio: Number(data) || 0,
                    });
                }

                return { success: true, data: results };
            } catch (error) {
                return { success: false, error: handleError(error).message };
            }
        },
    };
}
