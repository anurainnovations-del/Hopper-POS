'use client';
import { useState, useEffect, useCallback } from 'react';
import { getProductsWithInventory, getProductRecipe, setProductRecipe, getIngredientCatalog, addIngredientToStore, getStoreIngredients } from '@/services/inventoryService';
import type { ProductWithInventory, RawIngredient } from '@hopper/types';
import CustomSelect from '@/components/CustomSelect';
import { Loader2, Plus, Save, Trash2, Box, Beaker, Package } from 'lucide-react';

export default function RecipesTab({ storeId }: { storeId: string }) {
    const [products, setProducts] = useState<ProductWithInventory[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedProductId, setSelectedProductId] = useState<number | null>(null);

    const [recipeItems, setRecipeItems] = useState<{ ingredient_id: string; quantity_required: string; name: string; unit: string }[]>([]);
    const [loadingRecipe, setLoadingRecipe] = useState(false);
    
    // Globals & Store inventory to pick from
    const [storeIngredients, setStoreIngredients] = useState<any[]>([]);
    const [globalIngredients, setGlobalIngredients] = useState<RawIngredient[]>([]);
    const [showAddIngredient, setShowAddIngredient] = useState(false);
    const [selectedAddId, setSelectedAddId] = useState('');
    const [saving, setSaving] = useState(false);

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
        
        // Ensure added ingredients are in the store's inventory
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
            alert('Recipe saved successfully!');
            loadData(); // refresh store inventory
        } else {
            alert('Error saving recipe: ' + res.error);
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
            {/* Products List Sidebar */}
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

            {/* Recipe Edit View */}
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
                            <button disabled className="flex items-center gap-2 px-6 py-2.5 bg-gray-200 text-gray-400 rounded-xl font-bold text-sm shadow-none cursor-not-allowed">
                                <Save size={16} />
                                Read Only
                            </button>
                        </div>
                        
                        <div className="p-6 flex-1 overflow-y-auto">
                            {loadingRecipe ? (
                                <div className="flex justify-center p-8"><Loader2 className="animate-spin text-amber-500" /></div>
                            ) : (
                                <div className="space-y-4 max-w-2xl">
                                    {recipeItems.length === 0 ? (
                                        <div className="p-6 text-center border-2 border-dashed border-gray-200 rounded-2xl text-gray-400">
                                            No ingredients added yet.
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
                                                        value={item.quantity_required}
                                                        readOnly
                                                        disabled
                                                        className="w-full px-3 py-2 text-right border border-gray-200 rounded-lg text-sm bg-gray-100 text-gray-500 font-bold cursor-not-allowed" 
                                                    />
                                                    <span className="text-xs text-gray-500 w-8">{item.unit}</span>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                    
                                    {/* Modification disabled */}
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
