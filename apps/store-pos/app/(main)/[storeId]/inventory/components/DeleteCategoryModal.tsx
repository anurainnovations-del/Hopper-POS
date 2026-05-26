'use client';

import { useState } from 'react';
import { X, Trash2, Loader2, AlertTriangle } from 'lucide-react';
import type { ProductCategory } from '@hopper/types';
import { deleteCategory, getCategoryColor } from '@/services/categoryService';
import { handleError } from '@hopper/api';

interface DeleteCategoryModalProps {
    isOpen: boolean;
    category: ProductCategory | null;
    productCount: number;
    onClose: () => void;
    onSuccess: () => void;
}

export default function DeleteCategoryModal({
    isOpen,
    category,
    productCount,
    onClose,
    onSuccess
}: DeleteCategoryModalProps) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    if (!isOpen || !category) return null;

    const canDelete = productCount === 0;
    const categoryColor = getCategoryColor(category.id);

    const handleDelete = async () => {
        if (!canDelete) return;

        setLoading(true);
        setError(null);

        try {
            await deleteCategory(category.id);
            onSuccess();
            onClose();
        } catch (err) {
            const apiError = handleError(err);
            console.error('Error deleting category:', err);
            setError(apiError.message || 'Failed to delete category');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
            onClick={!loading ? onClose : undefined}
        >
            <div
                className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${canDelete ? 'bg-red-100' : 'bg-amber-100'
                            }`}>
                            {canDelete ? (
                                <Trash2 size={20} className="text-red-600" />
                            ) : (
                                <AlertTriangle size={20} className="text-amber-600" />
                            )}
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-gray-900">
                                {canDelete ? 'Delete Category' : 'Cannot Delete'}
                            </h3>
                            <p className="text-xs text-gray-500">
                                {canDelete ? 'This action cannot be undone' : 'Category is in use'}
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        disabled={loading}
                        className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Content */}
                <div className="p-6">
                    {error && (
                        <div className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">
                            {error}
                        </div>
                    )}

                    {/* Category Preview */}
                    <div className="mb-6 p-4 bg-gray-50 rounded-xl">
                        <div className="flex items-center gap-3">
                            <div
                                className="w-4 h-4 rounded-full flex-shrink-0"
                                style={{ backgroundColor: categoryColor }}
                            />
                            <span className="font-semibold text-gray-900">{category.name}</span>
                            <span className="text-xs text-gray-500 bg-gray-200 px-2 py-0.5 rounded-full ml-auto">
                                {productCount} product{productCount !== 1 ? 's' : ''}
                            </span>
                        </div>
                    </div>

                    {canDelete ? (
                        <p className="text-gray-600 text-sm mb-6">
                            Are you sure you want to delete the category
                            <span className="font-semibold">&quot;{category.name}&quot;</span>?
                            This action cannot be undone.
                        </p>
                    ) : (
                        <div className="mb-6">
                            <p className="text-gray-600 text-sm mb-3">
                                This category cannot be deleted because it has{' '}
                                <span className="font-bold text-amber-600">{productCount} product{productCount !== 1 ? 's' : ''}</span>{' '}
                                assigned to it.
                            </p>
                            <p className="text-gray-500 text-xs">
                                To delete this category, first move or delete all products using it.
                            </p>
                        </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={loading}
                            className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-semibold transition-all disabled:opacity-50"
                        >
                            {canDelete ? 'Cancel' : 'Close'}
                        </button>
                        {canDelete && (
                            <button
                                type="button"
                                onClick={handleDelete}
                                disabled={loading}
                                className="flex-1 py-3 rounded-xl font-semibold transition-all flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white shadow-lg shadow-red-600/20 disabled:opacity-70"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 size={18} className="animate-spin" />
                                        Deleting...
                                    </>
                                ) : (
                                    <>
                                        <Trash2 size={18} />
                                        Delete Category
                                    </>
                                )}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
