'use client';

import { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';
import { useAuth } from '@/contexts/AuthContext';
import type { ProductCategory, ProductWithInventory } from '@hopper/types';
import {
    Plus,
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
import AddFromCatalogModal from './components/AddFromCatalogModal';
import EditInventoryModal from './components/EditInventoryModal';
import { getCategories, getCategoryColor } from '@/services/categoryService';
import { getProductsWithInventory, removeProductFromStore, updateStock, getProductRecipe, getStoreIngredients } from '@/services/inventoryService';
import { usePermission, PagePermissions } from '@/contexts/PermissionContext';
import { handleError } from '@hopper/api';
import ProductImage from '@/components/ProductImage';
import ProductCategoryCard from '@/components/ProductCategoryCard';

export default function ProductsPage() {
    const { currentStore } = useAuth();
    const { hasPermission, loading: permissionLoading } = usePermission();
    const hasEditPermission = hasPermission('edit', PagePermissions.INVENTORY);
    const [products, setProducts] = useState<ProductWithInventory[]>([]);
    const [categories, setCategories] = useState<ProductCategory[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [showCatalogModal, setShowCatalogModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [editingProduct, setEditingProduct] = useState<ProductWithInventory | null>(null);
    const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [recipeProductIds, setRecipeProductIds] = useState<Set<number>>(new Set());
    const [canProduceMap, setCanProduceMap] = useState<Map<number, number>>(new Map());


    const loadProducts = useCallback(async () => {
        if (!currentStore) return;
        setLoading(true);
        try {
            const result = await getProductsWithInventory(currentStore.id);
            if (result.success) {
                const loadedProducts = result.data || [];
                setProducts(loadedProducts);

                // Batch-check which products have recipes
                const recipeIds = new Set<number>();
                const recipeDataMap = new Map<number, { ingredient_id: string; quantity_required: number }[]>();
                await Promise.all(
                    loadedProducts.map(async (p: ProductWithInventory) => {
                        const recipeResult = await getProductRecipe(p.id);
                        if (recipeResult.success && recipeResult.data && recipeResult.data.length > 0) {
                            recipeIds.add(p.id);
                            recipeDataMap.set(p.id, recipeResult.data.map((r: any) => ({
                                ingredient_id: r.ingredient_id,
                                quantity_required: r.quantity_required,
                            })));
                        }
                    })
                );
                setRecipeProductIds(recipeIds);

                // Calculate "can produce" for recipe products
                if (recipeIds.size > 0) {
                    const ingResult = await getStoreIngredients(currentStore.id);
                    if (ingResult.success) {
                        const ingStock = new Map<string, number>();
                        for (const inv of ingResult.data) {
                            ingStock.set(inv.ingredient_id, inv.current_stock);
                        }
                        const produceMap = new Map<number, number>();
                        for (const [productId, recipe] of recipeDataMap) {
                            if (recipe.length === 0) continue;
                            const maxUnits = Math.floor(Math.min(
                                ...recipe.map(r => {
                                    const available = ingStock.get(r.ingredient_id) ?? 0;
                                    return r.quantity_required > 0 ? available / r.quantity_required : 0;
                                })
                            ));
                            produceMap.set(productId, Math.max(0, maxUnits));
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
    }, [currentStore]);

    const loadCategories = useCallback(async () => {
        try {
            const data = await getCategories();
            setCategories(data);
        } catch (err) {
            console.error('Error loading categories:', err);
        }
    }, []);

    useEffect(() => {
        if (!currentStore) return;
        loadProducts();
        loadCategories();
    }, [currentStore, loadProducts, loadCategories]);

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
                <p className="text-sm text-gray-500">
                    You don&apos;t have permission to view products.
                </p>
            </div>
        );
    }

    const handleRemove = async (product: ProductWithInventory) => {
        if (!currentStore) return;
        if (!confirm(`Remove "${product.name}" from your store's inventory?`)) return;

        try {
            const result = await removeProductFromStore(currentStore.id, product.id);
            if (result.success) {
                loadProducts();
            } else {
                setError(result.error || 'Failed to remove product');
            }
        } catch (err) {
            const apiError = handleError(err);
            setError(apiError.message || 'Failed to remove product');
        }
    };

    const handleEdit = (product: ProductWithInventory, e: React.MouseEvent) => {
        e.stopPropagation();
        setEditingProduct(product);
        setShowEditModal(true);
    };

    const handleStockUpdate = async (newStock: number, newPrice: number) => {
        if (!currentStore || !editingProduct) return;

        try {
            const result = await updateStock(currentStore.id, editingProduct.id, newStock, newPrice);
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



    const getProductCountForCategory = (category: ProductCategory) => {
        return products.filter(p => p.category_id === category.id).length;
    };

    const filteredProducts = products.filter(p => {
        const matchesSearch =
            (p.name?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
            (p.description?.toLowerCase() || '').includes(searchTerm.toLowerCase());
        const matchesCategory = !selectedCategoryId || p.category_id === selectedCategoryId;
        return matchesSearch && matchesCategory;
    });

    const getCategoryName = (categoryId: number | null) => {
        if (!categoryId) return 'Uncategorized';
        const cat = categories.find(c => c.id === categoryId);
        return cat?.name || 'Unknown';
    };

    return (
        <div className="max-w-[1600px] mx-auto p-6 h-full flex flex-col">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Store Inventory</h1>
                    <p className="text-gray-500 text-sm mt-1">Manage products and stock levels for this store</p>
                </div>
                {hasEditPermission && (
                    <button
                        onClick={() => setShowCatalogModal(true)}
                        className="flex items-center gap-2 px-5 py-2.5 bg-[var(--accent)] text-white text-sm font-bold rounded-xl hover:bg-black transition-all shadow-lg shadow-[var(--accent)]/20 active:scale-95">
                        <Plus size={18} strokeWidth={3} />
                        ADD FROM CATALOG
                    </button>
                )}
            </div>

            {/* Error Display */}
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

            {/* Categories Section */}
            <div className="mb-6">
                <div className="flex items-center justify-between mb-3">
                    <h2 className="text-lg font-semibold text-gray-700">Categories</h2>
                </div>

                <div className="flex flex-wrap gap-2">
                    <button
                        onClick={() => setSelectedCategoryId(null)}
                        className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border transition-all ${!selectedCategoryId
                            ? 'bg-accent text-white border-accent'
                            : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                            }`}
                    >
                        <span className="text-sm font-medium">All Products</span>
                        <span className={`text-xs px-1.5 py-0.5 rounded-full ${!selectedCategoryId ? 'bg-white/20' : 'bg-gray-100'}`}>
                            {products.length}
                        </span>
                    </button>

                    {categories
                        .filter((category) => getProductCountForCategory(category) > 0)
                        .map((category) => {
                            return (
                                <ProductCategoryCard
                                    isAdminPage={false}
                                    hasEditPermission={hasEditPermission}
                                    handleDeleteCategory={null}
                                    key={category.id}
                                    category={category}
                                    getProductCountForCategory={getProductCountForCategory}
                                    selectedCategoryId={selectedCategoryId}
                                    setSelectedCategoryId={setSelectedCategoryId}
                                    getCategoryColor={getCategoryColor}
                                />
                            );
                        })}
                </div>
            </div>

            {/* Toolbar */}
            <div className="flex gap-3 mb-6">
                <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                    <input
                        type="text"
                        placeholder="Search products..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)] transition-all shadow-sm"
                    />
                </div>
                <button className="px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-50 flex items-center gap-2 shadow-sm transition-colors">
                    <Filter size={16} />
                    Filter
                </button>
            </div>

            {/* Grid Content */}
            {loading ? (
                <div className="flex-1 flex items-center justify-center">
                    <div className="flex flex-col items-center gap-3">
                        <div className="w-8 h-8 border-4 border-[var(--accent)] border-t-transparent rounded-full animate-spin"></div>
                        <p className="text-gray-500 font-medium">Loading products...</p>
                    </div>
                </div>
            ) : filteredProducts.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center p-12 bg-white rounded-3xl border border-dashed border-gray-200 text-center">
                    <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                        <Package size={32} className="text-gray-300" />
                    </div>
                    <h3 className="text-lg font-bold text-gray-900 mb-2">No products in inventory</h3>
                    <p className="text-gray-500 max-w-xs mx-auto mb-6">
                        Add products from the global catalog to start managing your store&apos;s inventory.
                    </p>
                    <button
                        onClick={() => setShowCatalogModal(true)}
                        className="text-[var(--accent)] font-semibold hover:underline"
                    >
                        Browse Product Catalog
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4 pb-20">
                    {filteredProducts.map((product) => {
                        const categoryColor = product.category_id
                            ? getCategoryColor(product.category_id)
                            : '#9CA3AF';
                        const stock = product.inventory?.current_stock ?? 0;
                        const isLowStock = stock > 0 && stock <= 10;
                        const isOutOfStock = stock === 0;
                        return (
                            <div
                                key={product.id}
                                onClick={hasEditPermission ? (e) => handleEdit(product, e) : undefined}
                                className={`group bg-white rounded-2xl border border-gray-200 shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden flex flex-col ${hasEditPermission ? 'cursor-pointer' : ''}`}
                            >
                                <div className="aspect-[4/3] relative bg-gray-50 flex items-center justify-center overflow-hidden border-b border-gray-100">
                                    {product.image_url ? (
                                        <ProductImage src={product.image_url} alt={product.name} />
                                    ) : (
                                        <Image
                                            src="/logo_placeholder.svg"
                                            alt={product.name}
                                            fill
                                            sizes="250px"
                                            className="object-contain p-6 opacity-25"
                                        />
                                    )}
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                                    <div className="absolute bottom-2 left-2 right-2 flex justify-end opacity-0 group-hover:opacity-100 transition-all translate-y-2 group-hover:translate-y-0 duration-300">
                                        <span className={`px-2 py-1 rounded-lg text-xs font-bold bg-white text-${isOutOfStock ? 'red' : isLowStock ? 'amber' : 'green'}-600 shadow-sm`}>
                                            {stock} in stock
                                        </span>
                                    </div>
                                </div>

                                <div
                                    className="px-4 py-3 border-b border-gray-50"
                                    style={{ borderLeftColor: categoryColor, borderLeftWidth: '4px' }}
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="flex-1 min-w-0">
                                            <h3 className="font-bold text-gray-900 truncate group-hover:text-[var(--accent)] transition-colors">
                                                {product.name || 'Unnamed Product'}
                                            </h3>
                                            <div className="flex items-center gap-1.5 mt-1">
                                                <span className="inline-flex items-center gap-1.5 text-xs text-gray-500">
                                                    <div
                                                        className="w-2 h-2 rounded-full"
                                                        style={{ backgroundColor: categoryColor }}
                                                    />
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
                                        <div className={`flex items-center justify-between p-2 rounded-lg ${isOutOfStock ? 'bg-red-50' : isLowStock ? 'bg-amber-50' : 'bg-green-50'
                                            }`}>
                                            <span className={`text-xs font-medium ${isOutOfStock ? 'text-red-600' : isLowStock ? 'text-amber-600' : 'text-green-600'
                                                }`}>
                                                {isOutOfStock ? 'Out of Stock' : isLowStock ? 'Low Stock' : 'In Stock'}
                                            </span>
                                        </div>
                                        {recipeProductIds.has(product.id) && (
                                            <div className="mt-1.5 flex items-center gap-1.5 text-xs text-blue-600">
                                                <Beaker size={12} />
                                                <span className="font-medium">
                                                    Can make: {canProduceMap.get(product.id) ?? 0}
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    {hasEditPermission && (
                                        <div className="mt-3 pt-3 border-t border-gray-50 flex justify-end gap-2">
                                            <button
                                                onClick={(e) => { e.stopPropagation(); handleRemove(product); }}
                                                className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                title="Remove from store"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                            <button
                                                onClick={(e) => handleEdit(product, e)}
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

            {/* Add from Catalog Modal */}
            {showCatalogModal && currentStore && (
                <AddFromCatalogModal
                    storeId={currentStore.id}
                    existingProductIds={products.map(p => p.id)}
                    onClose={() => setShowCatalogModal(false)}
                    onSuccess={() => { setShowCatalogModal(false); loadProducts(); }}
                />
            )}

            {/* Edit Inventory Modal */}
            {showEditModal && editingProduct && (
                <EditInventoryModal
                    product={editingProduct}
                    hasRecipe={recipeProductIds.has(editingProduct.id)}
                    onClose={() => { setShowEditModal(false); setEditingProduct(null); }}
                    onSave={handleStockUpdate}
                />
            )}


        </div>
    );
}
