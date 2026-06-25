'use client';

import { useState, useEffect, useCallback } from 'react';
import { getStoreIngredients, submitStockAudit } from '@/services/inventoryService';
import { fetchAuditLogs } from '@/services/auditService';
import { Loader2, ClipboardCheck, Truck, CheckCircle, AlertCircle, ClipboardList, ArrowRight } from 'lucide-react';

type Mode = 'count' | 'delivery';
type Filter = 'all' | 'changed' | 'low';

interface AuditItem {
    ingredientId: string;
    name: string;
    unit: string;
    systemCount: number;
    reorderPoint: number;
    input: string;
}

export default function AuditTab({ storeId }: { storeId: string }) {
    const [mode, setMode] = useState<Mode>('count');
    const [filter, setFilter] = useState<Filter>('all');
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [items, setItems] = useState<AuditItem[]>([]);
    const [auditLogs, setAuditLogs] = useState<any[]>([]);
    const [notes, setNotes] = useState('');
    const [successMsg, setSuccessMsg] = useState<string | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [showSummary, setShowSummary] = useState(false);

    const loadData = useCallback(async () => {
        setLoading(true);
        const [invRes, logsRes] = await Promise.all([
            getStoreIngredients(storeId),
            fetchAuditLogs({ storeId, action: 'AUDIT', tableName: 'ingredient_inventory', limit: 20 })
        ]);
        if (invRes.success) {
            setItems(invRes.data.map((i: any) => ({
                ingredientId: i.ingredient_id,
                name: i.ingredient.name,
                unit: i.ingredient.unit,
                systemCount: i.current_stock ?? 0,
                reorderPoint: i.reorder_point ?? 0,
                input: '',
            })));
        }
        if (logsRes.success) setAuditLogs(logsRes.data);
        setLoading(false);
    }, [storeId]);

    useEffect(() => { loadData(); }, [loadData]);

    const getNewStock = (item: AuditItem): number | null => {
        if (item.input === '' || item.input === null) return null;
        const val = parseFloat(item.input);
        if (isNaN(val)) return null;
        if (mode === 'count') return val;
        return item.systemCount + val;
    };

    const changedItems = items.filter(item => {
        const newStock = getNewStock(item);
        return newStock !== null && newStock !== item.systemCount;
    });

    const filteredItems = items.filter(item => {
        if (filter === 'changed') {
            const newStock = getNewStock(item);
            return newStock !== null && newStock !== item.systemCount;
        }
        if (filter === 'low') return item.systemCount <= item.reorderPoint && item.reorderPoint > 0;
        return true;
    });

    const handleSubmit = async () => {
        if (changedItems.length === 0) return;
        setSubmitting(true);
        setSuccessMsg(null);
        setErrorMsg(null);

        const auditType = mode === 'count' ? 'Stock Count' : 'Delivery Received';
        const parsedItems = changedItems.map(item => ({
            ingredientId: item.ingredientId,
            actualCount: getNewStock(item)!,
            previousCount: item.systemCount,
            ingredientName: item.name,
            unit: item.unit,
        }));

        const result = await submitStockAudit(storeId, auditType, notes, parsedItems);
        if (result.success) {
            setSuccessMsg(`${auditType} recorded — ${changedItems.length} ingredient${changedItems.length !== 1 ? 's' : ''} updated.`);
            setTimeout(() => setSuccessMsg(null), 5000);
            setNotes('');
            setShowSummary(false);
            loadData();
        } else {
            setErrorMsg('Failed to save. Please try again.');
        }
        setSubmitting(false);
    };

    const handleModeSwitch = (newMode: Mode) => {
        setMode(newMode);
        setItems(prev => prev.map(i => ({ ...i, input: '' })));
        setFilter('all');
        setShowSummary(false);
        setSuccessMsg(null);
        setErrorMsg(null);
    };

    if (loading) return <div className="flex h-64 items-center justify-center"><Loader2 size={32} className="animate-spin text-blue-500" /></div>;

    return (
        <div className="flex flex-col gap-6">
            {/* Mode toggle */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="flex bg-gray-100/80 p-1 rounded-2xl w-fit">
                    <button
                        onClick={() => handleModeSwitch('count')}
                        className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-all ${mode === 'count' ? 'bg-white shadow-sm text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        <ClipboardCheck size={16} /> Stock Count
                    </button>
                    <button
                        onClick={() => handleModeSwitch('delivery')}
                        className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-all ${mode === 'delivery' ? 'bg-white shadow-sm text-emerald-600' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        <Truck size={16} /> Receive Delivery
                    </button>
                </div>
                <p className="text-sm text-gray-500">
                    {mode === 'count'
                        ? 'Enter what you physically counted. The system will update to match.'
                        : 'Enter the amount you received. It will be added to current stock.'}
                </p>
            </div>

            {/* Feedback banners */}
            {successMsg && (
                <div className="flex items-center gap-2 p-3 bg-green-50 border border-green-200 rounded-xl text-green-700 text-sm font-medium">
                    <CheckCircle size={16} className="flex-shrink-0" /> {successMsg}
                </div>
            )}
            {errorMsg && (
                <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm font-medium">
                    <AlertCircle size={16} className="flex-shrink-0" /> {errorMsg}
                    <button onClick={() => setErrorMsg(null)} className="ml-auto text-red-400 hover:text-red-600 text-xs underline">Dismiss</button>
                </div>
            )}

            {/* Main audit card */}
            <div className="bg-white rounded-2xl border p-6 flex flex-col gap-6">
                {/* Filter tabs + notes */}
                <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
                    <div className="flex gap-1 bg-gray-100 p-1 rounded-xl">
                        {(['all', 'changed', 'low'] as Filter[]).map(f => (
                            <button
                                key={f}
                                onClick={() => setFilter(f)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all capitalize ${filter === f ? 'bg-white shadow-sm text-gray-800' : 'text-gray-500 hover:text-gray-700'}`}
                            >
                                {f === 'all' ? `All (${items.length})` : f === 'changed' ? `Changed (${changedItems.length})` : `Low Stock (${items.filter(i => i.systemCount <= i.reorderPoint && i.reorderPoint > 0).length})`}
                            </button>
                        ))}
                    </div>
                    <input
                        type="text"
                        placeholder="Optional notes (e.g. counted by Juan at 8am)"
                        value={notes}
                        onChange={e => setNotes(e.target.value)}
                        className="w-full sm:w-72 px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-400/30"
                    />
                </div>

                {/* Table */}
                <div className="overflow-x-auto custom-scrollbar">
                    <table className="w-full text-left min-w-[560px]">
                        <thead>
                            <tr className="border-b text-xs font-semibold text-gray-500 uppercase tracking-wider">
                                <th className="pb-3 px-2">Ingredient</th>
                                <th className="pb-3 px-2 text-right w-32">System</th>
                                {mode === 'count' ? (
                                    <>
                                        <th className="pb-3 px-2 text-right w-36">Physical Count</th>
                                        <th className="pb-3 px-2 text-right w-28">Difference</th>
                                    </>
                                ) : (
                                    <>
                                        <th className="pb-3 px-2 text-right w-36">Amount Received</th>
                                        <th className="pb-3 px-2 text-right w-28">New Total</th>
                                    </>
                                )}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {filteredItems.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="py-12 text-center text-gray-400 text-sm">
                                        {filter === 'changed' ? 'No changes yet — enter physical counts above.' : 'No ingredients match this filter.'}
                                    </td>
                                </tr>
                            ) : filteredItems.map((item, idx) => {
                                const newStock = getNewStock(item);
                                const diff = newStock !== null ? newStock - item.systemCount : null;
                                const hasChange = diff !== null && diff !== 0;
                                const isLow = item.systemCount <= item.reorderPoint && item.reorderPoint > 0;
                                const isOut = item.systemCount === 0;
                                const globalIdx = items.findIndex(i => i.ingredientId === item.ingredientId);

                                return (
                                    <tr key={item.ingredientId} className={`transition-colors ${hasChange ? (mode === 'count' ? 'bg-blue-50/40' : 'bg-emerald-50/40') : 'hover:bg-gray-50/50'}`}>
                                        <td className="py-3 px-2">
                                            <div className="flex items-center gap-2">
                                                <div className={`w-2 h-2 rounded-full flex-shrink-0 ${isOut ? 'bg-red-400' : isLow ? 'bg-amber-400' : 'bg-green-400'}`} />
                                                <span className="font-medium text-gray-900">{item.name}</span>
                                            </div>
                                        </td>
                                        <td className="py-3 px-2 text-right">
                                            <span className="tabular-nums text-gray-500">{item.systemCount}</span>
                                            <span className="text-xs text-gray-400 ml-1">{item.unit}</span>
                                        </td>
                                        <td className="py-3 px-2 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="any"
                                                    placeholder="—"
                                                    value={item.input}
                                                    onChange={e => {
                                                        const next = [...items];
                                                        next[globalIdx] = { ...next[globalIdx], input: e.target.value };
                                                        setItems(next);
                                                    }}
                                                    className={`w-24 px-3 py-1.5 text-right border rounded-lg text-sm tabular-nums focus:outline-none focus:ring-2 ${hasChange ? (mode === 'count' ? 'border-blue-300 bg-white text-blue-800 font-bold focus:ring-blue-400' : 'border-emerald-300 bg-white text-emerald-800 font-bold focus:ring-emerald-400') : 'border-gray-200 bg-gray-50/50 text-gray-700 focus:ring-blue-300'}`}
                                                />
                                                <span className="text-xs text-gray-400 w-8 text-left">{item.unit}</span>
                                            </div>
                                        </td>
                                        <td className="py-3 px-2 text-right">
                                            {diff === null ? (
                                                <span className="text-gray-300 text-sm">—</span>
                                            ) : mode === 'count' ? (
                                                <span className={`text-sm font-bold tabular-nums ${diff > 0 ? 'text-emerald-600' : diff < 0 ? 'text-red-500' : 'text-gray-400'}`}>
                                                    {diff > 0 ? '+' : ''}{diff.toFixed(2)}
                                                </span>
                                            ) : (
                                                <span className="text-sm font-bold tabular-nums text-emerald-700">
                                                    {newStock?.toFixed(2)} {item.unit}
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                {/* Pre-submit summary & submit */}
                {changedItems.length > 0 && !showSummary && (
                    <div className="pt-4 border-t flex items-center justify-between">
                        <span className="text-sm text-gray-600 font-medium">
                            {changedItems.length} item{changedItems.length !== 1 ? 's' : ''} will be updated.
                        </span>
                        <button
                            onClick={() => setShowSummary(true)}
                            className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-all"
                        >
                            Review &amp; Submit <ArrowRight size={14} />
                        </button>
                    </div>
                )}

                {showSummary && (
                    <div className="pt-4 border-t">
                        <h4 className="font-bold text-gray-900 mb-3">Changes Summary</h4>
                        <div className="bg-gray-50 rounded-xl overflow-hidden mb-4">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase">
                                        <th className="px-4 py-2.5 text-left">Ingredient</th>
                                        <th className="px-4 py-2.5 text-right">Before</th>
                                        <th className="px-4 py-2.5 text-center">→</th>
                                        <th className="px-4 py-2.5 text-right">After</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {changedItems.map(item => {
                                        const newStock = getNewStock(item)!;
                                        return (
                                            <tr key={item.ingredientId}>
                                                <td className="px-4 py-2.5 font-medium text-gray-800">{item.name}</td>
                                                <td className="px-4 py-2.5 text-right text-gray-500 tabular-nums">{item.systemCount} {item.unit}</td>
                                                <td className="px-4 py-2.5 text-center text-gray-300"><ArrowRight size={12} className="inline" /></td>
                                                <td className={`px-4 py-2.5 text-right font-bold tabular-nums ${newStock > item.systemCount ? 'text-emerald-600' : 'text-red-500'}`}>
                                                    {newStock.toFixed(2)} {item.unit}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <div className="flex gap-3 justify-end">
                            <button onClick={() => setShowSummary(false)} className="px-4 py-2.5 border border-gray-200 text-gray-700 rounded-xl font-semibold text-sm hover:bg-gray-50">
                                Back to Edit
                            </button>
                            <button
                                onClick={handleSubmit}
                                disabled={submitting}
                                className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-all disabled:opacity-50"
                            >
                                {submitting ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle size={16} />}
                                Confirm &amp; Submit
                            </button>
                        </div>
                    </div>
                )}

                {changedItems.length === 0 && !showSummary && (
                    <div className="pt-4 border-t text-center text-sm text-gray-400">
                        {mode === 'count'
                            ? 'Enter physical counts above to see what will change before submitting.'
                            : 'Enter received amounts above to update stock levels.'}
                    </div>
                )}
            </div>

            {/* Audit History */}
            <div className="bg-white rounded-2xl border p-6">
                <h3 className="text-base font-bold text-gray-900 flex items-center gap-2 mb-4">
                    <ClipboardList size={18} className="text-gray-400" />
                    Audit History
                </h3>
                {auditLogs.length === 0 ? (
                    <p className="text-sm text-gray-400 py-8 text-center bg-gray-50 rounded-xl">No audit logs yet.</p>
                ) : (
                    <div className="space-y-2">
                        {auditLogs.map((log: any) => (
                            <div key={log.id} className="flex flex-col gap-0.5 p-3 bg-gray-50 hover:bg-gray-100 transition rounded-xl border border-gray-100/50">
                                <div className="flex justify-between items-start">
                                    <span className="text-sm font-bold text-gray-800">{log.action}</span>
                                    <span className="text-xs text-gray-400">{new Date(log.created_at).toLocaleString()}</span>
                                </div>
                                <p className="text-xs text-gray-600">{log.description}</p>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
