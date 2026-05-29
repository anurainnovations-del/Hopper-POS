'use client';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { fetchAuditLogs } from '@/services/auditService';
import { getCompletedOrderItems, getProductRecipe, getStoreIngredients, getGlobalCompletedOrderItems, getGlobalIngredients } from '@/services/inventoryService';
import { Loader2, Calendar, TrendingUp, TrendingDown, Minus, Info } from 'lucide-react';

export default function ReportsTab({ storeId }: { storeId?: string }) {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [startDate, setStartDate] = useState(thirtyDaysAgo.toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);

    const [loading, setLoading] = useState(true);
    const [ingredients, setIngredients] = useState<any[]>([]);
    const [orderItems, setOrderItems] = useState<any[]>([]);
    const [auditLogs, setAuditLogs] = useState<any[]>([]);
    const [ratios, setRatios] = useState<Record<number, any[]>>({});

    const loadReport = useCallback(async () => {
        setLoading(true);
        // Start date is beginning of day, End date is end of day loosely by just using raw string or modifying.
        // The API uses string comparison for dates.
        const endDay = new Date(endDate);
        endDay.setDate(endDay.getDate() + 1); // Up to next day midnight

        const [itemsRes, invRes, auditsRes] = await Promise.all([
            storeId 
                ? getCompletedOrderItems(storeId, { startDate: startDate, endDate: endDay.toISOString().split('T')[0] })
                : getGlobalCompletedOrderItems({ startDate: startDate, endDate: endDay.toISOString().split('T')[0] }),
            storeId 
                ? getStoreIngredients(storeId)
                : getGlobalIngredients(),
            fetchAuditLogs({ storeId: storeId || undefined, action: 'AUDIT', tableName: 'ingredient_inventory', from: startDate, to: endDay.toISOString() })
        ]);

        if (invRes.success) {
            if (!storeId && invRes.data) {
                // Map global ingredients to match store inventory structure
                const mapped = invRes.data.map((g: any) => ({
                    ingredient_id: g.id,
                    ingredient: {
                        name: g.name,
                        unit: g.unit
                    }
                }));
                setIngredients(mapped);
            } else {
                setIngredients(invRes.data);
            }
        }
        if (auditsRes?.success && auditsRes.data) setAuditLogs(auditsRes.data);

        if (itemsRes.success && itemsRes.data) {
            setOrderItems(itemsRes.data);

            // Extract unique product IDs
            const productIds = Array.from(new Set(itemsRes.data.map((l: any) => l.product_id)));
            const newRatios: Record<number, any[]> = {};

            // Fetch ratios for products we have orders for
            await Promise.all(productIds.map(async pId => {
                const r = await getProductRecipe(pId as number);
                if (r.success) {
                    newRatios[pId as number] = r.data;
                }
            }));

            setRatios(newRatios);
        }

        setLoading(false);
    }, [storeId, startDate, endDate]);

    useEffect(() => { loadReport(); }, [loadReport]);

    const stats = useMemo(() => {
        const agg: Record<string, { expected: number, actual: number, name: string, unit: string }> = {};

        // initialize from ingredients
        for (const item of ingredients) {
            agg[item.ingredient_id] = {
                expected: 0,
                actual: 0,
                name: item.ingredient.name,
                unit: item.ingredient.unit
            };
        }

        // 1. Calculate Expected Usage based on POS & Delivery Order Items
        for (const item of orderItems) {
            const { product_id, quantity } = item;
            
            // Expected logic: find the ingredients required for this product
            const pRatios = ratios[product_id] || [];
            
            for (const rDef of pRatios) {
                const ingredient_id = rDef.ingredient_id;
                if (!agg[ingredient_id]) {
                    agg[ingredient_id] = { expected: 0, actual: 0, name: 'Unknown Ingredient', unit: '' };
                }
                agg[ingredient_id].expected += (rDef.quantity_required * quantity);
            }
        }

        // 2. Base Actual Usage off of Expected Usage (Assuming perfect POS execution temporarily)
        for (const ingredientId in agg) {
            agg[ingredientId].actual = agg[ingredientId].expected;
        }

        // 3. Apply Physical Shrinkage from Stock Audits to figure out true 'Actual Usage'
        for (const audit of auditLogs) {
            const description = audit.description || '';
            // Exclude "Delivery Received" since that represents stock additions, which offsets usage.
            if (description.includes('[Delivery Received]')) continue;

            const ingredientId = audit.record_id;
            if (agg[ingredientId] && audit.old_values && audit.new_values) {
                const oldStock = Number(audit.old_values.current_stock || 0);
                const newStock = Number(audit.new_values.current_stock || 0);
                const shrinkage = oldStock - newStock;
                agg[ingredientId].actual += shrinkage;
            }
        }

        return Object.values(agg).filter(a => a.actual > 0 || a.expected > 0);
    }, [orderItems, ratios, ingredients, auditLogs]);

    return (
        <div className="flex flex-col h-full bg-white rounded-2xl border p-6 overflow-y-auto">
            {/* Filter Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-gray-50 p-4 rounded-xl border border-gray-100 mb-6 w-full">
                <div>
                    <h3 className="font-bold text-gray-900">Variance Report</h3>
                    <p className="text-xs text-gray-500">Compare actual ingredient consumption against expected recipe requirements.</p>
                </div>
                <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                    <div className="flex items-center gap-2 bg-white px-3 py-1.5 border rounded-lg shadow-sm">
                        <Calendar size={16} className="text-gray-400" />
                        <input
                            type="date"
                            value={startDate}
                            onChange={e => setStartDate(e.target.value)}
                            className="text-sm border-none focus:ring-0 cursor-pointer bg-transparent"
                        />
                        <span className="text-gray-300">-</span>
                        <input
                            type="date"
                            value={endDate}
                            onChange={e => setEndDate(e.target.value)}
                            className="text-sm border-none focus:ring-0 cursor-pointer bg-transparent"
                        />
                    </div>
                </div>
            </div>

            {/* Explanation Panels */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <div className="bg-blue-50 border border-blue-100 p-4 rounded-xl flex gap-3">
                    <Info className="text-blue-500 shrink-0 mt-0.5" size={20} />
                    <div>
                        <h4 className="font-bold text-blue-900 text-sm mb-1">Expected Usage (The Theory)</h4>
                        <p className="text-xs text-blue-800 leading-relaxed">
                            What the system calculates you <span className="italic">should</span> have used based strictly on the recipes.<br/>
                            <span className="font-semibold mt-1 inline-block">Formula:</span> (Items Sold) × (Recipe Amount)
                        </p>
                    </div>
                </div>
                <div className="bg-emerald-50 border border-emerald-100 p-4 rounded-xl flex gap-3">
                    <Info className="text-emerald-500 shrink-0 mt-0.5" size={20} />
                    <div>
                        <h4 className="font-bold text-emerald-900 text-sm mb-1">Actual Usage (The Reality)</h4>
                        <p className="text-xs text-emerald-800 leading-relaxed">
                            Calculated mathematically by taking your <span className="font-semibold">Expected Usage</span> and adjusting it by any physical <span className="font-semibold">Shrinkage</span> found during daily Stock Audits.
                        </p>
                    </div>
                </div>
            </div>

            {loading ? (
                <div className="flex-1 flex justify-center items-center"><Loader2 className="animate-spin text-emerald-500" /></div>
            ) : stats.length === 0 ? (
                <div className="flex-1 flex flex-col justify-center items-center text-gray-400">
                    <BarChart3 size={48} className="mb-4 opacity-20" />
                    <p>No usage recorded for this date range.</p>
                </div>
            ) : (
                <div className="overflow-x-auto custom-scrollbar w-full">
                    <table className="w-full text-left min-w-[600px]">
                        <thead>
                            <tr className="border-b text-sm font-semibold text-gray-500">
                                <th className="pb-3 px-2">Ingredient</th>
                                <th className="pb-3 px-2 w-36 tracking-wider text-right">Expected Usage</th>
                                <th className="pb-3 px-2 w-36 tracking-wider text-right">Actual Usage</th>
                                <th className="pb-3 px-2 w-48 text-right">Variance</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {stats.map((row) => {
                                const variance = row.actual - row.expected;
                                const pct = row.expected > 0 ? (variance / row.expected) * 100 : 0;
                                const isOver = variance > 0;
                                const isUnder = variance < 0;

                                return (
                                    <tr key={row.name} className="hover:bg-gray-50 transition-colors">
                                        <td className="py-4 px-2 font-medium text-gray-900">{row.name}</td>
                                        <td className="py-4 px-2 text-right text-gray-500">
                                            {row.expected.toFixed(2)} <span className="text-xs">{row.unit}</span>
                                        </td>
                                        <td className="py-4 px-2 text-right font-medium text-gray-800">
                                            {row.actual.toFixed(2)} <span className="text-xs">{row.unit}</span>
                                        </td>
                                        <td className="py-4 px-2 text-right flex justify-end">
                                            {Math.abs(variance) < 0.01 ? (
                                                <div className="flex items-center gap-1 text-gray-400 bg-gray-100 px-2.5 py-1 rounded-full text-xs font-bold">
                                                    <Minus size={12} /> PERFECT MATCH
                                                </div>
                                            ) : isOver ? (
                                                <div className="flex items-center gap-1 text-red-600 bg-red-50 px-2.5 py-1 rounded-full text-xs font-bold">
                                                    <TrendingUp size={12} /> OVER (+{Math.abs(pct).toFixed(1)}%)
                                                </div>
                                            ) : (
                                                <div className="flex items-center gap-1 text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full text-xs font-bold">
                                                    <TrendingDown size={12} /> UNDER (-{Math.abs(pct).toFixed(1)}%)
                                                </div>
                                            )}
                                        </td>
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

function BarChart3(props: any) {
    return (
        <svg
            {...props}
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M3 3v18h18" />
            <path d="M18 17V9" />
            <path d="M13 17V5" />
            <path d="M8 17v-3" />
        </svg>
    );
}
