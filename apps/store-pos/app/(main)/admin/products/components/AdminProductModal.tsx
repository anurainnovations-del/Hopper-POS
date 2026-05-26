'use client';

import { useState, useEffect } from 'react';
import type { ProductCategory, ProductWithInventory, RawIngredient } from '@hopper/types';
import { Package, X, Loader2, Plus, Trash2, Sparkles } from 'lucide-react';
import { getCategoryColor } from '@/services/categoryService';
import {
    createProduct, updateProduct, uploadProductImage,
    getGlobalIngredients, getProductRecipe, setProductRecipe, getSuggestedRatios,
} from '@/services/inventoryService';
import { fetchModifierGroups, fetchProductModifierGroups, setProductModifierGroups } from '@/services/modifierService';
import type { ModifierGroup } from '@hopper/types';
import ImagePicker from '@/components/ImagePicker';

interface RecipeRow {
    ingredient_id: string;
    quantity_required: string;
    suggested?: number;
}

interface AdminProductModalProps {
    product: ProductWithInventory | null;
    categories: ProductCategory[];
    onClose: () => void;
    onSave: () => void;
}

export default function AdminProductModal({
    product,
    categories,
    onClose,
    onSave
}: AdminProductModalProps) {
    const [form, setForm] = useState({
        name: '',
        category_id: '' as string | number,
        description: '',
        image_url: '',
    });
    const [selectedImage, setSelectedImage] = useState<File | null>(null);
    const [recipe, setRecipe] = useState<RecipeRow[]>([]);
    const [ingredients, setIngredients] = useState<RawIngredient[]>([]);
    const [allModifierGroups, setAllModifierGroups] = useState<ModifierGroup[]>([]);
    const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([]);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Load global data (ingredients and modifier groups)
    useEffect(() => {
        const load = async () => {
            const [ingResult, modResult] = await Promise.all([
                getGlobalIngredients(),
                fetchModifierGroups()
            ]);
            if (ingResult.success) setIngredients(ingResult.data);
            if (modResult.success) setAllModifierGroups(modResult.data);
        };
        load();
    }, []);

    // Populate form + load recipe when editing
    useEffect(() => {
        if (product) {
            setForm({
                name: product.name || '',
                category_id: product.category_id || '',
                description: product.description || '',
                image_url: product.image_url || '',
            });
            const loadExtras = async () => {
                const [recipeResult, modResult] = await Promise.all([
                    getProductRecipe(product.id),
                    fetchProductModifierGroups(product.id)
                ]);

                if (recipeResult.success && recipeResult.data.length > 0) {
                    const rows: RecipeRow[] = recipeResult.data.map((r: { ingredient_id: string; quantity_required: number }) => ({
                        ingredient_id: r.ingredient_id,
                        quantity_required: r.quantity_required.toString(),
                    }));
                    const suggestedResult = await getSuggestedRatios(product.id);
                    if (suggestedResult.success && suggestedResult.data) {
                        for (const suggestion of suggestedResult.data) {
                            const row = rows.find(r => r.ingredient_id === suggestion.ingredient_id);
                            if (row && suggestion.suggested_ratio > 0) {
                                row.suggested = suggestion.suggested_ratio;
                            }
                        }
                    }
                    setRecipe(rows);
                }

                if (modResult.success) {
                    setSelectedGroupIds(modResult.data.map(g => g.id));
                }
            };
            loadExtras();
        } else {
            setForm({ name: '', category_id: '', description: '', image_url: '' });
            setRecipe([]);
            setSelectedGroupIds([]);
        }
    }, [product]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setError(null);

        try {
            let imageUrl: string | undefined = form.image_url || undefined;
            if (selectedImage) {
                const uploadResult = await uploadProductImage(selectedImage);
                if (!uploadResult.success) throw new Error(uploadResult.error || 'Failed to upload image');
                imageUrl = uploadResult.data;
            }

            const input = {
                name: form.name,
                description: form.description || undefined,
                category_id: form.category_id ? Number(form.category_id) : undefined,
                image_url: imageUrl || null,
            };

            const result = product
                ? await updateProduct(product.id, input)
                : await createProduct(input);

            if (!result.success) throw new Error(result.error || 'Failed to save product');

            // Save recipe
            const productId = result.data.id;
            const validRecipe = recipe.filter(r => r.ingredient_id && parseFloat(r.quantity_required) > 0);
            
            await Promise.all([
                setProductRecipe(productId, validRecipe.map(r => ({
                    ingredient_id: r.ingredient_id,
                    quantity_required: parseFloat(r.quantity_required),
                }))),
                setProductModifierGroups(productId, selectedGroupIds)
            ]);

            onSave();
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : 'Failed to save product';
            setError(message);
        } finally {
            setSaving(false);
        }
    };

    const addRecipeRow = () => {
        setRecipe([...recipe, { ingredient_id: '', quantity_required: '' }]);
    };

    const removeRecipeRow = (index: number) => {
        setRecipe(recipe.filter((_, i) => i !== index));
    };

    const updateRecipeRow = (index: number, field: keyof RecipeRow, value: string) => {
        const updated = [...recipe];
        updated[index] = { ...updated[index], [field]: value };
        setRecipe(updated);
    };

    const applySuggested = (index: number) => {
        const row = recipe[index];
        if (row.suggested) {
            updateRecipeRow(index, 'quantity_required', row.suggested.toFixed(4));
        }
    };

    const toggleModifierGroup = (groupId: string) => {
        setSelectedGroupIds(prev => 
            prev.includes(groupId) 
                ? prev.filter(id => id !== groupId)
                : [...prev, groupId]
        );
    };

    const getIngredientUnit = (id: string) => ingredients.find(i => i.id === id)?.unit || '';
    const selectedCategory = categories.find(c => c.id === Number(form.category_id));
    const usedIngredientIds = new Set(recipe.map(r => r.ingredient_id));

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-(--accent)/10 rounded-xl flex items-center justify-center">
                            <Package size={20} className="text-accent" />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-gray-900">
                                {product ? 'Edit Product' : 'Add New Product'}
                            </h3>
                            <p className="text-xs text-gray-500">Global product catalog</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-50">
                        <X size={20} />
                    </button>
                </div>

                <div className="overflow-y-auto p-6">
                    <form id="admin-product-form" onSubmit={handleSubmit} className="space-y-5">
                        {error && (
                            <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">{error}</div>
                        )}

                        <div>
                            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                                Product Name <span className="text-red-500">*</span>
                            </label>
                            <input
                                required
                                type="text"
                                value={form.name}
                                onChange={(e) => setForm({ ...form, name: e.target.value })}
                                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-base min-h-[48px] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:bg-white"
                                placeholder="e.g. Classic Burger"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Category</label>
                            <div className="relative">
                                {selectedCategory && (
                                    <div
                                        className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full"
                                        style={{ backgroundColor: getCategoryColor(selectedCategory.id) }}
                                    />
                                )}
                                <select
                                    value={form.category_id}
                                    onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                                    className={`w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-base min-h-[48px] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:bg-white appearance-none ${selectedCategory ? 'pl-8' : ''}`}
                                >
                                    <option value="">Select a category</option>
                                    {categories.map((cat) => (
                                        <option key={cat.id} value={cat.id}>{cat.name || 'Unnamed'}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Description</label>
                            <textarea
                                value={form.description}
                                onChange={(e) => setForm({ ...form, description: e.target.value })}
                                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-base min-h-[48px] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:bg-white custom-scrollbar"
                                rows={3}
                                placeholder="Brief description..."
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Product Image</label>
                            <ImagePicker
                                currentImageUrl={form.image_url}
                                onImageSelect={(file: File) => { setSelectedImage(file); }}
                                onImageRemove={() => { setForm({ ...form, image_url: '' }); setSelectedImage(null); }}
                                loading={saving}
                            />
                        </div>

                        {/* ── Recipe Section ── */}
                        <div className="border-t border-gray-100 pt-5">
                            <div className="flex items-center justify-between mb-3">
                                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider">
                                    Recipe (Ingredients)
                                </label>
                                <button
                                    type="button"
                                    onClick={addRecipeRow}
                                    className="flex items-center gap-1 text-xs font-semibold text-amber-600 hover:text-amber-700 transition-colors"
                                >
                                    <Plus size={14} /> Add Ingredient
                                </button>
                            </div>

                            {recipe.length === 0 ? (
                                <p className="text-xs text-gray-400 py-3 text-center bg-gray-50 rounded-lg">
                                    No recipe defined — click &quot;Add Ingredient&quot; to start
                                </p>
                            ) : (
                                <div className="space-y-2">
                                    {recipe.map((row, idx) => (
                                        <div key={idx} className="flex items-start gap-2 bg-gray-50 rounded-lg p-3">
                                            <div className="flex-1">
                                                <select
                                                    value={row.ingredient_id}
                                                    onChange={(e) => updateRecipeRow(idx, 'ingredient_id', e.target.value)}
                                                    className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-base min-h-[48px] focus:outline-none focus:ring-2 focus:ring-amber-500/30 appearance-none"
                                                >
                                                    <option value="">Select ingredient</option>
                                                    {ingredients
                                                        .filter(i => i.id === row.ingredient_id || !usedIngredientIds.has(i.id))
                                                        .map(i => (
                                                            <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>
                                                        ))}
                                                </select>
                                            </div>
                                            <div className="w-24">
                                                <input
                                                    type="text"
                                                    inputMode="decimal"
                                                    value={row.quantity_required}
                                                    onChange={(e) => {
                                                        if (e.target.value === '' || /^\d*\.?\d*$/.test(e.target.value)) {
                                                            updateRecipeRow(idx, 'quantity_required', e.target.value);
                                                        }
                                                    }}
                                                    placeholder="Qty"
                                                    className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-base min-h-[48px] text-center focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                                                />
                                                {row.ingredient_id && (
                                                    <p className="text-[10px] text-gray-400 text-center mt-0.5">
                                                        {getIngredientUnit(row.ingredient_id)}
                                                    </p>
                                                )}
                                            </div>
                                            {row.suggested && row.suggested > 0 ? (
                                                <button
                                                    type="button"
                                                    onClick={() => applySuggested(idx)}
                                                    className="flex items-center gap-1 px-2 py-2 text-[10px] font-bold text-purple-600 bg-purple-50 rounded-lg hover:bg-purple-100 transition-colors whitespace-nowrap"
                                                    title={`Suggested: ${row.suggested.toFixed(4)} (from usage logs)`}
                                                >
                                                    <Sparkles size={10} />
                                                    {row.suggested.toFixed(2)}
                                                </button>
                                            ) : null}
                                            <button
                                                type="button"
                                                onClick={() => removeRecipeRow(idx)}
                                                className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    ))}
                                 </div>
                            )}
                        </div>

                        {/* ── Modifier Groups Section ── */}
                        <div className="border-t border-gray-100 pt-5">
                            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
                                Modifier Groups (Add-ons)
                            </label>
                            
                            {allModifierGroups.length === 0 ? (
                                <p className="text-xs text-gray-400 py-3 text-center bg-gray-50 rounded-lg">
                                    No modifier groups available. Create them in Admin &gt; Modifiers
                                </p>
                            ) : (
                                <div className="grid grid-cols-2 gap-2 max-h-[160px] overflow-y-auto p-1 custom-scrollbar">
                                    {allModifierGroups.map(group => {
                                        const isSelected = selectedGroupIds.includes(group.id);
                                        return (
                                            <button
                                                key={group.id}
                                                type="button"
                                                onClick={() => toggleModifierGroup(group.id)}
                                                className={`flex items-center gap-2 p-2.5 rounded-xl border-2 transition-all text-left ${
                                                    isSelected 
                                                        ? 'border-[var(--accent)] bg-[var(--accent)]/5 text-gray-900' 
                                                        : 'border-gray-100 hover:border-gray-200 text-gray-500'
                                                }`}
                                            >
                                                <div className={`w-5 h-5 rounded flex items-center justify-center border-2 transition-all ${
                                                    isSelected ? 'bg-[var(--accent)] border-[var(--accent)] text-white' : 'border-gray-300'
                                                }`}>
                                                    {isSelected && <Package size={12} />}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-xs font-bold truncate">{group.name}</p>
                                                    {group.required && <p className="text-[9px] text-amber-600 font-bold uppercase">Required</p>}
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </form>
                </div>

                <div className="px-6 py-4 border-t border-gray-100 flex gap-3 bg-gray-50/50">
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-medium hover:bg-white"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        form="admin-product-form"
                        disabled={saving}
                        className="flex-1 px-4 py-2.5 rounded-xl bg-accent text-white font-bold hover:bg-black flex items-center justify-center gap-2 disabled:opacity-70"
                    >
                        {saving ? <Loader2 size={18} className="animate-spin" /> : null}
                        {product ? 'Save Changes' : 'Create Product'}
                    </button>
                </div>
            </div>
        </div>
    );
}
