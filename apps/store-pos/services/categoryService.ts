import { supabase } from '@/utils/supabase/client';
import type { ProductCategory } from '@hopper/types';

// Predefined colors for categories
const CATEGORY_COLORS = [
    '#FF6B6B', // Red
    '#4ECDC4', // Teal
    '#45B7D1', // Blue
    '#96CEB4', // Green
    '#FFEAA7', // Yellow
    '#DDA0DD', // Plum
    '#98D8C8', // Mint
    '#F7DC6F', // Gold
    '#BB8FCE', // Purple
    '#85C1E9', // Light Blue
];

// Get a consistent color for a category based on its id
export function getCategoryColor(categoryId: number): string {
    return CATEGORY_COLORS[categoryId % CATEGORY_COLORS.length];
}

// Fetch all product categories
export async function getCategories(): Promise<ProductCategory[]> {
    const { data, error } = await supabase
        .from('product_categories')
        .select('*')
        .order('name');

    if (error) {
        console.error('Error fetching categories:', error);
        throw error;
    }

    return data || [];
}

// Create a new category
export async function createCategory(name: string): Promise<ProductCategory> {
    const { data, error } = await supabase
        .from('product_categories')
        .insert({ name })
        .select()
        .single();

    if (error) {
        console.error('Error creating category:', error);
        throw error;
    }

    return data;
}

// Delete a category
export async function deleteCategory(id: number): Promise<void> {
    const { error } = await supabase
        .from('product_categories')
        .delete()
        .eq('id', id);

    if (error) {
        console.error('Error deleting category:', error);
        throw error;
    }
}

// Update a category
export async function updateCategory(id: number, name: string): Promise<ProductCategory> {
    const { data, error } = await supabase
        .from('product_categories')
        .update({ name, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();

    if (error) {
        console.error('Error updating category:', error);
        throw error;
    }

    return data;
}
