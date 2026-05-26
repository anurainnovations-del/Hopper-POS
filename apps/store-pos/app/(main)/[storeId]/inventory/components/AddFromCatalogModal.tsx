'use client';

import { useState, useEffect } from 'react';
import { X, Search, Plus, Check, Package, Loader2 } from 'lucide-react';
import type { ProductWithInventory, ProductCategory } from '@hopper/types';
import { getAllProducts, addProductToStore } from '@/services/inventoryService';
import { getCategories, getCategoryColor } from '@/services/categoryService';
import { handleError } from '@hopper/api';

interface AddFromCatalogModalProps {
    storeId: string;
    existingProductIds: number[];
    onClose: () => void;
    onSuccess: () => void;
}

export default function AddFromCatalogModal({
    storeId,
    existingProductIds,
    onClose,
    onSuccess
}: AddFromCatalogModalProps) {
    const [products, setProducts] = useState<ProductWithInventory[]>([]);
    const [categories, setCategories] = useState<ProductCategory[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedProducts, setSelectedProducts] = useState<Map<number, { stock: number; priceStr: string }>>(new Map()); // productId -> { stock, priceStr }
    const [adding, setAdding] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const load = async () => {
            setLoading(true);
            try {
                const [productsRes, categoriesData] = await Promise.all([
                    getAllProducts(),
                    getCategories()
                ]);
                if (productsRes.success) {
                    // Filter out products already in store
                    const available = (productsRes.data || []).filter(
                        (p: ProductWithInventory) => !existingProductIds.includes(p.id)
                    );
                    setProducts(available);
                }
                setCategories(categoriesData);
            } catch (err) {
                console.error('Error loading catalog:', err);
            }
            setLoading(false);
        };
        load();
    }, [existingProductIds]);

    const getCategoryName = (categoryId: number | null) => {
        if (!categoryId) return 'Uncategorized';
        const cat = categories.find(c => c.id === categoryId);
        return cat?.name || 'Unknown';
    };

    const toggleProduct = (productId: number) => {
        const newSelected = new Map(selectedProducts);
        if (newSelected.has(productId)) {
            newSelected.delete(productId);
        } else {
            newSelected.set(productId, { stock: 0, priceStr: '0.00' });
        }
        setSelectedProducts(newSelected);
    };

    const updateStock = (productId: number, stock: number) => {
        const newSelected = new Map(selectedProducts);
        const current = newSelected.get(productId) || { stock: 0, priceStr: '0.00' };
        newSelected.set(productId, { ...current, stock });
        setSelectedProducts(newSelected);
    };

    const updatePrice = (productId: number, value: string) => {
        if (value !== '' && !/^\d*\.?\d{0,2}$/.test(value)) return;
        const newSelected = new Map(selectedProducts);
        const current = newSelected.get(productId) || { stock: 0, priceStr: '0.00' };
        newSelected.set(productId, { ...current, priceStr: value });
        setSelectedProducts(newSelected);
    };

    const formatPrice = (productId: number) => {
        const newSelected = new Map(selectedProducts);
        const current = newSelected.get(productId);
        if (!current) return;
        const num = parseFloat(current.priceStr) || 0;
        newSelected.set(productId, { ...current, priceStr: num.toFixed(2) });
        setSelectedProducts(newSelected);
    };

    const handleAdd = async () => {
        if (selectedProducts.size === 0) return;

        setAdding(true);
        setError(null);

        try {
            const promises = Array.from(selectedProducts.entries()).map(([productId, { stock, priceStr }]) =>
                addProductToStore(storeId, productId, stock, parseFloat(priceStr) || 0)
            );
            await Promise.all(promises);
            onSuccess();
        } catch (err) {
            const apiError = handleError(err);
            setError(apiError.message || 'Failed to add products');
        } finally {
            setAdding(false);
        }
    };

    const filteredProducts = products.filter(p =>
        (p.name?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
        (p.description?.toLowerCase() || '').includes(searchTerm.toLowerCase())
    );

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between flex-shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-[var(--accent)]/10 rounded-xl flex items-center justify-center">
                            <Plus size={20} className="text-[var(--accent)]" />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-gray-900">Add from Catalog</h3>
                            <p className="text-xs text-gray-500">Select products to add to your store</p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-50"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Search */}
                <div className="px-6 py-3 border-b border-gray-100">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                        <input
                            type="text"
                            placeholder="Search catalog..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:bg-white"
                        />
                    </div>
                </div>

                {/* Error */}
                {error && (
                    <div className="px-6 py-3">
                        <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">{error}</div>
                    </div>
                )}

                {/* Product List */}
                <div className="flex-1 overflow-y-auto p-4">
                    {loading ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 size={32} className="text-[var(--accent)] animate-spin" />
                        </div>
                    ) : filteredProducts.length === 0 ? (
                        <div className="text-center py-12">
                            <Package size={40} className="text-gray-300 mx-auto mb-3" />
                            <p className="text-gray-500">
                                {products.length === 0
                                    ? 'All products are already in your store.'
                                    : 'No products match your search.'}
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {filteredProducts.map((product) => {
                                const isSelected = selectedProducts.has(product.id);
                                const categoryColor = product.category_id
                                    ? getCategoryColor(product.category_id)
                                    : '#9CA3AF';

                                return (
                                    <div
                                        key={product.id}
                                        className={`p-4 rounded-xl border-2 transition-all cursor-pointer ${isSelected
                                            ? 'border-[var(--accent)] bg-[var(--accent)]/5'
                                            : 'border-gray-200 hover:border-gray-300 bg-white'
                                            }`}
                                        onClick={() => toggleProduct(product.id)}
                                    >
                                        <div className="flex items-start gap-4">
                                            {/* Checkbox */}
                                            <div className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center flex-shrink-0 mt-0.5 transition-all ${isSelected
                                                ? 'bg-[var(--accent)] border-[var(--accent)]'
                                                : 'border-gray-300'
                                                }`}>
                                                {isSelected && <Check size={14} className="text-white" strokeWidth={3} />}
                                            </div>

                                            {/* Product Info */}
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2 mb-1">
                                                    <h4 className="font-semibold text-gray-900">{product.name}</h4>
                                                    <span
                                                        className="px-2 py-0.5 rounded-full text-xs font-medium text-white"
                                                        style={{ backgroundColor: categoryColor }}
                                                    >
                                                        {getCategoryName(product.category_id)}
                                                    </span>
                                                </div>
                                                {product.description && (
                                                    <p className="text-sm text-gray-500 line-clamp-1">{product.description}</p>
                                                )}
                                            </div>

                                            {/* Stock & Price Inputs */}
                                            {isSelected && (
                                                <div className="flex items-center gap-3" onClick={e => e.stopPropagation()}>
                                                    <div className="flex items-center gap-1">
                                                        <label className="text-xs text-gray-500">₱</label>
                                                        <input
                                                            type="text"
                                                            inputMode="decimal"
                                                            placeholder="0.00"
                                                            value={selectedProducts.get(product.id)?.priceStr ?? '0.00'}
                                                            onFocus={(e) => e.target.select()}
                                                            onChange={(e) => updatePrice(product.id, e.target.value)}
                                                            onBlur={() => formatPrice(product.id)}
                                                            className="w-20 px-2 py-1.5 border border-gray-200 rounded-lg text-sm text-center focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                                                        />
                                                    </div>
                                                    <div className="flex items-center gap-1">
                                                        <label className="text-xs text-gray-500">Stock:</label>
                                                        <input
                                                            type="number"
                                                            min="0"
                                                            value={selectedProducts.get(product.id)?.stock || 0}
                                                            onFocus={(e) => e.target.select()}
                                                            onChange={(e) => updateStock(product.id, parseInt(e.target.value) || 0)}
                                                            className="w-20 px-2 py-1.5 border border-gray-200 rounded-lg text-sm text-center focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                                                        />
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between bg-gray-50/50">
                    <span className="text-sm text-gray-500">
                        {selectedProducts.size} product{selectedProducts.size !== 1 ? 's' : ''} selected
                    </span>
                    <div className="flex gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-medium hover:bg-white"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleAdd}
                            disabled={selectedProducts.size === 0 || adding}
                            className="px-5 py-2.5 rounded-xl bg-[var(--accent)] text-white font-bold hover:bg-black flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {adding ? <Loader2 size={18} className="animate-spin" /> : <Plus size={18} />}
                            Add to Store
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
