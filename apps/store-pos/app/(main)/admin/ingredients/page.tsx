'use client';

import { useState, useEffect, useCallback } from 'react';
import type { RawIngredient } from '@hopper/types';
import { Plus, Search, Beaker, Edit2, Trash2, Loader2, Package } from 'lucide-react';
import { getGlobalIngredients, createGlobalIngredient, updateGlobalIngredient, deleteGlobalIngredient } from '@/services/inventoryService';
import AdminIngredientModal from './components/AdminIngredientModal';
import { usePermission, PagePermissions } from '@/contexts/PermissionContext';

export default function AdminIngredientsPage() {
    const { hasPermission } = usePermission();
    const canEdit = hasPermission('edit', PagePermissions.PRODUCTS);
    const [ingredients, setIngredients] = useState<RawIngredient[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');

    const [showModal, setShowModal] = useState(false);
    const [editingIngredient, setEditingIngredient] = useState<RawIngredient | null>(null);

    const loadIngredients = useCallback(async () => {
        setLoading(true);
        const result = await getGlobalIngredients();
        if (result.success) setIngredients(result.data);
        setLoading(false);
    }, []);

    // eslint-disable-next-line react-hooks/set-state-in-effect
    useEffect(() => { loadIngredients(); }, [loadIngredients]);

    const handleSaveIngredient = async (data: { name: string; unit: string; }) => {
        if (editingIngredient) {
            const result = await updateGlobalIngredient(editingIngredient.id, data);
            if (!result.success) throw new Error(result.error);
        } else {
            const result = await createGlobalIngredient(data);
            if (!result.success) throw new Error(result.error);
        }
        setShowModal(false);
        setEditingIngredient(null);
        loadIngredients();
    };

    const handleDelete = async (ingredient: RawIngredient) => {
        if (!confirm(`Delete "${ingredient.name}" from the global catalog? This will remove it from ALL stores and recipes.`)) return;
        const result = await deleteGlobalIngredient(ingredient.id);
        if (result.success) loadIngredients();
    };

    const filtered = ingredients.filter(i =>
        i.name.toLowerCase().includes(search.toLowerCase())
    );

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <Loader2 size={32} className="animate-spin text-gray-400" />
            </div>
        );
    }

    return (
        <div className="p-6 max-w-5xl mx-auto">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Global Ingredients Catalog</h1>
                    <p className="text-sm text-gray-500 mt-1">Manage all raw materials available across all stores</p>
                </div>
                {canEdit && (
                    <button
                        onClick={() => { setEditingIngredient(null); setShowModal(true); }}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--accent)] text-white font-bold hover:bg-black transition-all text-sm"
                    >
                        <Plus size={16} />
                        Add Ingredient
                    </button>
                )}
            </div>

            {/* Search */}
            <div className="relative mb-6">
                <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search ingredients..."
                    className="w-full pl-11 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)] transition-all"
                />
            </div>

            {/* Ingredients List */}
            {filtered.length === 0 ? (
                <div className="text-center py-16 bg-white rounded-2xl border border-gray-100">
                    <Beaker size={48} className="mx-auto text-gray-300 mb-4" />
                    <h3 className="text-lg font-semibold text-gray-500">No ingredients found</h3>
                    <p className="text-sm text-gray-400 mt-1">Create raw materials to use in product recipes</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filtered.map(ingredient => (
                        <div key={ingredient.id} className="bg-white rounded-xl border border-gray-100 p-4 flex items-center gap-4 hover:border-gray-200 transition-all">
                            {/* Icon */}
                            <div className="w-10 h-10 rounded-xl bg-gray-50 flex items-center justify-center flex-shrink-0">
                                <Package size={18} className="text-gray-400" />
                            </div>

                            {/* Info */}
                            <div className="flex-1 min-w-0">
                                <h3 className="font-semibold text-gray-900 truncate">{ingredient.name}</h3>
                                <p className="text-xs text-gray-500 mt-0.5">Unit: {ingredient.unit}</p>
                            </div>

                            {/* Actions */}
                            {canEdit && (
                                <div className="flex gap-1 flex-shrink-0">
                                    <button onClick={() => { setEditingIngredient(ingredient); setShowModal(true); }} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-lg transition-colors">
                                        <Edit2 size={15} />
                                    </button>
                                    <button onClick={() => handleDelete(ingredient)} className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                                        <Trash2 size={15} />
                                    </button>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* Modal */}
            {showModal && (
                <AdminIngredientModal
                    ingredient={editingIngredient}
                    onClose={() => { setShowModal(false); setEditingIngredient(null); }}
                    onSave={handleSaveIngredient}
                />
            )}
        </div>
    );
}
