'use client';

import { useState, useEffect, useCallback } from 'react';
import { usePermission, PagePermissions } from '@/contexts/PermissionContext';
import {
    fetchModifierGroups,
    createModifierGroup,
    updateModifierGroup,
    deleteModifierGroup,
    createModifier,
    updateModifier,
    deleteModifier,
    toggleModifierAvailability,
} from '@/services/modifierService';
import type { ModifierGroup, Modifier } from '@hopper/types';
import {
    Loader2, Plus, Trash2, Pencil, X, Check,
    ChevronRight, ToggleLeft, ToggleRight, SlidersHorizontal,
} from 'lucide-react';
export default function AdminModifiersPage() {
    const { hasPermission, loading: permLoading } = usePermission();
    const [groups, setGroups] = useState<ModifierGroup[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);

    // Group form
    const [showGroupForm, setShowGroupForm] = useState(false);
    const [editingGroup, setEditingGroup] = useState<ModifierGroup | null>(null);
    const [groupForm, setGroupForm] = useState({ name: '', description: '', required: false, max_selections: 1 });
    const [savingGroup, setSavingGroup] = useState(false);

    // Modifier form
    const [showModifierForm, setShowModifierForm] = useState(false);
    const [editingModifier, setEditingModifier] = useState<Modifier | null>(null);
    const [modifierForm, setModifierForm] = useState({ name: '', price_delta: '' });
    const [savingModifier, setSavingModifier] = useState(false);

    const canView = hasPermission('view', PagePermissions.MODIFIERS);
    const canEdit = hasPermission('edit', PagePermissions.MODIFIERS);

    const loadGroups = useCallback(async () => {
        setLoading(true);
        setError(null);
        const result = await fetchModifierGroups();
        if (result.success) {
            setGroups(result.data);
        } else {
            setError(result.error);
        }
        setLoading(false);
    }, []);

    useEffect(() => {
        if (!permLoading && canView) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            loadGroups();
        }
    }, [permLoading, canView, loadGroups]);

    const selectedGroup = groups.find(g => g.id === selectedGroupId) ?? null;

    // ── Group CRUD ──────────────────────────────────────────────

    const openGroupForm = (group?: ModifierGroup) => {
        if (group) {
            setEditingGroup(group);
            setGroupForm({
                name: group.name,
                description: group.description ?? '',
                required: group.required,
                max_selections: group.max_selections,
            });
        } else {
            setEditingGroup(null);
            setGroupForm({ name: '', description: '', required: false, max_selections: 1 });
        }
        setShowGroupForm(true);
    };

    const handleSaveGroup = async () => {
        if (!groupForm.name.trim()) return;
        setSavingGroup(true);
        const input = {
            name: groupForm.name.trim(),
            description: groupForm.description.trim() || undefined,
            required: groupForm.required,
            max_selections: Number(groupForm.max_selections) || 1,
        };
        const result = editingGroup
            ? await updateModifierGroup(editingGroup.id, input)
            : await createModifierGroup(input);

        if (result.success) {
            await loadGroups();
            setShowGroupForm(false);
        } else {
            setError(result.error);
        }
        setSavingGroup(false);
    };

    const handleDeleteGroup = async (id: string) => {
        if (!confirm('Delete this modifier group and all its modifiers?')) return;
        const result = await deleteModifierGroup(id);
        if (result.success) {
            if (selectedGroupId === id) setSelectedGroupId(null);
            await loadGroups();
        } else {
            setError(result.error);
        }
    };

    // ── Modifier CRUD ───────────────────────────────────────────

    const openModifierForm = (mod?: Modifier) => {
        if (mod) {
            setEditingModifier(mod);
            setModifierForm({ name: mod.name, price_delta: String(mod.price_delta) });
        } else {
            setEditingModifier(null);
            setModifierForm({ name: '', price_delta: '0' });
        }
        setShowModifierForm(true);
    };

    const handleSaveModifier = async () => {
        if (!modifierForm.name.trim() || !selectedGroupId) return;
        setSavingModifier(true);
        const priceDelta = parseFloat(modifierForm.price_delta) || 0;

        const result = editingModifier
            ? await updateModifier(editingModifier.id, { name: modifierForm.name.trim(), price_delta: priceDelta })
            : await createModifier({ group_id: selectedGroupId, name: modifierForm.name.trim(), price_delta: priceDelta });

        if (result.success) {
            await loadGroups();
            setShowModifierForm(false);
        } else {
            setError(result.error);
        }
        setSavingModifier(false);
    };

    const handleDeleteModifier = async (id: string) => {
        if (!confirm('Delete this modifier?')) return;
        const result = await deleteModifier(id);
        if (result.success) await loadGroups();
        else setError(result.error);
    };

    const handleToggleAvailability = async (mod: Modifier) => {
        await toggleModifierAvailability(mod.id, !mod.is_available);
        await loadGroups();
    };

    // ── Permission gates ────────────────────────────────────────

    if (permLoading) {
        return <div className="flex items-center justify-center h-full"><Loader2 className="animate-spin text-accent" size={32} /></div>;
    }
    if (!canView) {
        return <div className="flex items-center justify-center h-full"><p className="text-gray-500">You do not have permission to view modifiers.</p></div>;
    }

    // ── Render ──────────────────────────────────────────────────

    return (
        <div className="flex flex-col h-full">
            <div className="flex items-center justify-start ml-6 mt-2 py-1">
                <SlidersHorizontal size={28} className="mr-3 text-accent" />
                <h1 className="text-[var(--secondary)] text-2xl font-bold">Add-Ons &amp; Modifiers</h1>
            </div>

            <div className="flex-1 overflow-hidden flex">
                {/* ── Left panel: Groups list ── */}
                <div className="w-80 border-r border-gray-100 flex flex-col bg-white">
                    <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                        <h3 className="text-sm font-bold text-gray-700">Modifier Groups</h3>
                        {canEdit && (
                            <button onClick={() => openGroupForm()} className="flex items-center gap-1 text-xs font-semibold text-accent hover:text-black transition-colors">
                                <Plus size={14} /> New Group
                            </button>
                        )}
                    </div>

                    <div className="flex-1 overflow-y-auto">
                        {loading ? (
                            <div className="flex items-center justify-center py-12"><Loader2 className="animate-spin text-accent" size={24} /></div>
                        ) : groups.length === 0 ? (
                            <div className="text-center py-12 px-4">
                                <SlidersHorizontal size={40} className="mx-auto mb-3 text-gray-300" />
                                <p className="text-sm text-gray-400 font-medium">No modifier groups yet</p>
                                <p className="text-xs text-gray-400 mt-1">Create a group to start adding modifiers</p>
                            </div>
                        ) : (
                            <div className="py-2">
                                {groups.map(group => {
                                    const isSelected = selectedGroupId === group.id;
                                    const modCount = (group as ModifierGroup & { modifiers?: Modifier[] }).modifiers?.length ?? 0;

                                    return (
                                        <button
                                            key={group.id}
                                            onClick={() => setSelectedGroupId(group.id)}
                                            className={`w-full text-left px-4 py-3 flex items-center justify-between transition-all ${isSelected ? 'bg-accent/10 border-l-3 border-accent' : 'hover:bg-gray-50 border-l-3 border-transparent'}`}
                                        >
                                            <div className="min-w-0 flex-1">
                                                <p className={`text-sm font-semibold truncate ${isSelected ? 'text-accent' : 'text-gray-700'}`}>{group.name}</p>
                                                <p className="text-xs text-gray-400 mt-0.5">
                                                    {modCount} modifier{modCount !== 1 ? 's' : ''}
                                                    {group.required && <span className="ml-2 text-amber-500 font-semibold">Required</span>}
                                                </p>
                                            </div>
                                            <ChevronRight size={16} className={`shrink-0 transition-colors ${isSelected ? 'text-accent' : 'text-gray-300'}`} />
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>

                {/* ── Right panel: Group details + modifiers ── */}
                <div className="flex-1 overflow-y-auto p-6">
                    {error && (
                        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-4 text-sm flex items-center justify-between">
                            <span>{error}</span>
                            <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600"><X size={16} /></button>
                        </div>
                    )}

                    {!selectedGroup ? (
                        <div className="flex flex-col items-center justify-center h-full text-center">
                            <SlidersHorizontal size={48} className="text-gray-200 mb-4" />
                            <p className="text-gray-400 font-medium">Select a group from the left panel</p>
                            <p className="text-xs text-gray-400 mt-1">or create a new modifier group to get started</p>
                        </div>
                    ) : (
                        <>
                            {/* Group header */}
                            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 mb-6">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <h2 className="text-xl font-bold text-gray-900">{selectedGroup.name}</h2>
                                        {selectedGroup.description && <p className="text-sm text-gray-500 mt-1">{selectedGroup.description}</p>}
                                        <div className="flex items-center gap-4 mt-3">
                                            <span className={`text-xs font-semibold px-2 py-1 rounded-full ${selectedGroup.required ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 text-gray-500'}`}>
                                                {selectedGroup.required ? 'Required' : 'Optional'}
                                            </span>
                                            <span className="text-xs text-gray-500">
                                                Max selections: <span className="font-semibold">{selectedGroup.max_selections}</span>
                                            </span>
                                        </div>
                                    </div>
                                    {canEdit && (
                                        <div className="flex items-center gap-2">
                                            <button onClick={() => openGroupForm(selectedGroup)} className="p-2 text-gray-400 hover:text-accent hover:bg-accent/10 rounded-lg transition-colors">
                                                <Pencil size={16} />
                                            </button>
                                            <button onClick={() => handleDeleteGroup(selectedGroup.id)} className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Modifiers list */}
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-sm font-bold text-gray-700">Modifiers in this group</h3>
                                {canEdit && (
                                    <button onClick={() => openModifierForm()} className="flex items-center gap-1 text-xs font-semibold text-accent hover:text-black transition-colors">
                                        <Plus size={14} /> Add Modifier
                                    </button>
                                )}
                            </div>

                            {(() => {
                                const modifiers = (selectedGroup as ModifierGroup & { modifiers?: Modifier[] }).modifiers ?? [];
                                if (modifiers.length === 0) {
                                    return (
                                        <div className="text-center py-12 bg-gray-50 rounded-xl">
                                            <p className="text-sm text-gray-400">No modifiers in this group yet</p>
                                        </div>
                                    );
                                }
                                return (
                                    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                                        <table className="w-full text-sm">
                                            <thead>
                                                <tr className="border-b border-gray-100 bg-gray-50/50">
                                                    <th className="text-left px-4 py-3 font-semibold text-gray-600">Name</th>
                                                    <th className="text-right px-4 py-3 font-semibold text-gray-600">Price Delta</th>
                                                    <th className="text-center px-4 py-3 font-semibold text-gray-600">Available</th>
                                                    {canEdit && <th className="text-right px-4 py-3 font-semibold text-gray-600">Actions</th>}
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {modifiers.map(mod => (
                                                    <tr key={mod.id} className="border-b border-gray-50 hover:bg-gray-50/50">
                                                        <td className="px-4 py-3 text-gray-800 font-medium">{mod.name}</td>
                                                        <td className="px-4 py-3 text-right">
                                                            {mod.price_delta === 0 ? (
                                                                <span className="text-gray-400">Free</span>
                                                            ) : (
                                                                <span className={mod.price_delta > 0 ? 'text-green-600' : 'text-red-500'}>
                                                                    {mod.price_delta > 0 ? '+' : ''}₱{mod.price_delta.toFixed(2)}
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-3 text-center">
                                                            {canEdit ? (
                                                                <button onClick={() => handleToggleAvailability(mod)} className="inline-flex">
                                                                    {mod.is_available
                                                                        ? <ToggleRight size={24} className="text-green-500" />
                                                                        : <ToggleLeft size={24} className="text-gray-300" />
                                                                    }
                                                                </button>
                                                            ) : (
                                                                <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${mod.is_available ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                                                                    {mod.is_available ? 'Yes' : 'No'}
                                                                </span>
                                                            )}
                                                        </td>
                                                        {canEdit && (
                                                            <td className="px-4 py-3 text-right">
                                                                <div className="flex items-center justify-end gap-1">
                                                                    <button onClick={() => openModifierForm(mod)} className="p-1.5 text-gray-400 hover:text-accent hover:bg-accent/10 rounded-lg transition-colors">
                                                                        <Pencil size={14} />
                                                                    </button>
                                                                    <button onClick={() => handleDeleteModifier(mod.id)} className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                                                                        <Trash2 size={14} />
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        )}
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                );
                            })()}
                        </>
                    )}
                </div>
            </div>

            {/* ── Group Form Modal ── */}
            {showGroupForm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                            <h3 className="text-lg font-bold text-gray-900">{editingGroup ? 'Edit Group' : 'New Modifier Group'}</h3>
                            <button onClick={() => setShowGroupForm(false)} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-50"><X size={20} /></button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Group Name <span className="text-red-500">*</span></label>
                                <input
                                    value={groupForm.name}
                                    onChange={e => setGroupForm({ ...groupForm, name: e.target.value })}
                                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent focus:bg-white"
                                    placeholder="e.g. Extra Sauce, Packaging"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Description</label>
                                <input
                                    value={groupForm.description}
                                    onChange={e => setGroupForm({ ...groupForm, description: e.target.value })}
                                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent focus:bg-white"
                                    placeholder="Optional description"
                                />
                            </div>
                            <div className="flex items-center gap-4">
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={groupForm.required}
                                        onChange={e => setGroupForm({ ...groupForm, required: e.target.checked })}
                                        className="w-4 h-4 rounded border-gray-300 text-accent focus:ring-accent"
                                    />
                                    <span className="text-sm text-gray-700">Required</span>
                                </label>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-500 mb-1">Max Selections</label>
                                    <input
                                        type="number"
                                        min={1}
                                        max={20}
                                        value={groupForm.max_selections}
                                        onChange={e => setGroupForm({ ...groupForm, max_selections: parseInt(e.target.value) || 1 })}
                                        className="w-20 px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm text-center focus:outline-none focus:ring-2 focus:ring-accent"
                                    />
                                </div>
                            </div>
                        </div>
                        <div className="px-6 py-4 border-t border-gray-100 flex gap-3 bg-gray-50/50">
                            <button onClick={() => setShowGroupForm(false)} className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-medium hover:bg-white">Cancel</button>
                            <button
                                onClick={handleSaveGroup}
                                disabled={savingGroup || !groupForm.name.trim()}
                                className="flex-1 px-4 py-2.5 rounded-xl bg-accent text-white font-bold hover:bg-black flex items-center justify-center gap-2 disabled:opacity-70"
                            >
                                {savingGroup ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
                                {editingGroup ? 'Save' : 'Create'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Modifier Form Modal ── */}
            {showModifierForm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                            <h3 className="text-lg font-bold text-gray-900">{editingModifier ? 'Edit Modifier' : 'Add Modifier'}</h3>
                            <button onClick={() => setShowModifierForm(false)} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-50"><X size={20} /></button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Modifier Name <span className="text-red-500">*</span></label>
                                <input
                                    value={modifierForm.name}
                                    onChange={e => setModifierForm({ ...modifierForm, name: e.target.value })}
                                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent focus:bg-white"
                                    placeholder="e.g. Extra Cheese, Eco Bag"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Price Change (₱)</label>
                                <input
                                    type="number"
                                    step="0.01"
                                    value={modifierForm.price_delta}
                                    onChange={e => setModifierForm({ ...modifierForm, price_delta: e.target.value })}
                                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent focus:bg-white"
                                    placeholder="0.00"
                                />
                                <p className="text-xs text-gray-400 mt-1">Positive = surcharge, Negative = discount, 0 = free</p>
                            </div>
                        </div>
                        <div className="px-6 py-4 border-t border-gray-100 flex gap-3 bg-gray-50/50">
                            <button onClick={() => setShowModifierForm(false)} className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-medium hover:bg-white">Cancel</button>
                            <button
                                onClick={handleSaveModifier}
                                disabled={savingModifier || !modifierForm.name.trim()}
                                className="flex-1 px-4 py-2.5 rounded-xl bg-accent text-white font-bold hover:bg-black flex items-center justify-center gap-2 disabled:opacity-70"
                            >
                                {savingModifier ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
                                {editingModifier ? 'Save' : 'Add'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
