'use client';
import { useState, useEffect, useCallback } from 'react';
import { getProductsWithInventory, getProductRecipe, setProductRecipe, getIngredientCatalog, addIngredientToStore, getStoreIngredients } from '@/services/inventoryService';
import type { ProductWithInventory, RawIngredient } from '@hopper/types';
import CustomSelect from '@/components/CustomSelect';
import { Loader2, Plus, Save, Trash2, Box, Beaker, Package, CheckCircle, AlertCircle } from 'lucide-react';

export default function RecipesTab({ storeId }: { storeId: string }) {
    const [products, setProducts] = useState<ProductWithInventory[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedProductId, setSelectedProductId] = useState<number | null>(null);

    const [recipeItems, setRecipeItems] = useState<{ ingredient_id: string; quantity_required: string; name: string; unit: string }[]>([]);
    const [loadingRecipe, setLoadingRecipe] = useState(false);

    const [storeIngredients, setStoreIngredients] = useState<any[]>([]);
    const [globalIngredients, setGlobalIngredients] = useState<RawIngredient[]>([]);
    const [showAddIngredient, setShowAddIngredient] = useState(false);
    const [selectedAddId, setSelectedAddId] = useState('');
    const [saving, setSaving] = useState(false);
    const [successMsg, setSuccessMsg] = useState<string | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const loadData = useCallback(async () => {
        setLoading(true);
        const [prodRes, storeInvRes, globalRes] = await Promise.all([
            getProductsWithInventory(storeId),
            getStoreIngredients(storeId),
            getIngredientCatalog(storeId)
        ]);
        if (prodRes.success) setProducts(prodRes.data);
        if (storeInvRes.success) setStoreIngredients(storeInvRes.data);
        if (globalRes.success) setGlobalIngredients(globalRes.data);
        setLoading(false);
    }, [storeId]);

    useEffect(() => { loadData(); }, [loadData]);

    const handleSelectProduct = async (id: number) => {
        setSelectedProductId(id);
        setSuccessMsg(null);
        setErrorMsg(null);
        setLoadingRecipe(true);
        const res = await getProductRecipe(id);
        if (res.success) {
            const mapped = res.data.map((r: any) => {
                const globalItem = globalIngredients.find(g => g.id === r.ingredient_id);
                return {
                    ingredient_id: r.ingredient_id,
                    quantity_required: r.quantity_required.toString(),
                    name: globalItem?.name || 'Unknown',
                    unit: globalItem?.unit || 'unit'
                };
            });
            setRecipeItems(mapped);
        }
        setLoadingRecipe(false);
    };

    const handleSaveRecipe = async () => {
        if (!selectedProductId) return;
        setSaving(true);
        setSuccessMsg(null);
        setErrorMsg(null);

        for (const item of recipeItems) {
            if (!storeIngredients.some(si => si.ingredient_id === item.ingredient_id)) {
                await addIngredientToStore(storeId, item.ingredient_id);
            }
        }

        const validItems = recipeItems
            .filter(i => parseFloat(i.quantity_required) > 0)
            .map(i => ({ ingredient_id: i.ingredient_id, quantity_required: parseFloat(i.quantity_required) }));

        const res = await setProductRecipe(selectedProductId, validItems);
        if (res.success) {
            setSuccessMsg('Recipe saved successfully!');
            setTimeout(() => setSuccessMsg(null), 3000);
            loadData();
        } else {
            setErrorMsg(res.error ?? 'Failed to save recipe');
        }
        setSaving(false);
    };

    const handleAddIngredient = () => {
        if (!selectedAddId) return;
        if (recipeItems.some(r => r.ingredient_id === selectedAddId)) return;
        const globalItem = globalIngredients.find(g => g.id === selectedAddId);
        if (globalItem) {
            setRecipeItems([...recipeItems, { ingredient_id: globalItem.id, quantity_required: '1', name: globalItem.name, unit: globalItem.unit }]);
        }
        setSelectedAddId('');
        setShowAddIngredient(false);
    };

    if (loading) return <div className="flex h-64 items-center justify-center"><Loader2 className="animate-spin text-amber-500" /></div>;

    const selectedProduct = products.find(p => p.id === selectedProductId);

    return (
        <div className="flex flex-col md:flex-row gap-6 h-full min-h-[500px] md:min-h-0">
            <div className="w-full md:w-1/3 bg-white rounded-2xl border p-4 flex-shrink-0 flex flex-col md:overflow-y-auto max-h-[300px] md:max-h-none">
                <h3 className="font-bold text-gray-800 mb-4 px-2">Store Products</h3>
                <div className="space-y-2 overflow-y-auto custom-scrollbar pr-1">
                    {products.map(p => (
                        <button
                            key={p.id}
                            onClick={() => handleSelectProduct(p.id)}
                            className={`w-full text-left p-3 rounded-xl flex items-center gap-3 transition-all ${selectedProductId === p.id ? 'bg-amber-50 border border-amber-200' : 'hover:bg-gray-50 border border-transparent'}`}
                        >
                            <div className={`p-2 rounded-lg ${selectedProductId === p.id ? 'bg-amber-100 text-amber-600' : 'bg-gray-100 text-gray-500'}`}>
                                <Box size={18} />
                            </div>
                            <div className="font-medium text-sm text-gray-900">{p.name}</div>
                        </button>
                    ))}
                </div>
            </div>

            <div className="flex-1 bg-white rounded-2xl border flex flex-col overflow-hidden">
                {!selectedProduct ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
                        <Beaker size={48} className="mb-4 opacity-20" />
                        <p>Select a product to view and edit its recipe</p>
                    </div>
                ) : (
                    <>
                        <div className="p-6 border-b flex justify-between items-center bg-gray-50/50">
                            <div>
                                <h2 className="text-xl font-bold text-gray-900">{selectedProduct.name} Recipe</h2>
                                <p className="text-xs text-gray-500 mt-1">Define the raw ingredients consumed for 1 unit of this product.</p>
                            </div>
                            <button
                                onClick={handleSaveRecipe}
                                disabled={saving}
                                className="flex items-center gap-2 px-6 py-2.5 bg-amber-500 text-white rounded-xl font-bold text-sm hover:bg-amber-600 transition-all disabled:opacity-50"
                            >
                                {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                                Save Recipe
                            </button>
                        </div>

                        <div className="p-6 flex-1 overflow-y-auto">
                            {successMsg && (
                                <div className="mb-4 flex items-center gap-2 p-3 bg-green-50 border border-green-200 rounded-xl text-green-700 text-sm font-medium">
                                    <CheckCircle size={16} /> {successMsg}
                                </div>
                            )}
                            {errorMsg && (
                                <div className="mb-4 flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm font-medium">
                                    <AlertCircle size={16} /> {errorMsg}
                                    <button onClick={() => setErrorMsg(null)} className="ml-auto text-red-400 hover:text-red-600 text-xs underline">Dismiss</button>
                                </div>
                            )}

                            {loadingRecipe ? (
                                <div className="flex justify-center p-8"><Loader2 className="animate-spin text-amber-500" /></div>
                            ) : (
                                <div className="space-y-4 max-w-2xl">
                                    {recipeItems.length === 0 ? (
                                        <div className="p-6 text-center border-2 border-dashed border-gray-200 rounded-2xl text-gray-400">
                                            No ingredients added yet. Add an ingredient below.
                                        </div>
                                    ) : (
                                        recipeItems.map((item, idx) => (
                                            <div key={item.ingredient_id} className="flex items-center gap-4 bg-gray-50 p-3 rounded-xl border border-gray-100">
                                                <div className="p-2 bg-white rounded-lg text-gray-400 border border-gray-100 shadow-sm">
                                                    <Package size={16} />
                                                </div>
                                                <div className="flex-1 font-medium text-gray-800">{item.name}</div>
                                                <div className="flex items-center gap-2 w-32">
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="any"
                                                        value={item.quantity_required}
                                                        onChange={e => {
                                                            const updated = [...recipeItems];
                                                            updated[idx] = { ...updated[idx], quantity_required: e.target.value };
                                                            setRecipeItems(updated);
                                                        }}
                                                        className="w-full px-3 py-2 text-right border border-gray-200 rounded-lg text-sm bg-white font-bold focus:outline-none focus:ring-2 focus:ring-amber-400"
                                                    />
                                                    <span className="text-xs text-gray-500 w-8">{item.unit}</span>
                                                </div>
                                                <button
                                                    onClick={() => setRecipeItems(recipeItems.filter((_, i) => i !== idx))}
                                                    className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        ))
                                    )}

                                    {showAddIngredient ? (
                                        <div className="flex items-center gap-3 p-3 bg-amber-50 border border-amber-200 rounded-xl">
                                            <CustomSelect
                                                value={selectedAddId}
                                                onChange={setSelectedAddId}
                                                options={globalIngredients
                                                    .filter(g => !recipeItems.some(r => r.ingredient_id === g.id))
                                                    .map(g => ({ value: g.id, label: `${g.name} (${g.unit})` }))}
                                                placeholder="Select ingredient..."
                                                className="flex-1"
                                            />
                                            <button onClick={handleAddIngredient} disabled={!selectedAddId} className="px-4 py-2 bg-amber-500 text-white rounded-lg font-semibold text-sm hover:bg-amber-600 disabled:opacity-50 transition-all">Add</button>
                                            <button onClick={() => setShowAddIngredient(false)} className="px-3 py-2 border border-gray-200 text-gray-600 rounded-lg text-sm hover:bg-gray-50 transition-all">Cancel</button>
                                        </div>
                                    ) : (
                                        <button
                                            onClick={() => setShowAddIngredient(true)}
                                            className="flex items-center gap-2 text-sm text-amber-600 font-semibold hover:text-amber-700 transition-colors"
                                        >
                                            <Plus size={16} /> Add Ingredient
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
