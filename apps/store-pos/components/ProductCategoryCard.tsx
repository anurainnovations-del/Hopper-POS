"use client";

import { ProductCategory } from "@hopper/types";
import { X } from "lucide-react";

export default function ProductCategoryCard({
    isAdminPage,
    hasEditPermission,
    handleDeleteCategory,
    category,
    getProductCountForCategory,
    selectedCategoryId,
    setSelectedCategoryId,
    getCategoryColor,

}: {
    isAdminPage: boolean;
    hasEditPermission: boolean | null;
    handleDeleteCategory: null | ((category: ProductCategory) => void);
    category: ProductCategory;
    getProductCountForCategory: (category: ProductCategory) => number;
    selectedCategoryId: number | null;
    setSelectedCategoryId: (id: number | null) => void;
    getCategoryColor: (id: number) => string;

}) {
    const count = getProductCountForCategory(category);
    const isSelected = selectedCategoryId === category.id;

    return (
        <div
            key={category.id}
            className={`group inline-flex items-center gap-2 px-3 py-2 rounded-lg border transition-all cursor-pointer ${isSelected
                ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                }`}
            onClick={() => setSelectedCategoryId(isSelected ? null : category.id)}
        >
            <div
                className="w-3 h-3 rounded-full flex-shrink-0"
                style={{ backgroundColor: getCategoryColor(category.id) }}
            />
            <span className="text-sm font-medium">{category.name || 'Unnamed'}</span>
            <span className={`text-xs px-1.5 py-0.5 rounded-full ${isSelected ? 'bg-white/20' : 'bg-gray-100'}`}>
                {count}
            </span>
            {isAdminPage && hasEditPermission
                && (
                    <button
                        onClick={(e) => { e.stopPropagation(); handleDeleteCategory?.(category); }}
                        className={`p-0.5 rounded transition-all duration-200 ${isSelected ? 'hover:bg-white/20 text-white/70 hover:text-white' : 'hover:bg-red-50 text-gray-400 hover:text-red-500'
                            }`}
                    >
                        <X size={18} />
                    </button>
                )}
        </div>
    );
}