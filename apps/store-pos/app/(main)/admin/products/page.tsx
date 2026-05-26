'use client';

import { useState, useEffect } from 'react';
import type { ProductCategory, ProductWithInventory } from '@hopper/types';
import {
    Plus,
    Search,
    Edit2,
    Trash2,
    Package,
    X,
    AlertTriangle,
    Loader2
} from 'lucide-react';
import Image from 'next/image';
import {
    getCategories,
    getCategoryColor,
} from '@/services/categoryService';
import { getAllProducts, deleteProduct } from '@/services/inventoryService';
import AddCategoryModal from '../../[storeId]/inventory/components/AddCategoryModal';
import DeleteCategoryModal from '../../[storeId]/inventory/components/DeleteCategoryModal';
import AdminProductModal from './components/AdminProductModal';
import { usePermission, PagePermissions } from '@/contexts/PermissionContext';
import ProductImage from '@/components/ProductImage';
import ProductCategoryCard from '@/components/ProductCategoryCard';

export default function AdminProductsPage() {
    const { hasPermission, loading: permissionLoading } = usePermission();
    const hasEditPermission = hasPermission("edit", PagePermissions.PRODUCTS);
    const hasViewPermission = hasPermission("view", PagePermissions.PRODUCTS);

    const [products, setProducts] = useState<ProductWithInventory[]>([]);
    const [categories, setCategories] = useState<ProductCategory[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [showCategoryModal, setShowCategoryModal] = useState(false);
    const [showDeleteCategoryModal, setShowDeleteCategoryModal] = useState(false);
    const [categoryToDelete, setCategoryToDelete] = useState<ProductCategory | null>(null);
    const [editingProduct, setEditingProduct] = useState<ProductWithInventory | null>(null);
    const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);

    const loadProducts = async () => {
        setLoading(true);
        try {
            const result = await getAllProducts();
            if (result.success) {
                setProducts(result.data || []);
            } else {
                setError(result.error || 'Failed to load products');
            }
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : 'Failed to load products';
            setError(message);
        }
        setLoading(false);
    };

    const loadCategories = async () => {
        try {
            const data = await getCategories();
            setCategories(data);
        } catch (err) {
            console.error('Error loading categories:', err);
        }
    };

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        loadProducts();
        loadCategories();
    }, []);

    if (permissionLoading) return <div className="p-4">Loading permissions...</div>;
    if (!hasViewPermission) {
        return <div className="p-4">You do not have permission to access this page.</div>;
    }

    const handleDelete = async (product: ProductWithInventory) => {
        if (!confirm(`Are you sure you want to delete "${product.name}"? This will remove it from all stores.`)) return;

        try {
            const result = await deleteProduct(product.id);
            if (result.success) {
                loadProducts();
            } else {
                setError(result.error || 'Failed to delete product');
            }
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : 'Failed to delete product';
            setError(message);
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
                    <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Product Catalog</h1>
                    <p className="text-gray-500 text-sm mt-1">Manage the global product database</p>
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

                    {categories.map((category) => {
                        return (
                            <ProductCategoryCard
                                isAdminPage={true}
                                hasEditPermission={hasEditPermission}
                                handleDeleteCategory={handleDeleteCategory}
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

            {/* Search */}
            <div className="flex gap-3 mb-6">
                <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                    <input
                        type="text"
                        placeholder="Search products..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-accent transition-all shadow-sm"
                    />
                </div>
            </div>

            {/* Products List */}
            {loading ? (
                <div className="flex-1 flex items-center justify-center">
                    <div className="flex flex-col items-center gap-3">
                        <Loader2 size={32} className="text-accent animate-spin" />
                        <p className="text-gray-500 font-medium">Loading products...</p>
                    </div>
                </div>
            ) : filteredProducts.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center p-12 bg-white rounded-3xl border border-dashed border-gray-200 text-center">
                    <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                        <Package size={32} className="text-gray-300" />
                    </div>
                    <h3 className="text-lg font-bold text-gray-900 mb-2">No products found</h3>
                    <p className="text-gray-500 max-w-xs mx-auto mb-6">
                        {searchTerm ? 'Try adjusting your search.' : 'Create your first product to get started.'}
                    </p>
                    <button
                        onClick={() => { setEditingProduct(null); setShowModal(true); }}
                        className="text-accent font-semibold hover:underline"
                    >
                        Create Your First Product
                    </button>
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
                                {filteredProducts.map((product) => {
                                    const categoryColor = product.category_id ? getCategoryColor(product.category_id) : '#9CA3AF';

                                    return (
                                        <tr key={product.id} className="hover:bg-gray-50/50 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div
                                                        className="w-12 h-12 rounded-lg relative overflow-hidden flex items-center justify-center shrink-0 border border-gray-100"
                                                        style={{ backgroundColor: `${categoryColor}10` }}
                                                    >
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
                                                <span
                                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-white"
                                                    style={{ backgroundColor: categoryColor }}
                                                >
                                                    {getCategoryName(product.category_id)}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="text-sm text-gray-500 line-clamp-1 max-w-xs">
                                                    {product.description || '—'}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center justify-end gap-2">
                                                    {hasEditPermission && (
                                                        <>
                                                            <button
                                                                onClick={() => handleEdit(product)}
                                                                className="p-2 text-gray-400 hover:text-accent hover:bg-gray-100 rounded-lg transition-colors"
                                                                title="Edit"
                                                            >
                                                                <Edit2 size={16} />
                                                            </button>
                                                            <button
                                                                onClick={() => handleDelete(product)}
                                                                className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                                title="Delete"
                                                            >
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

            {/* Admin Product Modal */}
            {showModal && (
                <AdminProductModal
                    product={editingProduct}
                    categories={categories}
                    onClose={() => setShowModal(false)}
                    onSave={() => { setShowModal(false); loadProducts(); }}
                />
            )}

            {/* Category Modals */}
            <AddCategoryModal
                isOpen={showCategoryModal}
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
        </div>
    );
}
