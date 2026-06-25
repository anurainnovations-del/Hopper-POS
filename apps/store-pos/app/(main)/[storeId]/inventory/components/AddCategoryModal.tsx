'use client';

import { useState } from 'react';
import { X, Tag, Loader2 } from 'lucide-react';
import { createCategory } from '@/services/categoryService';
import { handleError } from '@hopper/api';

interface AddCategoryModalProps {
    isOpen: boolean;
    storeId: string;
    onClose: () => void;
    onSuccess: () => void;
}

export default function AddCategoryModal({ isOpen, storeId, onClose, onSuccess }: AddCategoryModalProps) {
    const [name, setName] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim()) return;

        setLoading(true);
        setError(null);

        try {
            await createCategory(name.trim(), storeId);
            setName('');
            onSuccess();
            onClose();
        } catch (err) {
            console.error('Error adding category:', err);
            const apiError = handleError(err);
            setError(apiError.message);
        } finally {
            setLoading(false);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Escape') {
            onClose();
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
                        <div className="w-10 h-10 bg-[var(--accent)]/10 rounded-xl flex items-center justify-center">
                            <Tag size={20} className="text-[var(--accent)]" />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-gray-900">Add Category</h3>
                            <p className="text-xs text-gray-500">Create a new product category</p>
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
                <form onSubmit={handleSubmit} className="p-6">
                    {error && (
                        <div className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">
                            {error}
                        </div>
                    )}

                    <div className="mb-6">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Category Name <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            onKeyDown={handleKeyDown}
                            className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:border-transparent transition-all"
                            placeholder="e.g. Beverages, Main Course, Desserts"
                            autoFocus
                            disabled={loading}
                        />
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={loading}
                            className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-semibold transition-all disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={!name.trim() || loading}
                            className={`flex-1 py-3 rounded-xl font-semibold transition-all flex items-center justify-center gap-2 ${name.trim() && !loading
                                ? 'bg-[var(--accent)] hover:bg-black text-white shadow-lg shadow-[var(--accent)]/20'
                                : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                }`}
                        >
                            {loading ? (
                                <>
                                    <Loader2 size={18} className="animate-spin" />
                                    Adding...
                                </>
                            ) : (
                                'Add Category'
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
