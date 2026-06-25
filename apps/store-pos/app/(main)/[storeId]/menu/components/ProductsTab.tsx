'use client';

import { useState, useEffect } from 'react';
import type { ProductCategory, ProductWithInventory } from '@hopper/types';
import { Plus, Search, Edit2, Trash2, Package, X, AlertTriangle, Loader2 } from 'lucide-react';
import { getCategories, getCategoryColor } from '@/services/categoryService';
import { getAllProducts, deleteProduct } from '@/services/inventoryService';
import AddCategoryModal from '../../inventory/components/AddCategoryModal';
import DeleteCategoryModal from '../../inventory/components/DeleteCategoryModal';
import StoreProductModal from '../../products/components/StoreProductModal';
import { usePermission, PagePermissions } from '@/contexts/PermissionContext';
import ProductImage from '@/components/ProductImage';
import ProductCategoryCard from '@/components/ProductCategoryCard';

interface DeleteConfirmProps {
    product: ProductWithInventory;
    onConfirm: () => void;
    onCancel: () => void;
}

function DeleteConfirmModal({ product, onConfirm, onCancel }: DeleteConfirmProps) {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
                <div className="px-6 pt-6 pb-4 text-center">
                    <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-3">
                        <Trash2 size={24} className="text-red-500" />
                    </div>
                    <h3 className="text-lg font-bold text-gray-900">Delete Product?</h3>
                    <p className="text-sm text-gray-500 mt-1">
                        Delete <span className="font-semibold">&ldquo;{product.name}&rdquo;</span>? This cannot be undone.
                    </p>
                </div>
                <div className="flex gap-3 p-6 pt-2">
                    <button onClick={onCancel} className="flex-1 py-2.5 px-4 border-2 border-gray-200 text-gray-700 rounded-xl font-semibold text-sm hover:bg-gray-50 transition-all cursor-pointer">
                        Cancel
                    </button>
                    <button onClick={onConfirm} className="flex-1 py-2.5 px-4 bg-red-500 text-white rounded-xl font-semibold text-sm hover:bg-red-600 transition-all cursor-pointer">
                        Delete
                    </button>
                </div>
            </div>
        </div>
    );
}

export default function ProductsTab({ storeId }: { storeId: string }) {
    const { hasPermission, loading: permissionLoading } = usePermission();
    const hasEditPermission = hasPermission('edit', PagePermissions.PRODUCTS);
    const hasViewPermission = hasPermission('view', PagePermissions.PRODUCTS);

    const [products, setProducts] = useState<ProductWithInventory[]>([]);
    const [categories, setCategories] = useState<ProductCategory[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [showCategoryModal, setShowCategoryModal] = useState(false);
    const [showDeleteCategoryModal, setShowDeleteCategoryModal] = useState(false);
    const [categoryToDelete, setCategoryToDelete] = useState<ProductCategory | null>(null);
    const [editingProduct, setEditingProduct] = useState<ProductWithInventory | null>(null);
    const [productToDelete, setProductToDelete] = useState<ProductWithInventory | null>(null);
    const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);

    const loadProducts = async () => {
        setLoading(true);
        try {
            const result = await getAllProducts(storeId);
            if (result.success) {
                setProducts(result.data || []);
            } else {
                setError(result.error || 'Failed to load products');
            }
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Failed to load products');
        }
        setLoading(false);
    };

    const loadCategories = async () => {
        try {
            const data = await getCategories(storeId);
            setCategories(data);
        } catch (err) {
            console.error('Error loading categories:', err);
        }
    };

    useEffect(() => {
        loadProducts();
        loadCategories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [storeId]);

    if (permissionLoading) return <div className="p-4">Loading permissions...</div>;
    if (!hasViewPermission) return <div className="p-4">You do not have permission to access this page.</div>;

    const handleDelete = async (product: ProductWithInventory) => {
        try {
            const result = await deleteProduct(product.id);
            if (result.success) {
                setProductToDelete(null);
                loadProducts();
            } else {
                setError(result.error || 'Failed to delete product');
                setProductToDelete(null);
            }
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Failed to delete product');
            setProductToDelete(null);
        }
    };

    const handleEdit = (product: ProductWithInventory) => {
        setEditingProduct(product);
        setShowModal(true);
    };

    const handleDeleteCategory = (category: ProductCategory) => {
        setCategoryToDelete(category);
        setShowDeleteCategoryModal(true);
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
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                    <h2 className="text-xl font-bold text-gray-900 tracking-tight">Products</h2>
                    <p className="text-gray-500 text-sm mt-1">Manage your product catalog</p>
                </div>
                {hasEditPermission && (
                    <button
                        onClick={() => { setEditingProduct(null); setShowModal(true); }}
                        className="flex items-center gap-2 px-5 py-2.5 bg-accent text-white text-sm font-bold rounded-xl hover:bg-black transition-all shadow-lg shadow-(--accent)/20 active:scale-95">
                        <Plus size={18} strokeWidth={3} />
                        ADD PRODUCT
                    </button>
                )}
            </div>

            {error && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <AlertTriangle size={18} className="text-red-500" />
                        <span className="text-red-600 text-sm font-medium">{error}</span>
                    </div>
                    <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600"><X size={18} /></button>
                </div>
            )}

            <div className="mb-6">
                <div className="flex items-center justify-between mb-3">
                    <h3 className="text-base font-semibold text-gray-700">Categories</h3>
                    {hasEditPermission && (
                        <button
                            onClick={() => setShowCategoryModal(true)}
                            className="flex items-center gap-2 px-4 py-2 bg-accent text-white text-sm font-bold rounded-lg hover:bg-black transition-all active:scale-95"
                        >
                            <Plus size={16} strokeWidth={3} />
                            ADD CATEGORY
                        </button>
                    )}
                </div>
                <div className="flex flex-wrap gap-2">
                    <button
                        onClick={() => setSelectedCategoryId(null)}
                        className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border transition-all ${!selectedCategoryId ? 'bg-accent text-white border-accent' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'}`}
                    >
                        <span className="text-sm font-medium">All Products</span>
                        <span className={`text-xs px-1.5 py-0.5 rounded-full ${!selectedCategoryId ? 'bg-white/20' : 'bg-gray-100'}`}>{products.length}</span>
                    </button>
                    {categories.map(category => (
                        <ProductCategoryCard
                            key={category.id}
                            isAdminPage={true}
                            hasEditPermission={hasEditPermission}
                            handleDeleteCategory={handleDeleteCategory}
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
                        className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-accent transition-all shadow-sm"
                    />
                </div>
            </div>

            {loading ? (
                <div className="flex-1 flex items-center justify-center">
                    <Loader2 size={32} className="text-accent animate-spin" />
                </div>
            ) : filteredProducts.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center p-12 bg-white rounded-3xl border border-dashed border-gray-200 text-center">
                    <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                        <Package size={32} className="text-gray-300" />
                    </div>
                    <h3 className="text-lg font-bold text-gray-900 mb-2">No products found</h3>
                    <p className="text-gray-500 max-w-xs mx-auto mb-6">
                        {searchTerm ? 'Try adjusting your search.' : 'Add your first product to get started.'}
                    </p>
                    {hasEditPermission && !searchTerm && (
                        <button
                            onClick={() => { setEditingProduct(null); setShowModal(true); }}
                            className="text-accent font-semibold hover:underline"
                        >
                            Create Your First Product
                        </button>
                    )}
                </div>
            ) : (
                <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden flex-1 flex flex-col min-h-0">
                    <div className="overflow-auto custom-scrollbar flex-1">
                        <table className="w-full min-w-[800px]">
                            <thead>
                                <tr className="border-b border-gray-100 bg-gray-50/50">
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Product</th>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Category</th>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Description</th>
                                    <th className="px-6 py-4 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {filteredProducts.map(product => {
                                    const categoryColor = product.category_id ? getCategoryColor(product.category_id) : '#9CA3AF';
                                    return (
                                        <tr key={product.id} className="hover:bg-gray-50/50 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-12 h-12 rounded-lg relative overflow-hidden flex items-center justify-center shrink-0 border border-gray-100" style={{ backgroundColor: `${categoryColor}10` }}>
                                                        {product.image_url ? (
                                                            <ProductImage src={product.image_url} alt={product.name} />
                                                        ) : (
                                                            <Package size={20} style={{ color: categoryColor }} />
                                                        )}
                                                    </div>
                                                    <div>
                                                        <span className="font-semibold text-gray-900 block">{product.name || 'Unnamed'}</span>
                                                        <span className="text-xs text-gray-400 font-mono">ID: {product.id}</span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-white" style={{ backgroundColor: categoryColor }}>
                                                    {getCategoryName(product.category_id)}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="text-sm text-gray-500 line-clamp-1 max-w-xs">{product.description || '—'}</span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center justify-end gap-2">
                                                    {hasEditPermission && (
                                                        <>
                                                            <button onClick={() => handleEdit(product)} className="p-2 text-gray-400 hover:text-accent hover:bg-gray-100 rounded-lg transition-colors" title="Edit">
                                                                <Edit2 size={16} />
                                                            </button>
                                                            <button onClick={() => setProductToDelete(product)} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors" title="Delete">
                                                                <Trash2 size={16} />
                                                            </button>
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {showModal && (
                <StoreProductModal
                    storeId={storeId}
                    product={editingProduct}
                    categories={categories}
                    onClose={() => { setShowModal(false); setEditingProduct(null); }}
                    onSave={() => { setShowModal(false); loadProducts(); }}
                />
            )}

            <AddCategoryModal
                isOpen={showCategoryModal}
                storeId={storeId}
                onClose={() => setShowCategoryModal(false)}
                onSuccess={loadCategories}
            />
            <DeleteCategoryModal
                isOpen={showDeleteCategoryModal}
                category={categoryToDelete}
                productCount={categoryToDelete ? getProductCountForCategory(categoryToDelete) : 0}
                onClose={() => { setShowDeleteCategoryModal(false); setCategoryToDelete(null); }}
                onSuccess={loadCategories}
            />

            {productToDelete && (
                <DeleteConfirmModal
                    product={productToDelete}
                    onConfirm={() => handleDelete(productToDelete)}
                    onCancel={() => setProductToDelete(null)}
                />
            )}
        </div>
    );
}
