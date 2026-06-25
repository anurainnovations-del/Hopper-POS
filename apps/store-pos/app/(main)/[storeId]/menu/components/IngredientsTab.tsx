'use client';

import { useState, useEffect, useCallback } from 'react';
import type { RawIngredient } from '@hopper/types';
import { Plus, Search, Beaker, Edit2, Trash2, Loader2, Package, X, Check } from 'lucide-react';
import { getIngredientCatalog, createIngredient, updateIngredient, deleteIngredient } from '@/services/inventoryService';
import { usePermission, PagePermissions } from '@/contexts/PermissionContext';

interface IngredientModalProps {
    ingredient: RawIngredient | null;
    storeId: string;
    onClose: () => void;
    onSave: (data: { name: string; unit: string }) => Promise<void>;
}

function IngredientModal({ ingredient, onClose, onSave }: IngredientModalProps) {
    const [form, setForm] = useState({ name: '', unit: 'pcs' });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (ingredient) setForm({ name: ingredient.name, unit: ingredient.unit });
    }, [ingredient]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setError(null);
        try { await onSave(form); }
        catch (err) { setError(err instanceof Error ? err.message : 'Failed to save'); }
        finally { setSaving(false); }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col">
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-purple-50 rounded-xl flex items-center justify-center">
                            <Beaker size={20} className="text-purple-600" />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-gray-900">{ingredient ? 'Edit Ingredient' : 'New Ingredient'}</h3>
                            <p className="text-xs text-gray-500">Store ingredient catalog</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-50"><X size={20} /></button>
                </div>
                <div className="p-6">
                    <form id="ingredient-form" onSubmit={handleSubmit} className="space-y-4">
                        {error && <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">{error}</div>}
                        <div>
                            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Name <span className="text-red-500">*</span></label>
                            <input
                                required
                                type="text"
                                value={form.name}
                                onChange={e => setForm({ ...form, name: e.target.value })}
                                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-base min-h-[48px] focus:outline-none focus:ring-2 focus:ring-purple-500 focus:bg-white"
                                placeholder="e.g. Cooking Oil"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Unit <span className="text-red-500">*</span></label>
                            <select
                                required
                                value={form.unit}
                                onChange={e => setForm({ ...form, unit: e.target.value })}
                                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-base min-h-[48px] focus:outline-none focus:ring-2 focus:ring-purple-500 focus:bg-white appearance-none"
                            >
                                <option value="pcs">Pieces (pcs)</option>
                                <option value="kg">Kilograms (kg)</option>
                                <option value="g">Grams (g)</option>
                                <option value="L">Liters (L)</option>
                                <option value="ml">Milliliters (ml)</option>
                                <option value="packs">Packs</option>
                                <option value="boxes">Boxes</option>
                            </select>
                        </div>
                    </form>
                </div>
                <div className="px-6 py-4 border-t border-gray-100 flex gap-3 bg-gray-50/50">
                    <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-medium hover:bg-white">Cancel</button>
                    <button type="submit" form="ingredient-form" disabled={saving} className="flex-1 px-4 py-2.5 rounded-xl bg-purple-600 text-white font-bold hover:bg-black flex items-center justify-center gap-2 disabled:opacity-70">
                        {saving ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
                        {ingredient ? 'Save Changes' : 'Create'}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default function IngredientsTab({ storeId }: { storeId: string }) {
    const { hasPermission } = usePermission();
    const canEdit = hasPermission('edit', PagePermissions.PRODUCTS);
    const [ingredients, setIngredients] = useState<RawIngredient[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [editingIngredient, setEditingIngredient] = useState<RawIngredient | null>(null);
    const [deletingIngredient, setDeletingIngredient] = useState<RawIngredient | null>(null);

    const loadIngredients = useCallback(async () => {
        setLoading(true);
        const result = await getIngredientCatalog(storeId);
        if (result.success) setIngredients(result.data);
        setLoading(false);
    }, [storeId]);

    useEffect(() => { loadIngredients(); }, [loadIngredients]);

    const handleSave = async (data: { name: string; unit: string }) => {
        if (editingIngredient) {
            const result = await updateIngredient(editingIngredient.id, data);
            if (!result.success) throw new Error(result.error);
        } else {
            const result = await createIngredient(storeId, data);
            if (!result.success) throw new Error(result.error);
        }
        setShowModal(false);
        setEditingIngredient(null);
        loadIngredients();
    };

    const handleDelete = async (ingredient: RawIngredient) => {
        const result = await deleteIngredient(ingredient.id);
        if (result.success) {
            setDeletingIngredient(null);
            loadIngredients();
        }
    };

    const filtered = ingredients.filter(i => i.name.toLowerCase().includes(search.toLowerCase()));

    if (loading) return <div className="flex items-center justify-center h-64"><Loader2 size={32} className="animate-spin text-purple-400" /></div>;

    return (
        <div className="max-w-4xl">
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h2 className="text-lg font-bold text-gray-900">Ingredient Catalog</h2>
                    <p className="text-sm text-gray-500 mt-0.5">Raw materials available for recipes in this store</p>
                </div>
                {canEdit && (
                    <button
                        onClick={() => { setEditingIngredient(null); setShowModal(true); }}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-600 text-white font-bold hover:bg-black transition-all text-sm"
                    >
                        <Plus size={16} /> Add Ingredient
                    </button>
                )}
            </div>

            <div className="relative mb-6">
                <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                    type="text"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Search ingredients..."
                    className="w-full pl-11 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all"
                />
            </div>

            {filtered.length === 0 ? (
                <div className="text-center py-16 bg-white rounded-2xl border border-gray-100">
                    <Beaker size={48} className="mx-auto text-gray-300 mb-4" />
                    <h3 className="text-lg font-semibold text-gray-500">No ingredients found</h3>
                    <p className="text-sm text-gray-400 mt-1">
                        {search ? 'Try a different search term.' : 'Add raw ingredients to build product recipes.'}
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filtered.map(ingredient => (
                        <div key={ingredient.id} className="bg-white rounded-xl border border-gray-100 p-4 flex items-center gap-4 hover:border-gray-200 transition-all">
                            <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center flex-shrink-0">
                                <Package size={18} className="text-purple-400" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <h3 className="font-semibold text-gray-900 truncate">{ingredient.name}</h3>
                                <p className="text-xs text-gray-500 mt-0.5">Unit: {ingredient.unit}</p>
                            </div>
                            {canEdit && (
                                <div className="flex gap-1 flex-shrink-0">
                                    <button onClick={() => { setEditingIngredient(ingredient); setShowModal(true); }} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-lg transition-colors">
                                        <Edit2 size={15} />
                                    </button>
                                    <button onClick={() => setDeletingIngredient(ingredient)} className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                                        <Trash2 size={15} />
                                    </button>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {showModal && (
                <IngredientModal
                    ingredient={editingIngredient}
                    storeId={storeId}
                    onClose={() => { setShowModal(false); setEditingIngredient(null); }}
                    onSave={handleSave}
                />
            )}

            {deletingIngredient && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
                        <div className="px-6 pt-6 pb-4 text-center">
                            <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-3">
                                <Trash2 size={24} className="text-red-500" />
                            </div>
                            <h3 className="text-lg font-bold text-gray-900">Delete Ingredient?</h3>
                            <p className="text-sm text-gray-500 mt-1">
                                Delete <span className="font-semibold">&ldquo;{deletingIngredient.name}&rdquo;</span>? Products using this in their recipe will be affected.
                            </p>
                        </div>
                        <div className="flex gap-3 p-6 pt-2">
                            <button onClick={() => setDeletingIngredient(null)} className="flex-1 py-2.5 px-4 border-2 border-gray-200 text-gray-700 rounded-xl font-semibold text-sm hover:bg-gray-50 transition-all cursor-pointer">Cancel</button>
                            <button onClick={() => handleDelete(deletingIngredient)} className="flex-1 py-2.5 px-4 bg-red-500 text-white rounded-xl font-semibold text-sm hover:bg-red-600 transition-all cursor-pointer">Delete</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
