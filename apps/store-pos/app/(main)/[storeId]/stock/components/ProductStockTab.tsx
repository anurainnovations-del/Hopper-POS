'use client';

import { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';
import type { ProductCategory, ProductWithInventory } from '@hopper/types';
import {
    Search,
    Filter,
    Edit2,
    Trash2,
    Package,
    X,
    AlertTriangle,
    Loader2,
    XCircle,
    Beaker
} from 'lucide-react';
import EditInventoryModal from '../../inventory/components/EditInventoryModal';
import { getCategories, getCategoryColor } from '@/services/categoryService';
import { getProductsWithInventory, removeProductFromStore, updateStock, batchGetProductRecipes, getStoreIngredients } from '@/services/inventoryService';
import { usePermission, PagePermissions } from '@/contexts/PermissionContext';
import { handleError } from '@hopper/api';
import ProductImage from '@/components/ProductImage';
import ProductCategoryCard from '@/components/ProductCategoryCard';

interface RemoveConfirmModalProps {
    product: ProductWithInventory;
    onConfirm: () => void;
    onCancel: () => void;
}

function RemoveConfirmModal({ product, onConfirm, onCancel }: RemoveConfirmModalProps) {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
                <div className="px-6 pt-6 pb-4 text-center">
                    <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-3">
                        <Trash2 size={24} className="text-red-500" />
                    </div>
                    <h3 className="text-lg font-bold text-gray-900">Remove from Store?</h3>
                    <p className="text-sm text-gray-500 mt-1">
                        Remove <span className="font-semibold">&ldquo;{product.name}&rdquo;</span> from your store&apos;s inventory?
                    </p>
                </div>
                <div className="flex gap-3 p-6 pt-2">
                    <button onClick={onCancel} className="flex-1 py-2.5 px-4 border-2 border-gray-200 text-gray-700 rounded-xl font-semibold text-sm hover:bg-gray-50 transition-all cursor-pointer">Cancel</button>
                    <button onClick={onConfirm} className="flex-1 py-2.5 px-4 bg-red-500 text-white rounded-xl font-semibold text-sm hover:bg-red-600 transition-all cursor-pointer">Remove</button>
                </div>
            </div>
        </div>
    );
}

export default function ProductStockTab({ storeId }: { storeId: string }) {
    const { hasPermission, loading: permissionLoading } = usePermission();
    const hasEditPermission = hasPermission('edit', PagePermissions.INVENTORY);
    const [products, setProducts] = useState<ProductWithInventory[]>([]);
    const [categories, setCategories] = useState<ProductCategory[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [showEditModal, setShowEditModal] = useState(false);
    const [editingProduct, setEditingProduct] = useState<ProductWithInventory | null>(null);
    const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [recipeProductIds, setRecipeProductIds] = useState<Set<number>>(new Set());
    const [canProduceMap, setCanProduceMap] = useState<Map<number, number>>(new Map());
    const [removingProduct, setRemovingProduct] = useState<ProductWithInventory | null>(null);

    const loadProducts = useCallback(async () => {
        setLoading(true);
        try {
            const result = await getProductsWithInventory(storeId);
            if (result.success) {
                const loadedProducts = result.data || [];
                setProducts(loadedProducts);

                const allRecipes = await batchGetProductRecipes(loadedProducts.map((p: ProductWithInventory) => p.id));
                const recipeIds = new Set<number>(
                    Object.entries(allRecipes)
                        .filter(([, items]) => items.length > 0)
                        .map(([id]) => Number(id))
                );
                setRecipeProductIds(recipeIds);

                if (recipeIds.size > 0) {
                    const ingResult = await getStoreIngredients(storeId);
                    if (ingResult.success) {
                        const ingStock = new Map<string, number>();
                        for (const inv of ingResult.data) {
                            ingStock.set(inv.ingredient_id, inv.current_stock);
                        }
                        const produceMap = new Map<number, number>();
                        for (const [productId, recipe] of Object.entries(allRecipes)) {
                            if (recipe.length === 0) continue;
                            const maxUnits = Math.floor(Math.min(
                                ...recipe.map(r => {
                                    const available = ingStock.get(r.ingredient_id) ?? 0;
                                    return r.quantity_required > 0 ? available / r.quantity_required : 0;
                                })
                            ));
                            produceMap.set(Number(productId), Math.max(0, maxUnits));
                        }
                        setCanProduceMap(produceMap);
                    }
                }
            } else {
                setError(result.error || 'Failed to load products');
            }
        } catch (err) {
            const apiError = handleError(err);
            setError(apiError.message || 'Failed to load products');
        }
        setLoading(false);
    }, [storeId]);

    const loadCategories = useCallback(async () => {
        try {
            const data = await getCategories(storeId);
            setCategories(data);
        } catch (err) {
            console.error('Error loading categories:', err);
        }
    }, [storeId]);

    useEffect(() => {
        loadProducts();
        loadCategories();
    }, [loadProducts, loadCategories]);

    if (permissionLoading) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="w-8 h-8 border-4 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    if (!hasPermission('view', PagePermissions.INVENTORY)) {
        return (
            <div className="flex flex-col items-center justify-center h-full text-center">
                <XCircle size={48} className="text-red-400 mb-3" />
                <h2 className="text-lg font-bold text-gray-900">Access denied</h2>
                <p className="text-sm text-gray-500">You don&apos;t have permission to view stock.</p>
            </div>
        );
    }

    const handleRemove = async (product: ProductWithInventory) => {
        try {
            const result = await removeProductFromStore(storeId, product.id);
            if (result.success) {
                loadProducts();
            } else {
                setError(result.error || 'Failed to remove product');
            }
        } catch (err) {
            const apiError = handleError(err);
            setError(apiError.message || 'Failed to remove product');
        }
        setRemovingProduct(null);
    };

    const handleEdit = (product: ProductWithInventory, e: React.MouseEvent) => {
        e.stopPropagation();
        setEditingProduct(product);
        setShowEditModal(true);
    };

    const handleStockUpdate = async (newStock: number, newPrice: number) => {
        if (!editingProduct) return;
        try {
            const result = await updateStock(storeId, editingProduct.id, newStock, newPrice);
            if (result.success) {
                loadProducts();
                setShowEditModal(false);
            } else {
                throw new Error(result.error);
            }
        } catch (err) {
            const apiError = handleError(err);
            setError(apiError.message || 'Failed to update stock');
        }
    };

    const getProductCountForCategory = (category: ProductCategory) =>
        products.filter(p => p.category_id === category.id).length;

    const filteredProducts = products.filter(p => {
        const matchesSearch =
            (p.name?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
            (p.description?.toLowerCase() || '').includes(searchTerm.toLowerCase());
        const matchesCategory = !selectedCategoryId || p.category_id === selectedCategoryId;
        return matchesSearch && matchesCategory;
    });

    const getCategoryName = (categoryId: number | null) => {
        if (!categoryId) return 'Uncategorized';
        return categories.find(c => c.id === categoryId)?.name || 'Unknown';
    };

    return (
        <div className="max-w-[1600px] mx-auto h-full flex flex-col">
            {error && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <AlertTriangle size={18} className="text-red-500" />
                        <span className="text-red-600 text-sm font-medium">{error}</span>
                    </div>
                    <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600">
                        <X size={18} />
                    </button>
                </div>
            )}

            <div className="mb-6">
                <div className="flex items-center justify-between mb-3">
                    <h2 className="text-lg font-semibold text-gray-700">Categories</h2>
                </div>
                <div className="flex flex-wrap gap-2">
                    <button
                        onClick={() => setSelectedCategoryId(null)}
                        className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border transition-all ${!selectedCategoryId ? 'bg-accent text-white border-accent' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'}`}
                    >
                        <span className="text-sm font-medium">All Products</span>
                        <span className={`text-xs px-1.5 py-0.5 rounded-full ${!selectedCategoryId ? 'bg-white/20' : 'bg-gray-100'}`}>{products.length}</span>
                    </button>
                    {categories.filter(c => getProductCountForCategory(c) > 0).map(category => (
                        <ProductCategoryCard
                            key={category.id}
                            isAdminPage={false}
                            hasEditPermission={hasEditPermission}
                            handleDeleteCategory={null}
                            category={category}
                            getProductCountForCategory={getProductCountForCategory}
                            selectedCategoryId={selectedCategoryId}
                            setSelectedCategoryId={setSelectedCategoryId}
                            getCategoryColor={getCategoryColor}
                        />
                    ))}
                </div>
            </div>

            <div className="flex gap-3 mb-6">
                <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                    <input
                        type="text"
                        placeholder="Search products..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)] transition-all shadow-sm"
                    />
                </div>
                <button className="px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-50 flex items-center gap-2 shadow-sm transition-colors">
                    <Filter size={16} />
                    Filter
                </button>
            </div>

            {loading ? (
                <div className="flex-1 flex items-center justify-center">
                    <div className="flex flex-col items-center gap-3">
                        <div className="w-8 h-8 border-4 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
                        <p className="text-gray-500 font-medium">Loading products...</p>
                    </div>
                </div>
            ) : filteredProducts.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center p-12 bg-white rounded-3xl border border-dashed border-gray-200 text-center">
                    <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                        <Package size={32} className="text-gray-300" />
                    </div>
                    <h3 className="text-lg font-bold text-gray-900 mb-2">No products in inventory</h3>
                    <p className="text-gray-500 max-w-xs mx-auto">Go to <strong>Menu</strong> to create products for this store.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4 pb-20">
                    {filteredProducts.map(product => {
                        const categoryColor = product.category_id ? getCategoryColor(product.category_id) : '#9CA3AF';
                        const stock = product.inventory?.current_stock ?? 0;
                        const isLowStock = stock > 0 && stock <= 10;
                        const isOutOfStock = stock === 0;
                        return (
                            <div
                                key={product.id}
                                onClick={hasEditPermission ? e => handleEdit(product, e) : undefined}
                                className={`group bg-white rounded-2xl border border-gray-200 shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden flex flex-col ${hasEditPermission ? 'cursor-pointer' : ''}`}
                            >
                                <div className="aspect-[4/3] relative bg-gray-50 flex items-center justify-center overflow-hidden border-b border-gray-100">
                                    {product.image_url ? (
                                        <ProductImage src={product.image_url} alt={product.name} />
                                    ) : (
                                        <Image src="/logo_placeholder.svg" alt={product.name} fill sizes="250px" className="object-contain p-6 opacity-25" />
                                    )}
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                                    <div className="absolute bottom-2 left-2 right-2 flex justify-end opacity-0 group-hover:opacity-100 transition-all translate-y-2 group-hover:translate-y-0 duration-300">
                                        <span className={`px-2 py-1 rounded-lg text-xs font-bold bg-white text-${isOutOfStock ? 'red' : isLowStock ? 'amber' : 'green'}-600 shadow-sm`}>
                                            {stock} in stock
                                        </span>
                                    </div>
                                </div>

                                <div className="px-4 py-3 border-b border-gray-50" style={{ borderLeftColor: categoryColor, borderLeftWidth: '4px' }}>
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="flex-1 min-w-0">
                                            <h3 className="font-bold text-gray-900 truncate group-hover:text-[var(--accent)] transition-colors">
                                                {product.name || 'Unnamed Product'}
                                            </h3>
                                            <div className="flex items-center gap-1.5 mt-1">
                                                <span className="inline-flex items-center gap-1.5 text-xs text-gray-500">
                                                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: categoryColor }} />
                                                    {getCategoryName(product.category_id)}
                                                </span>
                                                {recipeProductIds.has(product.id) && (
                                                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded-full">
                                                        <Beaker size={10} /> Recipe
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        <span className="text-lg font-bold text-gray-900 whitespace-nowrap">
                                            ₱{product.inventory?.price?.toFixed(2) ?? '0.00'}
                                        </span>
                                    </div>
                                </div>

                                <div className="p-4 flex-1 flex flex-col">
                                    {product.description && (
                                        <p className="text-xs text-gray-500 line-clamp-2 mb-4">{product.description}</p>
                                    )}
                                    <div className="mt-auto">
                                        <div className={`flex items-center justify-between p-2 rounded-lg ${isOutOfStock ? 'bg-red-50' : isLowStock ? 'bg-amber-50' : 'bg-green-50'}`}>
                                            <span className={`text-xs font-medium ${isOutOfStock ? 'text-red-600' : isLowStock ? 'text-amber-600' : 'text-green-600'}`}>
                                                {isOutOfStock ? 'Out of Stock' : isLowStock ? 'Low Stock' : 'In Stock'}
                                            </span>
                                        </div>
                                        {recipeProductIds.has(product.id) && (
                                            <div className="mt-1.5 flex items-center gap-1.5 text-xs text-blue-600">
                                                <Beaker size={12} />
                                                <span className="font-medium">Can make: {canProduceMap.get(product.id) ?? 0}</span>
                                            </div>
                                        )}
                                    </div>
                                    {hasEditPermission && (
                                        <div className="mt-3 pt-3 border-t border-gray-50 flex justify-end gap-2">
                                            <button
                                                onClick={e => { e.stopPropagation(); setRemovingProduct(product); }}
                                                className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                title="Remove from store"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                            <button
                                                onClick={e => handleEdit(product, e)}
                                                className="p-2 text-gray-400 hover:text-[var(--accent)] hover:bg-gray-50 rounded-lg transition-colors"
                                                title="Edit stock"
                                            >
                                                <Edit2 size={16} />
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {showEditModal && editingProduct && (
                <EditInventoryModal
                    product={editingProduct}
                    hasRecipe={recipeProductIds.has(editingProduct.id)}
                    onClose={() => { setShowEditModal(false); setEditingProduct(null); }}
                    onSave={handleStockUpdate}
                />
            )}

            {removingProduct && (
                <RemoveConfirmModal
                    product={removingProduct}
                    onConfirm={() => handleRemove(removingProduct)}
                    onCancel={() => setRemovingProduct(null)}
                />
            )}
        </div>
    );
}
