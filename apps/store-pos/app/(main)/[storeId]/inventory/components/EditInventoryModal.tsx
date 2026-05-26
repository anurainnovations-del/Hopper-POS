'use client';

import { useState } from 'react';
import { X, Save, Loader2, Package, Minus, Plus, Beaker } from 'lucide-react';
import type { ProductWithInventory } from '@hopper/types';
import { getCategoryColor } from '@/services/categoryService';
import { handleError } from '@hopper/api';

interface EditInventoryModalProps {
    product: ProductWithInventory;
    hasRecipe?: boolean;
    onClose: () => void;
    onSave: (newStock: number, newPrice: number) => Promise<void>;
}

export default function EditInventoryModal({
    product,
    hasRecipe = false,
    onClose,
    onSave
}: EditInventoryModalProps) {
    const [stock, setStock] = useState(product.inventory?.current_stock ?? 0);
    const [priceStr, setPriceStr] = useState((product.inventory?.price ?? 0).toFixed(2));
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const categoryColor = product.category_id
        ? getCategoryColor(product.category_id)
        : '#9CA3AF';

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setError(null);

        try {
            await onSave(stock, parseFloat(priceStr) || 0);
        } catch (err) {
            const apiError = handleError(err);
            setError(apiError.message || 'Failed to update stock');
            setSaving(false);
        }
    };

    const adjustStock = (amount: number) => {
        setStock(Math.max(0, stock + amount));
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
                {/* Header */}
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center"
                            style={{ backgroundColor: `${categoryColor}20` }}
                        >
                            <Package size={20} style={{ color: categoryColor }} />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-gray-900">Update Stock</h3>
                            <p className="text-xs text-gray-500">{product.name}</p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-50"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Content */}
                <form onSubmit={handleSubmit} className="p-6">
                    {error && (
                        <div className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">
                            {error}
                        </div>
                    )}

                    {hasRecipe && (
                        <div className="mb-4 p-3 bg-amber-50 text-amber-700 text-sm rounded-lg border border-amber-200 flex items-start gap-2">
                            <Beaker size={16} className="flex-shrink-0 mt-0.5" />
                            <div>
                                <p className="font-semibold">Recipe-managed product</p>
                                <p className="text-xs mt-0.5 text-amber-600">Stock is normally updated via batch production in Ingredients. Manual changes here are for corrections only.</p>
                            </div>
                        </div>
                    )}

                    {/* Product Info */}
                    <div className="mb-6 p-4 bg-gray-50 rounded-xl">
                        {product.description && (
                            <p className="text-sm text-gray-600 mb-2">{product.description}</p>
                        )}
                        <p className="text-xs text-gray-500">
                            Current stock: <span className="font-semibold">{product.inventory?.current_stock ?? 0}</span>
                            {' · '}
                            Current price: <span className="font-semibold">₱{product.inventory?.price?.toFixed(2) ?? '0.00'}</span>
                        </p>
                    </div>

                    {/* Price Input */}
                    <div className="mb-6">
                        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
                            Price (₱)
                        </label>
                        <input
                            type="text"
                            inputMode="decimal"
                            value={priceStr}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => {
                                const val = e.target.value;
                                if (val === '') { setPriceStr(''); return; }
                                if (/^\d*\.?\d{0,2}$/.test(val)) setPriceStr(val);
                            }}
                            onBlur={() => {
                                const num = parseFloat(priceStr) || 0;
                                setPriceStr(num.toFixed(2));
                            }}
                            className="w-full h-14 text-center text-2xl font-bold border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:border-transparent"
                        />
                    </div>

                    {/* Stock Adjuster */}
                    <div className="mb-6">
                        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
                            New Stock Level
                        </label>
                        <div className="flex items-center justify-center gap-4">
                            <button
                                type="button"
                                onClick={() => adjustStock(-10)}
                                className="w-12 h-12 rounded-xl bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-600 font-bold transition-colors"
                            >
                                -10
                            </button>
                            <button
                                type="button"
                                onClick={() => adjustStock(-1)}
                                className="w-12 h-12 rounded-xl bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-600 transition-colors"
                            >
                                <Minus size={18} />
                            </button>
                            <input
                                type="text"
                                inputMode="numeric"
                                value={stock}
                                onFocus={(e) => e.target.select()}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    if (val === '') { setStock(0); return; }
                                    if (/^\d+$/.test(val)) setStock(parseInt(val));
                                }}
                                className="w-24 h-14 text-center text-2xl font-bold border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:border-transparent"
                            />
                            <button
                                type="button"
                                onClick={() => adjustStock(1)}
                                className="w-12 h-12 rounded-xl bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-600 transition-colors"
                            >
                                <Plus size={18} />
                            </button>
                            <button
                                type="button"
                                onClick={() => adjustStock(10)}
                                className="w-12 h-12 rounded-xl bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-600 font-bold transition-colors"
                            >
                                +10
                            </button>
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-medium hover:bg-gray-50 transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            className="flex-1 px-4 py-2.5 rounded-xl bg-[var(--accent)] text-white font-bold hover:bg-black flex items-center justify-center gap-2 disabled:opacity-70 transition-colors"
                        >
                            {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                            Update Stock
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
