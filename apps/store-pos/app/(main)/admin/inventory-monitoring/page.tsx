'use client';

import { useState, useEffect, useCallback } from 'react';
import { usePermission, PagePermissions } from '@/contexts/PermissionContext';
import { supabase } from '@/utils/supabase/client';
import {
    BarChart3, Loader2, AlertTriangle, RefreshCw,
    Package, Beaker, Store, Search,
} from 'lucide-react';
import CustomSelect from '@/components/CustomSelect';
interface StoreIngredientRow {
    id: string;
    store_id: string;
    store_name: string;
    ingredient_name: string;
    ingredient_unit: string;
    current_stock: number;
    reorder_point: number;
}

interface StoreProductRow {
    id: string;
    store_id: string;
    store_name: string;
    product_name: string;
    current_stock: number;
    price: number;
}

type Tab = 'ingredients' | 'products';

export default function InventoryMonitoringPage() {
    const { hasPermission, loading: permLoading } = usePermission();
    const [ingredients, setIngredients] = useState<StoreIngredientRow[]>([]);
    const [products, setProducts] = useState<StoreProductRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [tab, setTab] = useState<Tab>('ingredients');
    const [storeFilter, setStoreFilter] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
    const [stores, setStores] = useState<{ id: string; name: string }[]>([]);

    const canView = hasPermission('view', PagePermissions.INVENTORY);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            // Fetch stores
            const { data: storesData } = await supabase.from('stores').select('id, name').order('name');
            setStores(storesData ?? []);

            // Fetch ingredient inventory across stores
            const { data: ingData, error: ingErr } = await supabase
                .from('ingredient_inventory')
                .select('id, store_id, current_stock, reorder_point, stores(name), raw_ingredients(name, unit)')
                .order('current_stock', { ascending: true });

            if (ingErr) throw ingErr;

            const ingRows: StoreIngredientRow[] = (ingData ?? []).map((row: Record<string, unknown>) => {
                const store = row.stores as { name: string } | null;
                const ingredient = row.raw_ingredients as { name: string; unit: string } | null;
                return {
                    id: row.id as string,
                    store_id: row.store_id as string,
                    store_name: store?.name ?? 'Unknown',
                    ingredient_name: ingredient?.name ?? 'Unknown',
                    ingredient_unit: ingredient?.unit ?? '',
                    current_stock: row.current_stock as number,
                    reorder_point: (row.reorder_point as number) ?? 10,
                };
            });
            setIngredients(ingRows);

            // Fetch product inventory across stores
            const { data: prodData, error: prodErr } = await supabase
                .from('inventory_items')
                .select('id, store_id, current_stock, price, stores(name), products(name)')
                .order('current_stock', { ascending: true });

            if (prodErr) throw prodErr;

            const prodRows: StoreProductRow[] = (prodData ?? []).map((row: Record<string, unknown>) => {
                const store = row.stores as { name: string } | null;
                const product = row.products as { name: string } | null;
                return {
                    id: row.id as string,
                    store_id: row.store_id as string,
                    store_name: store?.name ?? 'Unknown',
                    product_name: product?.name ?? 'Unknown',
                    current_stock: (row.current_stock as number) ?? 0,
                    price: (row.price as number) ?? 0,
                };
            });
            setProducts(prodRows);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to load inventory data');
        }
        setLoading(false);
    }, []);

    useEffect(() => {
        if (!permLoading && canView) loadData();
    }, [permLoading, canView, loadData]);

    // ── Filters ─────────────────────────────────────────────────────
    const filteredIngredients = ingredients.filter(row => {
        if (storeFilter && row.store_id !== storeFilter) return false;
        if (searchTerm && !row.ingredient_name.toLowerCase().includes(searchTerm.toLowerCase())) return false;
        if (stockFilter === 'low' && row.current_stock > row.reorder_point) return false;
        if (stockFilter === 'out' && row.current_stock > 0) return false;
        return true;
    });

    const filteredProducts = products.filter(row => {
        if (storeFilter && row.store_id !== storeFilter) return false;
        if (searchTerm && !row.product_name.toLowerCase().includes(searchTerm.toLowerCase())) return false;
        if (stockFilter === 'low' && row.current_stock > 10) return false;
        if (stockFilter === 'out' && row.current_stock > 0) return false;
        return true;
    });

    // ── Stats ───────────────────────────────────────────────────────
    const lowIngredients = ingredients.filter(r => r.current_stock <= r.reorder_point && r.current_stock > 0);
    const outIngredients = ingredients.filter(r => r.current_stock <= 0);
    const lowProducts = products.filter(r => r.current_stock > 0 && r.current_stock <= 10);
    const outProducts = products.filter(r => r.current_stock <= 0);

    // ── Guards ──────────────────────────────────────────────────────
    if (permLoading) return <div className="flex items-center justify-center h-full"><Loader2 className="animate-spin text-accent" size={32} /></div>;
    if (!canView) return <div className="flex items-center justify-center h-full"><p className="text-gray-500">You do not have permission to view inventory monitoring.</p></div>;

    return (
        <div className="flex flex-col h-full">
            <div className="flex items-center justify-start ml-6 mt-2 py-1">
                <BarChart3 size={28} className="mr-3 text-accent" />
                <h1 className="text-[var(--secondary)] text-2xl font-bold">Inventory Monitoring</h1>
            </div>

            <div className="flex-1 overflow-auto p-6">
                {/* Stats cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center">
                                <Beaker size={20} className="text-amber-600" />
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-gray-900">{lowIngredients.length}</p>
                                <p className="text-xs text-gray-500">Low Ingredients</p>
                            </div>
                        </div>
                    </div>
                    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-red-100 rounded-xl flex items-center justify-center">
                                <Beaker size={20} className="text-red-600" />
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-gray-900">{outIngredients.length}</p>
                                <p className="text-xs text-gray-500">Out of Stock (Ingredients)</p>
                            </div>
                        </div>
                    </div>
                    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center">
                                <Package size={20} className="text-amber-600" />
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-gray-900">{lowProducts.length}</p>
                                <p className="text-xs text-gray-500">Low Products</p>
                            </div>
                        </div>
                    </div>
                    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-red-100 rounded-xl flex items-center justify-center">
                                <Package size={20} className="text-red-600" />
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-gray-900">{outProducts.length}</p>
                                <p className="text-xs text-gray-500">Out of Stock (Products)</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Tabs */}
                <div className="flex items-center gap-1 bg-gray-100 rounded-xl p-1 w-fit mb-4">
                    <button
                        onClick={() => setTab('ingredients')}
                        className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${tab === 'ingredients' ? 'bg-white shadow-sm text-accent' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        <span className="flex items-center gap-2"><Beaker size={16} /> Ingredients</span>
                    </button>
                    <button
                        onClick={() => setTab('products')}
                        className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${tab === 'products' ? 'bg-white shadow-sm text-accent' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        <span className="flex items-center gap-2"><Package size={16} /> Products</span>
                    </button>
                </div>

                {/* Filters bar */}
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 mb-6">
                    <div className="flex flex-wrap gap-3 items-end">
                        <div className="flex-1 min-w-48">
                            <label className="text-xs font-semibold text-gray-500 mb-1 block">Search</label>
                            <div className="relative">
                                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="text"
                                    value={searchTerm}
                                    onChange={e => setSearchTerm(e.target.value)}
                                    placeholder={`Search ${tab}...`}
                                    className="w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-base min-h-[48px] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                                />
                            </div>
                        </div>
                        <div className="min-w-40">
                            <label className="text-xs font-semibold text-gray-500 mb-1 block">Store</label>
                            <CustomSelect
                                value={storeFilter}
                                onChange={setStoreFilter}
                                options={[
                                    { value: '', label: 'All Stores' },
                                    ...stores.map(s => ({ value: s.id, label: s.name }))
                                ]}
                            />
                        </div>
                        <div className="min-w-36">
                            <label className="text-xs font-semibold text-gray-500 mb-1 block">Stock Level</label>
                            <CustomSelect
                                value={stockFilter}
                                onChange={(val) => setStockFilter(val as 'all' | 'low' | 'out')}
                                options={[
                                    { value: 'all', label: 'All Levels' },
                                    { value: 'low', label: 'Low Stock' },
                                    { value: 'out', label: 'Out of Stock' }
                                ]}
                            />
                        </div>
                        <button
                            onClick={loadData}
                            disabled={loading}
                            className="h-[38px] px-4 bg-accent text-white rounded-lg font-medium text-sm hover:bg-black transition-colors flex items-center gap-2 disabled:opacity-50"
                        >
                            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                            Refresh
                        </button>
                    </div>
                </div>

                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-4 text-sm">{error}</div>
                )}

                {loading ? (
                    <div className="flex items-center justify-center py-20"><Loader2 className="animate-spin text-accent" size={32} /></div>
                ) : tab === 'ingredients' ? (
                    /* Ingredients Table */
                    filteredIngredients.length === 0 ? (
                        <div className="text-center py-20 text-gray-400">
                            <Beaker size={48} className="mx-auto mb-3 opacity-50" />
                            <p className="font-medium">No ingredient inventory found</p>
                        </div>
                    ) : (
                        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                            <div className="overflow-x-auto custom-scrollbar">
                                <table className="w-full text-sm min-w-[700px]">
                                    <thead>
                                        <tr className="border-b border-gray-100 bg-gray-50/50">
                                            <th className="text-left px-4 py-3 font-semibold text-gray-600">
                                                <div className="flex items-center gap-1"><Store size={14} /> Store</div>
                                            </th>
                                            <th className="text-left px-4 py-3 font-semibold text-gray-600">Ingredient</th>
                                            <th className="text-right px-4 py-3 font-semibold text-gray-600">Stock</th>
                                            <th className="text-right px-4 py-3 font-semibold text-gray-600">Reorder Point</th>
                                            <th className="text-center px-4 py-3 font-semibold text-gray-600">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredIngredients.map(row => {
                                            const isOut = row.current_stock <= 0;
                                            const isLow = !isOut && row.current_stock <= row.reorder_point;
                                            return (
                                                <tr key={row.id} className={`border-b border-gray-50 ${isOut ? 'bg-red-50/40' : isLow ? 'bg-amber-50/40' : 'hover:bg-gray-50/50'}`}>
                                                    <td className="px-4 py-3 text-gray-600">{row.store_name}</td>
                                                    <td className="px-4 py-3 text-gray-800 font-medium">{row.ingredient_name}</td>
                                                    <td className="px-4 py-3 text-right font-mono">
                                                        <span className={isOut ? 'text-red-600 font-bold' : isLow ? 'text-amber-600 font-semibold' : 'text-gray-700'}>
                                                            {row.current_stock}
                                                        </span>
                                                        <span className="text-xs text-gray-400 ml-1">{row.ingredient_unit}</span>
                                                    </td>
                                                    <td className="px-4 py-3 text-right text-gray-500 font-mono">{row.reorder_point}</td>
                                                    <td className="px-4 py-3 text-center">
                                                        {isOut ? (
                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700">
                                                                <AlertTriangle size={12} /> Out
                                                            </span>
                                                        ) : isLow ? (
                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-700">
                                                                <AlertTriangle size={12} /> Low
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700">OK</span>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                            <p className="text-xs text-gray-400 px-4 py-2">{filteredIngredients.length} of {ingredients.length} entries</p>
                        </div>
                    )
                ) : (
                    /* Products Table */
                    filteredProducts.length === 0 ? (
                        <div className="text-center py-20 text-gray-400">
                            <Package size={48} className="mx-auto mb-3 opacity-50" />
                            <p className="font-medium">No product inventory found</p>
                        </div>
                    ) : (
                        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                            <div className="overflow-x-auto custom-scrollbar">
                                <table className="w-full text-sm min-w-[700px]">
                                    <thead>
                                        <tr className="border-b border-gray-100 bg-gray-50/50">
                                            <th className="text-left px-4 py-3 font-semibold text-gray-600">
                                                <div className="flex items-center gap-1"><Store size={14} /> Store</div>
                                            </th>
                                            <th className="text-left px-4 py-3 font-semibold text-gray-600">Product</th>
                                            <th className="text-right px-4 py-3 font-semibold text-gray-600">Stock</th>
                                            <th className="text-right px-4 py-3 font-semibold text-gray-600">Price</th>
                                            <th className="text-center px-4 py-3 font-semibold text-gray-600">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredProducts.map(row => {
                                            const isOut = row.current_stock <= 0;
                                            const isLow = !isOut && row.current_stock <= 10;
                                            return (
                                                <tr key={row.id} className={`border-b border-gray-50 ${isOut ? 'bg-red-50/40' : isLow ? 'bg-amber-50/40' : 'hover:bg-gray-50/50'}`}>
                                                    <td className="px-4 py-3 text-gray-600">{row.store_name}</td>
                                                    <td className="px-4 py-3 text-gray-800 font-medium">{row.product_name}</td>
                                                    <td className="px-4 py-3 text-right font-mono">
                                                        <span className={isOut ? 'text-red-600 font-bold' : isLow ? 'text-amber-600 font-semibold' : 'text-gray-700'}>
                                                            {row.current_stock}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3 text-right text-gray-600">₱{row.price.toFixed(2)}</td>
                                                    <td className="px-4 py-3 text-center">
                                                        {isOut ? (
                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700">
                                                                <AlertTriangle size={12} /> Out
                                                            </span>
                                                        ) : isLow ? (
                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-700">
                                                                <AlertTriangle size={12} /> Low
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700">OK</span>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                            <p className="text-xs text-gray-400 px-4 py-2">{filteredProducts.length} of {products.length} entries</p>
                        </div>
                    )
                )}
            </div>
        </div>
    );
}
