'use client';

import { useState, useEffect, useCallback } from 'react';
import { getStoreIngredients, updateStoreIngredientInventory } from '@/services/inventoryService';
import { Loader2, Package, Edit2, Save, X, AlertTriangle, AlertCircle } from 'lucide-react';

interface IngredientRow {
    ingredient_id: string;
    name: string;
    unit: string;
    current_stock: number;
    cost_per_unit: number;
    reorder_point: number;
}

interface EditState {
    current_stock: string;
    cost_per_unit: string;
    reorder_point: string;
}

export default function IngredientStockTab({ storeId }: { storeId: string }) {
    const [ingredients, setIngredients] = useState<IngredientRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editState, setEditState] = useState<EditState>({ current_stock: '', cost_per_unit: '', reorder_point: '' });
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);

    const loadIngredients = useCallback(async () => {
        setLoading(true);
        const result = await getStoreIngredients(storeId);
        if (result.success) {
            setIngredients(result.data.map((i: any) => ({
                ingredient_id: i.ingredient_id,
                name: i.ingredient.name,
                unit: i.ingredient.unit,
                current_stock: i.current_stock ?? 0,
                cost_per_unit: i.cost_per_unit ?? 0,
                reorder_point: i.reorder_point ?? 0,
            })));
        } else {
            setError('Failed to load ingredient stock');
        }
        setLoading(false);
    }, [storeId]);

    useEffect(() => { loadIngredients(); }, [loadIngredients]);

    const startEdit = (ing: IngredientRow) => {
        setEditingId(ing.ingredient_id);
        setSaveError(null);
        setEditState({
            current_stock: ing.current_stock.toString(),
            cost_per_unit: ing.cost_per_unit.toFixed(2),
            reorder_point: ing.reorder_point.toString(),
        });
    };

    const cancelEdit = () => {
        setEditingId(null);
        setSaveError(null);
    };

    const handleSave = async (ingredientId: string) => {
        setSaving(true);
        setSaveError(null);
        const result = await updateStoreIngredientInventory(storeId, ingredientId, {
            current_stock: parseFloat(editState.current_stock) || 0,
            cost_per_unit: parseFloat(editState.cost_per_unit) || 0,
            reorder_point: parseFloat(editState.reorder_point) || 0,
        });
        if (result.success) {
            setEditingId(null);
            loadIngredients();
        } else {
            setSaveError(result.error || 'Failed to save');
        }
        setSaving(false);
    };

    if (loading) return <div className="flex h-64 items-center justify-center"><Loader2 size={32} className="animate-spin text-purple-400" /></div>;

    return (
        <div className="max-w-4xl">
            <div className="mb-6">
                <h2 className="text-lg font-bold text-gray-900">Ingredient Stock</h2>
                <p className="text-sm text-gray-500 mt-0.5">View and adjust stock levels for raw ingredients</p>
            </div>

            {error && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2">
                    <AlertTriangle size={16} className="text-red-500 flex-shrink-0" />
                    <span className="text-red-600 text-sm">{error}</span>
                </div>
            )}

            {ingredients.length === 0 ? (
                <div className="text-center py-16 bg-white rounded-2xl border border-gray-100">
                    <Package size={48} className="mx-auto text-gray-300 mb-4" />
                    <h3 className="text-lg font-semibold text-gray-500">No ingredients in store</h3>
                    <p className="text-sm text-gray-400 mt-1">Add ingredients via the Menu &rarr; Ingredients tab first.</p>
                </div>
            ) : (
                <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                    <table className="w-full">
                        <thead>
                            <tr className="border-b border-gray-100 bg-gray-50/50">
                                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Ingredient</th>
                                <th className="px-6 py-4 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Current Stock</th>
                                <th className="px-6 py-4 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Cost / Unit</th>
                                <th className="px-6 py-4 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Reorder Point</th>
                                <th className="px-6 py-4 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                                <th className="px-6 py-4 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {ingredients.map(ing => {
                                const isEditing = editingId === ing.ingredient_id;
                                const isLow = ing.current_stock <= ing.reorder_point && ing.reorder_point > 0;
                                const isOut = ing.current_stock === 0;

                                return (
                                    <tr key={ing.ingredient_id} className={`transition-colors ${isEditing ? 'bg-purple-50/40' : 'hover:bg-gray-50/50'}`}>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-lg bg-purple-50 flex items-center justify-center flex-shrink-0">
                                                    <Package size={14} className="text-purple-400" />
                                                </div>
                                                <div>
                                                    <span className="font-semibold text-gray-900 block">{ing.name}</span>
                                                    <span className="text-xs text-gray-400">{ing.unit}</span>
                                                </div>
                                            </div>
                                        </td>

                                        {isEditing ? (
                                            <>
                                                <td className="px-6 py-3 text-right">
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="any"
                                                        value={editState.current_stock}
                                                        onChange={e => setEditState(s => ({ ...s, current_stock: e.target.value }))}
                                                        className="w-28 px-3 py-1.5 text-right border border-purple-300 rounded-lg text-sm bg-white font-bold focus:outline-none focus:ring-2 focus:ring-purple-400"
                                                    />
                                                </td>
                                                <td className="px-6 py-3 text-right">
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="0.01"
                                                        value={editState.cost_per_unit}
                                                        onChange={e => setEditState(s => ({ ...s, cost_per_unit: e.target.value }))}
                                                        className="w-28 px-3 py-1.5 text-right border border-purple-300 rounded-lg text-sm bg-white font-bold focus:outline-none focus:ring-2 focus:ring-purple-400"
                                                    />
                                                </td>
                                                <td className="px-6 py-3 text-right">
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="any"
                                                        value={editState.reorder_point}
                                                        onChange={e => setEditState(s => ({ ...s, reorder_point: e.target.value }))}
                                                        className="w-28 px-3 py-1.5 text-right border border-purple-300 rounded-lg text-sm bg-white font-bold focus:outline-none focus:ring-2 focus:ring-purple-400"
                                                    />
                                                </td>
                                                <td className="px-6 py-3 text-right">
                                                    {saveError && (
                                                        <div className="flex items-center justify-end gap-1 text-red-500 text-xs">
                                                            <AlertCircle size={12} /> {saveError}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-6 py-3 text-right">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <button onClick={cancelEdit} className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">
                                                            <X size={15} />
                                                        </button>
                                                        <button onClick={() => handleSave(ing.ingredient_id)} disabled={saving} className="flex items-center gap-1 px-3 py-1.5 bg-purple-600 text-white rounded-lg text-xs font-bold hover:bg-purple-700 disabled:opacity-50 transition-colors">
                                                            {saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />} Save
                                                        </button>
                                                    </div>
                                                </td>
                                            </>
                                        ) : (
                                            <>
                                                <td className="px-6 py-4 text-right">
                                                    <span className={`font-bold tabular-nums ${isOut ? 'text-red-600' : isLow ? 'text-amber-600' : 'text-gray-900'}`}>
                                                        {ing.current_stock}
                                                    </span>
                                                    <span className="text-xs text-gray-400 ml-1">{ing.unit}</span>
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <span className="text-gray-700 tabular-nums">₱{ing.cost_per_unit.toFixed(2)}</span>
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <span className="text-gray-500 tabular-nums">{ing.reorder_point} {ing.unit}</span>
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    {isOut ? (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700">Out of Stock</span>
                                                    ) : isLow ? (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-700">Low Stock</span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700">OK</span>
                                                    )}
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <button onClick={() => startEdit(ing)} className="p-2 text-gray-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors">
                                                        <Edit2 size={15} />
                                                    </button>
                                                </td>
                                            </>
                                        )}
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
