import { SupabaseClient } from '@supabase/supabase-js';
import type { Product, CreateProductInput, UpdateProductInput, ProductWithInventory, ProductRecipe, CreateProductRecipeInput, RawIngredient } from '@hopper/types';
import { createProductSchema, updateProductSchema } from '@hopper/types';
import { handleError, type ApiResult, type PaginationOptions, getPaginationRange } from './utils';

const PRODUCTS_BUCKET = 'product-image';
/**
 * Product API operations
 */
export function createProductsAPI(supabase: SupabaseClient) {
  return {
    /**
     * Get all products with optional filtering
     */
    async getAll(options?: {
      categoryId?: number;
      pagination?: PaginationOptions;
    }): Promise<ApiResult<Product[]>> {
      try {
        let query = supabase.from('products').select('*');

        // Apply filters
        if (options?.categoryId) {
          query = query.eq('category_id', options.categoryId);
        }

        // Apply pagination
        if (options?.pagination) {
          const { from, to } = getPaginationRange(options.pagination);
          query = query.range(from, to);
        }

        const { data, error } = await query.order('created_at', { ascending: false });

        if (error) throw error;
        return { success: true, data: data as Product[] };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Get products with inventory for a specific store
     */
    async getWithInventory(storeId: string): Promise<ApiResult<ProductWithInventory[]>> {
      try {
        const { data, error } = await supabase
          .from('products')
          .select(`
            *,
            category:product_categories(id, name),
            inventory:inventory_items!inner(
              id,
              store_id,
              product_id,
              price,
              current_stock,
              updated_at
            ),
            recipe:product_recipes(
              id,
              product_id,
              ingredient_id,
              quantity_required
            )
          `)
          .eq('inventory.store_id', storeId);

        if (error) throw error;

        // Transform the data to flatten inventory array to single object
        const transformed = (data || []).map(item => ({
          ...item,
          category: item.category?.[0] || item.category,
          inventory: Array.isArray(item.inventory) ? item.inventory[0] : item.inventory,
          recipe: item.recipe || []
        }));

        return { success: true, data: transformed as ProductWithInventory[] };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Get all products with their categories, optionally scoped to a store
     */
    async getAllWithCategories(storeId?: string): Promise<ApiResult<ProductWithInventory[]>> {
      try {
        let query = supabase
          .from('products')
          .select(`*, category:product_categories(id, name)`)
          .order('created_at', { ascending: false });
        if (storeId) query = query.eq('store_id', storeId);
        const { data, error } = await query;

        if (error) throw error;

        const transformed = (data || []).map(item => ({
          ...item,
          category: item.category?.[0] || item.category
        }));

        return { success: true, data: transformed as ProductWithInventory[] };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Get a single product by ID
     */
    async getById(id: number): Promise<ApiResult<Product>> {
      try {
        const { data, error } = await supabase
          .from('products')
          .select('*')
          .eq('id', id)
          .single();

        if (error) throw error;
        return { success: true, data: data as Product };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Create a new product
     */
    async create(input: CreateProductInput): Promise<ApiResult<Product>> {
      try {
        // Validate input with Zod
        const validated = createProductSchema.parse(input);

        const { data, error } = await supabase
          .from('products')
          .insert(validated)
          .select()
          .single();

        if (error) throw error;
        return { success: true, data: data as Product };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Update an existing product
     */
    async update(id: number, input: UpdateProductInput): Promise<ApiResult<Product>> {
      try {
        // Validate input with Zod
        const validated = updateProductSchema.parse(input);

        const { data, error } = await supabase
          .from('products')
          .update({ ...validated, updated_at: new Date().toISOString() })
          .eq('id', id)
          .select()
          .single();

        if (error) throw error;
        return { success: true, data: data as Product };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Delete a product
     */
    async delete(id: number): Promise<ApiResult<void>> {
      try {
        const { error } = await supabase
          .from('products')
          .delete()
          .eq('id', id);

        if (error) throw error;
        return { success: true, data: undefined };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Search products by name
     */
    async search(query: string): Promise<ApiResult<Product[]>> {
      try {
        const { data, error } = await supabase
          .from('products')
          .select('*')
          .ilike('name', `%${query}%`)
          .limit(20);

        if (error) throw error;
        return { success: true, data: data as Product[] };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Upload product image to Supabase Storage
     * Returns the public URL of the uploaded image
     */
    async uploadProductImage(file: File): Promise<ApiResult<string>> {
      try {
        // Generate unique filename to prevent collisions
        const fileExt = file.name.split('.').pop()?.toLowerCase() || 'jpg';
        const uniqueName = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${fileExt}`;
        const filePath = `products/${uniqueName}`;

        const { error: uploadError } = await supabase.storage
          .from(PRODUCTS_BUCKET)
          .upload(filePath, file, {
            cacheControl: '3600',
            upsert: false,
          });

        if (uploadError) throw uploadError;

        // Get the public URL
        const { data: urlData } = supabase.storage
          .from(PRODUCTS_BUCKET)
          .getPublicUrl(filePath);

        return { success: true, data: urlData.publicUrl };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },
    /**
     * Get recipe for a product (ingredients + quantities)
     */
    async getRecipe(productId: number): Promise<ApiResult<(ProductRecipe & { ingredient?: RawIngredient })[]>> {
      try {
        const { data, error } = await supabase
          .from('product_recipes')
          .select(`
            *,
            ingredient:raw_ingredients(*)
          `)
          .eq('product_id', productId);

        if (error) throw error;

        const transformed = (data || []).map(item => ({
          ...item,
          ingredient: Array.isArray(item.ingredient) ? item.ingredient[0] : item.ingredient
        }));

        return { success: true, data: transformed as (ProductRecipe & { ingredient?: RawIngredient })[] };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },

    /**
     * Set recipe for a product (replace all entries)
     */
    async setRecipe(productId: number, items: CreateProductRecipeInput[]): Promise<ApiResult<ProductRecipe[]>> {
      try {
        // Delete existing recipe entries
        const { error: deleteError } = await supabase
          .from('product_recipes')
          .delete()
          .eq('product_id', productId);

        if (deleteError) throw deleteError;

        // If no items, we just cleared the recipe
        if (items.length === 0) {
          return { success: true, data: [] };
        }

        // Insert new recipe entries
        const rows = items.map(item => ({
          product_id: productId,
          ingredient_id: item.ingredient_id,
          quantity_required: item.quantity_required,
        }));

        const { data, error } = await supabase
          .from('product_recipes')
          .insert(rows)
          .select();

        if (error) throw error;
        return { success: true, data: data as ProductRecipe[] };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },
  }
}

