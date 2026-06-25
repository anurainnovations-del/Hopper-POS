'use client';

import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { ChefHat, ClipboardCheck, BarChart3, Beaker } from 'lucide-react';
import RecipesTab from './components/RecipesTab';
import AuditTab from './components/AuditTab';
import ReportsTab from './components/ReportsTab';
import CatalogTab from './components/CatalogTab';

export default function StoreIngredientsPage() {
    const { currentStore } = useAuth();
    const [activeTab, setActiveTab] = useState<'catalog' | 'recipes' | 'audit' | 'reports'>('catalog');

    const storeId = currentStore?.id;

    if (!storeId) return null;

    return (
        <div className="p-6 max-w-7xl mx-auto flex flex-col min-h-0">
            {/* Header & Tabs Navigation */}
            <div className="mb-6 flex-shrink-0">
                <h1 className="text-2xl font-bold text-gray-900 mb-4">Kitchen Management</h1>
                <div className="flex overflow-x-auto bg-gray-100/80 p-1 rounded-2xl w-full md:w-fit custom-scrollbar">
                    <button
                        onClick={() => setActiveTab('catalog')}
                        className={`whitespace-nowrap flex items-center gap-2 px-6 py-2.5 rounded-xl font-semibold text-sm transition-all ${activeTab === 'catalog' ? 'bg-white text-purple-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        <Beaker size={18} /> Ingredient Catalog
                    </button>
                    <button
                        onClick={() => setActiveTab('recipes')}
                        className={`whitespace-nowrap flex items-center gap-2 px-6 py-2.5 rounded-xl font-semibold text-sm transition-all ${activeTab === 'recipes' ? 'bg-white text-amber-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        <ChefHat size={18} /> Recipes & Products
                    </button>
                    <button
                        onClick={() => setActiveTab('audit')}
                        className={`whitespace-nowrap flex items-center gap-2 px-6 py-2.5 rounded-xl font-semibold text-sm transition-all ${activeTab === 'audit' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        <ClipboardCheck size={18} /> Stock Audit
                    </button>
                    <button
                        onClick={() => setActiveTab('reports')}
                        className={`whitespace-nowrap flex items-center gap-2 px-6 py-2.5 rounded-xl font-semibold text-sm transition-all ${activeTab === 'reports' ? 'bg-white text-emerald-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        <BarChart3 size={18} /> Usage Reports
                    </button>
                </div>
            </div>

            {/* Tab content container */}
            <div className="flex-1 overflow-y-auto">
                {activeTab === 'catalog' && <CatalogTab storeId={storeId} />}
                {activeTab === 'recipes' && <RecipesTab storeId={storeId} />}
                {activeTab === 'audit' && <AuditTab storeId={storeId} />}
                {activeTab === 'reports' && <ReportsTab storeId={storeId} />}
            </div>
        </div>
    );
}
