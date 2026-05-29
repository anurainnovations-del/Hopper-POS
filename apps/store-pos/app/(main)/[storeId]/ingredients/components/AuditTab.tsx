'use client';
import { useState, useEffect, useCallback } from 'react';
import { getStoreIngredients, submitStockAudit } from '@/services/inventoryService';
import { fetchAuditLogs } from '@/services/auditService';
import { Loader2, ClipboardList, CheckCircle } from 'lucide-react';

export default function AuditTab({ storeId }: { storeId: string }) {
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    const [ingredients, setIngredients] = useState<any[]>([]);
    const [auditItems, setAuditItems] = useState<{ ingredientId: string, actualCount: string, previousCount: number, ingredientName: string, unit: string }[]>([]);
    const [auditLogs, setAuditLogs] = useState<any[]>([]);

    const [auditType, setAuditType] = useState('Morning Opening');
    const [notes, setNotes] = useState('');

    const loadData = useCallback(async () => {
        setLoading(true);
        const [invRes, logsRes] = await Promise.all([
            getStoreIngredients(storeId),
            fetchAuditLogs({ storeId, action: 'AUDIT', tableName: 'ingredient_inventory', limit: 20 })
        ]);
        if (invRes.success) {
            setIngredients(invRes.data);
            setAuditItems(invRes.data.map((i: any) => ({
                ingredientId: i.ingredient_id,
                actualCount: i.current_stock.toString(), // Default pre-fill with current stock
                previousCount: i.current_stock,
                ingredientName: i.ingredient.name,
                unit: i.ingredient.unit,
            })));
        }
        if (logsRes.success) {
            setAuditLogs(logsRes.data);
        }
        setLoading(false);
    }, [storeId]);

    useEffect(() => { loadData(); }, [loadData]);

    const handleSubmitAudit = async () => {
        setSubmitting(true);
        // Only include those items that changed
        const parsedItems = auditItems.map(i => ({ ...i, actualCount: parseFloat(i.actualCount) || 0 }));

        await submitStockAudit(storeId, auditType, notes, parsedItems);

        alert('Stock Audit complete!');
        setNotes('');
        setSubmitting(false);
        loadData();
    };

    if (loading) return <div className="flex h-64 items-center justify-center"><Loader2 className="animate-spin text-blue-500" /></div>;

    return (
        <div className="flex flex-col h-full overflow-y-auto">
            <div className="bg-white rounded-2xl border p-6 flex flex-col mb-6">
                <div className="flex flex-col md:flex-row gap-4">
                    <div className="w-full md:w-1/3">
                        <label className="text-xs font-bold text-gray-500 uppercase">Audit Context</label>
                        <select
                            value={auditType}
                            onChange={e => setAuditType(e.target.value)}
                            className="mt-2 w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl font-medium focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                        >
                            <option value="Morning Opening">Morning Opening</option>
                            <option value="After Closing">After Closing</option>
                            <option value="Delivery Received">Delivery Received</option>
                        </select>
                    </div>
                    <div className="flex-1">
                        <label className="text-xs font-bold text-gray-500 uppercase">Audit Notes (Optional)</label>
                        <input
                            type="text"
                            placeholder="Add specific details..."
                            value={notes}
                            onChange={e => setNotes(e.target.value)}
                            className="mt-2 w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        />
                    </div>
                </div>

                <div className="mt-8 overflow-x-auto custom-scrollbar">
                    <table className="w-full text-left min-w-[500px]">
                        <thead>
                            <tr className="border-b text-sm font-semibold text-gray-500">
                                <th className="pb-3 px-2">Ingredient</th>
                                <th className="pb-3 px-2 w-32 tracking-wider text-right">System Count</th>
                                <th className="pb-3 px-2 w-48 text-right">Actual Count</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {auditItems.map((item, idx) => {
                                const isDifferent = parseFloat(item.actualCount) !== item.previousCount;
                                return (
                                    <tr key={item.ingredientId} className={`transition-colors ${isDifferent ? 'bg-blue-50/50' : 'hover:bg-gray-50'}`}>
                                        <td className="py-3 px-2 font-medium text-gray-900">{item.ingredientName}</td>
                                        <td className="py-3 px-2 text-right">
                                            <span className="text-gray-500 tabular-nums">{item.previousCount}</span> <span className="text-xs text-gray-400">{item.unit}</span>
                                        </td>
                                        <td className="py-3 px-2 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                <input
                                                    type="number"
                                                    step="any"
                                                    value={item.actualCount}
                                                    onChange={e => {
                                                        const newItems = [...auditItems];
                                                        newItems[idx].actualCount = e.target.value;
                                                        setAuditItems(newItems);
                                                    }}
                                                    className={`w-28 px-3 py-1.5 text-right border rounded-lg text-sm tabular-nums focus:outline-none focus:ring-2 ${isDifferent ? 'border-blue-300 text-blue-700 bg-white font-bold' : 'border-gray-200 text-gray-700 bg-gray-50/50'}`}
                                                />
                                                <span className="text-xs text-gray-400 w-8 text-left">{item.unit}</span>
                                                {isDifferent && <span className="text-[10px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded font-bold shrink-0">MODIFIED</span>}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                <div className="pt-6 mt-4 border-t flex justify-end">
                    <button onClick={handleSubmitAudit} disabled={submitting} className="flex items-center gap-2 px-8 py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 transition shadow disabled:opacity-50">
                        {submitting ? <Loader2 className="animate-spin" size={18} /> : <CheckCircle size={18} />} Submit Physical Audit
                    </button>
                </div>
            </div>

            {/* Audit Logs Minified View */}
            <div className="bg-white rounded-2xl border p-6 flex-1 min-h-[300px]">
                <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2 mb-4">
                    <ClipboardList size={20} className="text-gray-400" />
                    Ingredient Modification History
                </h3>

                {auditLogs.length === 0 ? (
                    <p className="text-sm text-gray-500 py-8 text-center bg-gray-50 rounded-xl">No audit logs found for ingredients yet.</p>
                ) : (
                    <div className="space-y-3">
                        {auditLogs.map((log: any) => (
                            <div key={log.id} className="flex flex-col gap-1 p-3 bg-gray-50 hover:bg-gray-100 transition rounded-xl border border-gray-100/50">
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
