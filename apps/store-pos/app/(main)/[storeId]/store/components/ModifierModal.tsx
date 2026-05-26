'use client';

import { useState, useEffect } from 'react';
import type { ModifierGroup, Modifier } from '@hopper/types';
import { fetchProductModifierGroups } from '@/services/modifierService';
import { X, Loader2, Check, SlidersHorizontal } from 'lucide-react';

export interface SelectedModifierResult {
    id: string;
    name: string;
    price_delta: number;
    group_name: string;
}

function formatCurrency(amount: number) {
    return `₱${amount.toFixed(2)}`;
}

interface ModifierModalProps {
    productId: number;
    productName: string;
    basePrice: number;
    onConfirm: (modifiers: SelectedModifierResult[]) => void;
    onCancel: () => void;
    initialModifiers?: SelectedModifierResult[];
}

export default function ModifierModal({ productId, productName, basePrice, onConfirm, onCancel, initialModifiers }: ModifierModalProps) {
    const [groups, setGroups] = useState<(ModifierGroup & { modifiers?: Modifier[] })[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [selections, setSelections] = useState<Record<string, string[]>>({}); // groupId -> modifierIds[]

    useEffect(() => {
        const load = async () => {
            setLoading(true);
            const result = await fetchProductModifierGroups(productId);
            if (result.success) {
                const fetchedGroups = result.data as (ModifierGroup & { modifiers?: Modifier[] })[];
                setGroups(fetchedGroups);
                console.log(`[ModifierModal] Loaded ${fetchedGroups.length} groups for product ${productId}`, fetchedGroups);
                
                // Initialize selections if editing
                if (initialModifiers && initialModifiers.length > 0) {
                    const initialSelections: Record<string, string[]> = {};
                    initialModifiers.forEach(mod => {
                        // Find which group this modifier belongs to
                        const group = fetchedGroups.find(g => (g.modifiers ?? []).some(m => m.id === mod.id));
                        if (group) {
                            if (!initialSelections[group.id]) initialSelections[group.id] = [];
                            initialSelections[group.id].push(mod.id);
                        }
                    });
                    setSelections(initialSelections);
                }
                setError(null);
            } else {
                setError(result.error || 'Failed to load modifiers');
            }
            setLoading(false);
        };
        load();
    }, [productId, initialModifiers]);

    const toggleModifier = (groupId: string, modifierId: string, maxSelections: number) => {
        setSelections(prev => {
            const current = prev[groupId] ?? [];
            if (current.includes(modifierId)) {
                return { ...prev, [groupId]: current.filter(id => id !== modifierId) };
            }
            if (current.length >= maxSelections) {
                // Replace the last selection
                return { ...prev, [groupId]: [...current.slice(0, maxSelections - 1), modifierId] };
            }
            return { ...prev, [groupId]: [...current, modifierId] };
        });
    };

    const isValid = groups.every(g => {
        if (!g.required) return true;
        const selected = selections[g.id] ?? [];
        return selected.length > 0;
    });

    const buildResult = (): SelectedModifierResult[] => {
        const result: SelectedModifierResult[] = [];
        for (const group of groups) {
            const selectedIds = selections[group.id] ?? [];
            for (const modId of selectedIds) {
                const mod = (group.modifiers ?? []).find(m => m.id === modId);
                if (mod) {
                    result.push({
                        id: mod.id,
                        name: mod.name,
                        price_delta: mod.price_delta,
                        group_name: group.name,
                    });
                }
            }
        }
        return result;
    };

    const totalDelta = Object.entries(selections).reduce((sum, [groupId, modIds]) => {
        const group = groups.find(g => g.id === groupId);
        if (!group) return sum;
        for (const modId of modIds) {
            const mod = (group.modifiers ?? []).find(m => m.id === modId);
            if (mod) sum += mod.price_delta;
        }
        return sum;
    }, 0);

    const handleConfirm = () => {
        if (!isValid) return;
        onConfirm(buildResult());
    };

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm pos-overlay-in">
            <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col max-h-[80vh] pos-modal-in">
                {/* Header */}
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-[var(--accent)]/10 rounded-xl flex items-center justify-center">
                            <SlidersHorizontal size={20} className="text-[var(--accent)]" />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-gray-900 truncate">{productName}</h3>
                            <p className="text-xs text-gray-500">Choose your add-ons</p>
                        </div>
                    </div>
                    <button onClick={onCancel} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-50">
                        <X size={20} />
                    </button>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto p-6">
                    {loading ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 size={24} className="animate-spin text-[var(--accent)]" />
                        </div>
                    ) : error ? (
                        <p className="text-center text-red-500 py-8">{error}</p>
                    ) : groups.length === 0 ? (
                        <p className="text-center text-gray-400 py-8">No modifiers available for this product.</p>
                    ) : (
                        <div className="space-y-6">
                            {groups.map(group => {
                                const selectedIds = selections[group.id] ?? [];
                                const modifiers = group.modifiers ?? [];

                                return (
                                    <div key={group.id}>
                                        <div className="flex items-center justify-between mb-2">
                                            <div>
                                                <h4 className="text-sm font-bold text-gray-800">{group.name}</h4>
                                                {group.description && <p className="text-xs text-gray-400">{group.description}</p>}
                                            </div>
                                            <div className="flex items-center gap-2">
                                                {group.required && (
                                                    <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">Required</span>
                                                )}
                                                <span className="text-[10px] text-gray-400">
                                                    {group.max_selections > 1 ? `Up to ${group.max_selections}` : 'Pick 1'}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            {modifiers.map(mod => {
                                                const isSelected = selectedIds.includes(mod.id);
                                                return (
                                                    <button
                                                        key={mod.id}
                                                        onClick={() => toggleModifier(group.id, mod.id, group.max_selections)}
                                                        className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border-2 transition-all ${
                                                            isSelected
                                                                ? 'border-[var(--accent)] bg-[var(--accent)]/5'
                                                                : 'border-gray-100 hover:border-gray-200 hover:bg-gray-50'
                                                        }`}
                                                    >
                                                        <div className="flex items-center gap-3">
                                                            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                                                                isSelected ? 'border-[var(--accent)] bg-[var(--accent)]' : 'border-gray-300'
                                                            }`}>
                                                                {isSelected && <Check size={12} className="text-white" />}
                                                            </div>
                                                            <span className={`text-sm font-medium ${isSelected ? 'text-gray-900' : 'text-gray-600'}`}>
                                                                {mod.name}
                                                            </span>
                                                        </div>
                                                        {mod.price_delta !== 0 && (
                                                            <span className={`text-sm font-semibold ${mod.price_delta > 0 ? 'text-green-600' : 'text-red-500'}`}>
                                                                {mod.price_delta > 0 ? '+' : ''}{formatCurrency(mod.price_delta)}
                                                            </span>
                                                        )}
                                                        {mod.price_delta === 0 && (
                                                            <span className="text-xs text-gray-400">Free</span>
                                                        )}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-6 py-4 border-t border-gray-100 bg-gray-50/50">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-sm text-gray-500">Total price</span>
                        <span className="text-lg font-bold text-gray-900">{formatCurrency(basePrice + totalDelta)}</span>
                    </div>
                    <div className="flex gap-3">
                        <button
                            onClick={onCancel}
                            className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-medium hover:bg-white"
                        >
                            Skip
                        </button>
                        <button
                            onClick={handleConfirm}
                            disabled={!isValid}
                            className="flex-1 px-4 py-2.5 rounded-xl bg-[var(--accent)] text-white font-bold hover:bg-black flex items-center justify-center gap-2 disabled:opacity-50 transition-colors"
                        >
                            {initialModifiers ? 'Update' : 'Add to Cart'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
