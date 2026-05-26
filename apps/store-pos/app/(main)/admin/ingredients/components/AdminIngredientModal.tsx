'use client';

import { useState, useEffect } from 'react';
import type { RawIngredient } from '@hopper/types';
import { Package, X, Loader2 } from 'lucide-react';

interface AdminIngredientModalProps {
    ingredient: RawIngredient | null;
    onClose: () => void;
    onSave: (data: { name: string; unit: string }) => Promise<void>;
}

export default function AdminIngredientModal({ ingredient, onClose, onSave }: AdminIngredientModalProps) {
    const [form, setForm] = useState({
        name: '',
        unit: 'pcs',
    });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (ingredient) {
            setForm({
                name: ingredient.name,
                unit: ingredient.unit,
            });
        }
    }, [ingredient]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setError(null);
        try {
            await onSave(form);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to save ingredient');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-[var(--accent)]/10 rounded-xl flex items-center justify-center">
                            <Package size={20} className="text-[var(--accent)]" />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-gray-900">
                                {ingredient ? 'Edit Global Ingredient' : 'New Global Ingredient'}
                            </h3>
                            <p className="text-xs text-gray-500">Available across all stores</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-50 transition-colors">
                        <X size={20} />
                    </button>
                </div>

                <div className="overflow-y-auto p-6">
                    <form id="ingredient-form" onSubmit={handleSubmit} className="space-y-4">
                        {error && (
                            <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">
                                {error}
                            </div>
                        )}

                        <div>
                            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                                Name <span className="text-red-500">*</span>
                            </label>
                            <input
                                required
                                type="text"
                                value={form.name}
                                onChange={(e) => setForm({ ...form, name: e.target.value })}
                                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-base min-h-[48px] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:bg-white transition-all"
                                placeholder="e.g. Cooking Oil"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                                Unit of Measurement <span className="text-red-500">*</span>
                            </label>
                            <select
                                required
                                value={form.unit}
                                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-base min-h-[48px] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:bg-white transition-all appearance-none"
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
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-medium hover:bg-white transition-all"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        form="ingredient-form"
                        disabled={saving}
                        className="flex-1 px-4 py-2.5 rounded-xl bg-[var(--accent)] text-white font-bold hover:bg-black transition-colors flex items-center justify-center gap-2 disabled:opacity-70"
                    >
                        {saving ? <Loader2 size={18} className="animate-spin" /> : null}
                        {ingredient ? 'Save Changes' : 'Create Ingredient'}
                    </button>
                </div>
            </div>
        </div>
    );
}
