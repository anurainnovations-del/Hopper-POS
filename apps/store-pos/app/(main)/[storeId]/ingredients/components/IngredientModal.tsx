'use client';

import { useState, useEffect } from 'react';
import { X, Save, Loader2, Beaker } from 'lucide-react';
import type { RawIngredient, IngredientInventory } from '@hopper/types';

const UNITS = ['pcs', 'kg', 'g', 'L', 'ml', 'cups', 'tbsp', 'tsp', 'oz', 'lbs'];

type StoreIngredient = IngredientInventory & { ingredient: RawIngredient };

interface IngredientModalProps {
    ingredient: StoreIngredient | null;
    onClose: () => void;
    onSave: (data: {
        name: string;
        unit: string;
        current_stock: number;
        cost_per_unit: number;
        reorder_point: number;
    }) => Promise<void>;
}

export default function IngredientModal({ ingredient, onClose, onSave }: IngredientModalProps) {
    const [form, setForm] = useState({
        name: '',
        unit: 'pcs',
        current_stock: '0',
        cost_per_unit: '0.00',
        reorder_point: '0',
    });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (ingredient) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setForm({
                name: ingredient.ingredient.name,
                unit: ingredient.ingredient.unit,
                current_stock: ingredient.current_stock.toString(),
                cost_per_unit: ingredient.cost_per_unit.toFixed(2),
                reorder_point: ingredient.reorder_point.toString(),
            });
        } else {
            setForm({ name: '', unit: 'pcs', current_stock: '0', cost_per_unit: '0.00', reorder_point: '0' });
        }
        setError(null);
    }, [ingredient]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setError(null);
        try {
            await onSave({
                name: form.name,
                unit: form.unit,
                current_stock: parseFloat(form.current_stock) || 0,
                cost_per_unit: parseFloat(form.cost_per_unit) || 0,
                reorder_point: parseFloat(form.reorder_point) || 0,
            });
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Failed to save ingredient');
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-amber-50 rounded-xl flex items-center justify-center">
                            <Beaker size={20} className="text-amber-600" />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-gray-900">
                                {ingredient ? 'Edit Ingredient' : 'Add Ingredient'}
                            </h3>
                            <p className="text-xs text-gray-500">Raw material for product recipes</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-50 transition-colors">
                        <X size={20} />
                    </button>
                </div>

                {/* Form */}
                <div className="overflow-y-auto p-6">
                    <form id="ingredient-form" onSubmit={handleSubmit} className="space-y-5">
                        {error && (
                            <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">{error}</div>
                        )}

                        {/* Name */}
                        <div>
                            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                                Ingredient Name <span className="text-red-500">*</span>
                            </label>
                            <input
                                required
                                type="text"
                                value={form.name}
                                onChange={(e) => setForm({ ...form, name: e.target.value })}
                                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-base min-h-[48px] focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:bg-white transition-all"
                                placeholder="e.g. Cooking Oil"
                            />
                        </div>

                        {/* Unit */}
                        <div>
                            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                                Unit <span className="text-red-500">*</span>
                            </label>
                            <select
                                value={form.unit}
                                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-base min-h-[48px] focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:bg-white appearance-none transition-all"
                            >
                                {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                            </select>
                        </div>

                        {/* Stock + Cost row */}
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Current Stock</label>
                                <input
                                    type="text"
                                    inputMode="decimal"
                                    value={form.current_stock}
                                    onFocus={(e) => e.target.select()}
                                    onChange={(e) => {
                                        if (e.target.value === '' || /^\d*\.?\d*$/.test(e.target.value)) {
                                            setForm({ ...form, current_stock: e.target.value });
                                        }
                                    }}
                                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-base min-h-[48px] focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:bg-white transition-all"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Cost / Unit (₱)</label>
                                <input
                                    type="text"
                                    inputMode="decimal"
                                    value={form.cost_per_unit}
                                    onFocus={(e) => e.target.select()}
                                    onChange={(e) => {
                                        if (e.target.value === '' || /^\d*\.?\d{0,2}$/.test(e.target.value)) {
                                            setForm({ ...form, cost_per_unit: e.target.value });
                                        }
                                    }}
                                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-base min-h-[48px] focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:bg-white transition-all"
                                />
                            </div>
                        </div>

                        {/* Reorder Point */}
                        <div>
                            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Reorder Point</label>
                            <input
                                type="text"
                                inputMode="decimal"
                                value={form.reorder_point}
                                onFocus={(e) => e.target.select()}
                                onChange={(e) => {
                                    if (e.target.value === '' || /^\d*\.?\d*$/.test(e.target.value)) {
                                        setForm({ ...form, reorder_point: e.target.value });
                                    }
                                }}
                                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-base min-h-[48px] focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:bg-white transition-all"
                            />
                            <p className="mt-1 text-xs text-gray-400">Alert when stock falls below this level</p>
                        </div>
                    </form>
                </div>

                {/* Footer */}
                <div className="px-6 py-4 border-t border-gray-100 shrink-0 flex gap-3 bg-gray-50/50">
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-medium hover:bg-white hover:border-gray-300 transition-all"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        form="ingredient-form"
                        disabled={saving}
                        className="flex-1 px-4 py-2.5 rounded-xl bg-amber-600 text-white font-bold hover:bg-amber-700 transition-colors shadow-lg shadow-amber-600/20 flex items-center justify-center gap-2 disabled:opacity-70"
                    >
                        {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                        {ingredient ? 'Save Changes' : 'Add Ingredient'}
                    </button>
                </div>
            </div>
        </div>
    );
}
