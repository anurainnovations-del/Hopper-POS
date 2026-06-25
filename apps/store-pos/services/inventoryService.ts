import { createInventoryAPI, createProductsAPI, createIngredientsAPI } from '@hopper/api';
import { supabase } from '@/utils/supabase/client';
import type { CreateProductRecipeInput } from '@hopper/types';
import { logAudit } from '@/services/auditService';
import { AUDIT_ACTIONS, AUDIT_TABLES } from '@/constants/audit';

const inventoryAPI = createInventoryAPI(supabase);
const productsAPI = createProductsAPI(supabase);
const ingredientsAPI = createIngredientsAPI(supabase);

// ── Product operations ──────────────────────────────────────────────

/**
 * Get all products WITH their inventory (name, description, category, stock) for a store
 */
export async function getProductsWithInventory(storeId: string) {
    return await productsAPI.getWithInventory(storeId);
}

/**
 * Get all products with categories, optionally scoped to a store
 */
export async function getAllProducts(storeId?: string) {
    return await productsAPI.getAllWithCategories(storeId);
}

/**
 * Create a new product (optionally scoped to a store)
 */
export async function createProduct(input: { name: string; description?: string; category_id?: number; image_url?: string | null; store_id?: string }) {
    const result = await productsAPI.create(input);
    if (result.success) {
        logAudit({ action: AUDIT_ACTIONS.CREATE, table_name: AUDIT_TABLES.PRODUCTS, new_values: input, store_id: input.store_id, description: `Product "${input.name}" created` });
    }
    return result;
}

/**
 * Create a product for a specific store and automatically provision its inventory row.
 */
export async function createProductForStore(
    storeId: string,
    input: { name: string; description?: string; category_id?: number; image_url?: string | null },
) {
    const result = await productsAPI.create({ ...input, store_id: storeId });
    if (!result.success) return result;

    logAudit({ action: AUDIT_ACTIONS.CREATE, table_name: AUDIT_TABLES.PRODUCTS, new_values: { ...input, store_id: storeId }, store_id: storeId, description: `Product "${input.name}" created for store` });

    await inventoryAPI.addProductToStore(storeId, result.data.id, 0, 0);
    return result;
}

/**
 * Update an existing product
 */
export async function updateProduct(productId: number, input: { name?: string; description?: string; category_id?: number; image_url?: string | null }) {
    const product = await productsAPI.getById(productId);
    const result = await productsAPI.update(productId, input);
    if (result.success) {
        logAudit({ action: AUDIT_ACTIONS.UPDATE, table_name: AUDIT_TABLES.PRODUCTS, record_id: `${productId}`, new_values: input, description: `Product ${product.success ? product.data.name : `with id = ${productId}`} updated` });
    }
    return result;
}

/**
 * Delete a product
 */
export async function deleteProduct(productId: number) {
    const product = await productsAPI.getById(productId);
    const result = await productsAPI.delete(productId);

    if (result.success) {
        logAudit({ action: AUDIT_ACTIONS.DELETE, table_name: AUDIT_TABLES.PRODUCTS, record_id: `${productId}`, description: `Product ${product.success ? product.data.name : `with id = ${productId}`} deleted` });
    }
    return result;
}

/**
 * Upload a product image and return the public URL
 */
export async function uploadProductImage(file: File) {
    return await productsAPI.uploadProductImage(file);
}

// ── Product Recipe operations ───────────────────────────────────────

/**
 * Get recipe for a product (ingredients + quantities)
 */
export async function getProductRecipe(productId: number) {
    return await productsAPI.getRecipe(productId);
}

/**
 * Batch-fetch recipes for multiple products in a single query
 */
export async function batchGetProductRecipes(
    productIds: number[]
): Promise<Record<number, { ingredient_id: string; quantity_required: number }[]>> {
    if (productIds.length === 0) return {};
    const { data, error } = await supabase
        .from('product_recipes')
        .select('product_id, ingredient_id, quantity_required')
        .in('product_id', productIds);
    if (error || !data) return {};
    return data.reduce((acc, row) => {
        (acc[row.product_id] ??= []).push({
            ingredient_id: row.ingredient_id,
            quantity_required: row.quantity_required,
        });
        return acc;
    }, {} as Record<number, { ingredient_id: string; quantity_required: number }[]>);
}

/**
 * Set recipe for a product (replaces all entries)
 */
export async function setProductRecipe(productId: number, items: CreateProductRecipeInput[]) {
    const product = await productsAPI.getById(productId);
    const result = await productsAPI.setRecipe(productId, items);
    if (result.success) {
        logAudit({ action: AUDIT_ACTIONS.UPDATE, table_name: AUDIT_TABLES.PRODUCTS, record_id: `${productId}`, description: `Product recipe for ${product.success ? product.data.name : `product with id = ${productId}`} set` });
    }
    return result;
}

// ── Store Inventory operations (legacy / price management) ──────────

/**
 * Get raw inventory items only (just product_id and stock, no product details)
 */
export async function getStoreInventory(storeId: string) {
    return await inventoryAPI.getInventoryForStore(storeId);
}

/**
 * Get low stock alerts for all stores globally, or optionally by store
 */
export async function getGlobalLowStock(threshold: number = 10, storeId?: string) {
    return await inventoryAPI.getGlobalLowStock(threshold, storeId);
}

/**
 * Update stock level for a product in a store
 */
export async function updateStock(storeId: string, productId: number, currentStock: number, price?: number) {
    const product = await productsAPI.getById(productId);
    const result = await inventoryAPI.updateStock(storeId, productId, currentStock, price);
    if (result.success) {
        logAudit({ action: AUDIT_ACTIONS.UPDATE, table_name: AUDIT_TABLES.INVENTORY_ITEMS, record_id: `${productId}`, store_id: storeId, new_values: { current_stock: currentStock, price }, description: `Stock for product ${product.success ? `${product.data.name}` : `with id = ${productId}`} updated to ${currentStock}` });
    }
    return result;
}

/**
 * Add a product to store's inventory with initial stock
 */
export async function addProductToStore(storeId: string, productId: number, initialStock: number = 0, price: number = 0) {
    const product = await productsAPI.getById(productId);
    const result = await inventoryAPI.addProductToStore(storeId, productId, initialStock, price);
    if (result.success) {
        logAudit({ action: AUDIT_ACTIONS.CREATE, table_name: AUDIT_TABLES.INVENTORY_ITEMS, record_id: `${productId}`, store_id: storeId, new_values: { product_id: productId, current_stock: initialStock, price }, description: `Product ${product.success ? `${product.data.name}` : `with id = ${productId}`} added to store` });

        try {
            // Auto-add product's recipe ingredients to the store's ingredient inventory
            const recipeRes = await getProductRecipe(productId);
            if (recipeRes.success && recipeRes.data && recipeRes.data.length > 0) {
                const storeIngredientsRes = await getStoreIngredients(storeId);
                const currentIngredientIds = new Set(
                    (storeIngredientsRes.success && storeIngredientsRes.data)
                        ? storeIngredientsRes.data.map(i => i.ingredient_id)
                        : []
                );

                for (const item of recipeRes.data) {
                    if (!currentIngredientIds.has(item.ingredient_id)) {
                        await addIngredientToStore(storeId, item.ingredient_id);
                    }
                }
            }
        } catch (err) {
            console.error('Failed to auto-add recipe ingredients', err);
        }
    }
    return result;
}

/**
 * Remove a product from store's inventory
 */
export async function removeProductFromStore(storeId: string, productId: number) {
    const product = await productsAPI.getById(productId);
    const result = await inventoryAPI.removeFromStore(storeId, productId);
    if (result.success) {
        logAudit({ action: AUDIT_ACTIONS.DELETE, table_name: AUDIT_TABLES.INVENTORY_ITEMS, record_id: `${productId}`, store_id: storeId, description: `Product ${product.success ? `${product.data.name}` : `with id = ${productId}`} removed from store` });
    }
    return result;
}

// ── Raw Ingredient operations ───────────────────────────────────────

// ── Per-Store Ingredient Catalog ────────────────────────────────────

/**
 * Get the ingredient catalog for a specific store
 */
export async function getIngredientCatalog(storeId: string) {
    return await ingredientsAPI.getAll(storeId);
}

/** @deprecated Use getIngredientCatalog(storeId) for per-store catalog */
export async function getGlobalIngredients() {
    return await ingredientsAPI.getAll();
}

/**
 * Create a new ingredient for a store
 */
export async function createIngredient(storeId: string, input: { name: string; unit: string }) {
    const result = await ingredientsAPI.create({ ...input, store_id: storeId });
    if (result.success) {
        logAudit({ action: AUDIT_ACTIONS.CREATE, table_name: AUDIT_TABLES.RAW_INGREDIENTS, store_id: storeId, new_values: input, description: `Ingredient "${input.name}" created` });
    }
    return result;
}

/**
 * Update an ingredient
 */
export async function updateIngredient(id: string, input: { name?: string; unit?: string }) {
    const ingredient = await ingredientsAPI.getByID(id);
    const result = await ingredientsAPI.update(id, input);
    if (result.success) {
        logAudit({ action: AUDIT_ACTIONS.UPDATE, table_name: AUDIT_TABLES.RAW_INGREDIENTS, record_id: id, new_values: input, description: `Ingredient ${ingredient.success ? `"${ingredient.data.name}"` : `with id = ${id}`} updated` });
    }
    return result;
}

/**
 * Delete an ingredient
 */
export async function deleteIngredient(id: string) {
    const ingredient = await ingredientsAPI.getByID(id);
    const result = await ingredientsAPI.delete(id);
    if (result.success) {
        logAudit({ action: AUDIT_ACTIONS.DELETE, table_name: AUDIT_TABLES.RAW_INGREDIENTS, record_id: id, description: `Ingredient ${ingredient.success ? `"${ingredient.data.name}"` : `with id = ${id}`} deleted` });
    }
    return result;
}

// ── Per-Store Ingredient Inventory ──────────────────────────────────

/**
 * Get ingredient inventory for a store
 */
export async function getStoreIngredients(storeId: string) {
    return await ingredientsAPI.getInventoryForStore(storeId);
}

/**
 * Add ingredient to store inventory
 */
export async function addIngredientToStore(storeId: string, ingredientId: string, stock = 0, cost = 0) {
    const ingredient = await ingredientsAPI.getByID(ingredientId);
    const result = await ingredientsAPI.addToStore(storeId, ingredientId, stock, cost);
    if (result.success) {
        logAudit({
            action: AUDIT_ACTIONS.CREATE,
            table_name: AUDIT_TABLES.INGREDIENT_INVENTORY,
            record_id: ingredientId,
            store_id: storeId,
            new_values: { ingredient_id: ingredientId, current_stock: stock, cost_per_unit: cost },
            description: `Ingredient ${ingredient.success ? `"${ingredient.data.name}"` : `with id = ${ingredientId}`} added to store inventory`,
        });
    }
    return result;
}

/**
 * Remove ingredient from store inventory
 */
export async function removeIngredientFromStore(storeId: string, ingredientId: string) {
    const ingredient = await ingredientsAPI.getByID(ingredientId);
    const result = await ingredientsAPI.removeFromStore(storeId, ingredientId);
    if (result.success) {
        logAudit({
            action: AUDIT_ACTIONS.DELETE,
            table_name: AUDIT_TABLES.INGREDIENT_INVENTORY,
            record_id: ingredientId,
            store_id: storeId,
            description: `Ingredient ${ingredient.success ? `"${ingredient.data.name}"` : `with id = ${ingredientId}`} removed from store inventory`,
        });
    }
    return result;
}

/**
 * Update ingredient store stock/cost
 */
export async function updateStoreIngredientInventory(storeId: string, ingredientId: string, fields: {
    current_stock?: number;
    cost_per_unit?: number;
    reorder_point?: number;
}) {
    const ingredient = await ingredientsAPI.getByID(ingredientId);
    const result = await ingredientsAPI.updateInventory(storeId, ingredientId, fields);
    if (result.success) {
        logAudit({ action: AUDIT_ACTIONS.UPDATE, table_name: AUDIT_TABLES.INGREDIENT_INVENTORY, record_id: ingredientId, store_id: storeId, new_values: fields, description: `Ingredient ${ingredient.success ? `"${ingredient.data.name}"` : `with id = ${ingredientId}`} updated` });
    }
    return result;
}

// ── Ingredient Usage Logging ────────────────────────────────────────

/**
 * Log batch ingredient usage — auto-deducts stock
 */
export async function logBatchUsage(storeId: string, loggedBy: string, input: {
    product_id: number;
    units_produced: number;
    notes?: string;
    items: {
        ingredient_id: string;
        quantity_used: number;
    }[];
}) {
    return await ingredientsAPI.logBatchUsage(storeId, loggedBy, input);
}

/**
 * Get usage logs for a store
 */
export async function getUsageLogs(storeId: string, options?: {
    productId?: number;
    limit?: number;
    startDate?: string;
    endDate?: string;
}) {
    return await ingredientsAPI.getUsageLogs(storeId, options);
}

/**
 * Perform a raw ingredient stock audit
 */
export async function submitStockAudit(storeId: string, auditType: string, notes: string, auditItems: { ingredientId: string, actualCount: number, previousCount: number, ingredientName: string }[]) {
    for (const item of auditItems) {
        if (item.actualCount !== item.previousCount) {
            const result = await updateStoreIngredientInventory(storeId, item.ingredientId, { current_stock: item.actualCount });
            if (result.success) {
                // Log audit specifically
                await import('@/services/auditService').then(({ logAudit }) => {
                    logAudit({
                        action: 'AUDIT',
                        table_name: 'ingredient_inventory',
                        record_id: item.ingredientId,
                        store_id: storeId,
                        new_values: { current_stock: item.actualCount },
                        old_values: { current_stock: item.previousCount },
                        description: `[${auditType}] Audit for "${item.ingredientName}": ${item.previousCount} -> ${item.actualCount}${notes ? ` - ${notes}` : ''}`
                    });
                });
            }
        }
    }
    return { success: true };
}

/**
 * Get suggested recipe ratios from usage logs
 */
export async function getSuggestedRatios(productId: number) {
    return await ingredientsAPI.getSuggestedRatios(productId);
}

/**
 * Fetch all order_items from COMPLETED orders within a date range to drive Variance Reports
 */
export async function getCompletedOrderItems(storeId: string, options: { startDate: string, endDate: string }) {
    try {
        const { data, error } = await supabase
            .from('order_items')
            .select('product_id, quantity, orders!inner(store_id, created_at, status)')
            .eq('orders.store_id', storeId)
            .eq('orders.status', 'COMPLETED')
            .gte('orders.created_at', options.startDate)
            .lte('orders.created_at', options.endDate);

        if (error) throw error;
        return { success: true, data };
    } catch (error) {
        console.error('[InventoryService] Failed to fetch completed order items:', error);
        return { success: false, error: error };
    }
}

/**
 * Fetch all order_items from COMPLETED orders within a date range across ALL stores
 */
export async function getGlobalCompletedOrderItems(options: { startDate: string, endDate: string }) {
    try {
        const { data, error } = await supabase
            .from('order_items')
            .select('product_id, quantity, orders!inner(store_id, created_at, status)')
            .eq('orders.status', 'COMPLETED')
            .gte('orders.created_at', options.startDate)
            .lte('orders.created_at', options.endDate);

        if (error) throw error;
        return { success: true, data };
    } catch (error) {
        console.error('[InventoryService] Failed to fetch global completed order items:', error);
        return { success: false, error: error };
    }
}
