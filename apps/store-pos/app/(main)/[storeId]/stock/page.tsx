'use client';

import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Package, Beaker, ClipboardCheck, BarChart3 } from 'lucide-react';
import ProductStockTab from './components/ProductStockTab';
import IngredientStockTab from './components/IngredientStockTab';
import AuditTab from './components/AuditTab';
import ReportsTab from './components/ReportsTab';

type Tab = 'product-stock' | 'ingredient-stock' | 'audit' | 'reports';

export default function StockPage() {
    const { currentStore } = useAuth();
    const [activeTab, setActiveTab] = useState<Tab>('product-stock');

    const storeId = currentStore?.id;
    if (!storeId) return null;

    const tabs: { key: Tab; label: string; icon: React.ElementType; activeColor: string }[] = [
        { key: 'product-stock', label: 'Product Stock', icon: Package, activeColor: 'text-accent' },
        { key: 'ingredient-stock', label: 'Ingredients', icon: Beaker, activeColor: 'text-purple-600' },
        { key: 'audit', label: 'Stock Audit', icon: ClipboardCheck, activeColor: 'text-blue-600' },
        { key: 'reports', label: 'Reports', icon: BarChart3, activeColor: 'text-emerald-600' },
    ];

    return (
        <div className="p-6 max-w-7xl mx-auto flex flex-col min-h-0">
            <div className="mb-6 flex-shrink-0">
                <h1 className="text-2xl font-bold text-gray-900 mb-4">Stock</h1>
                <div className="flex overflow-x-auto bg-gray-100/80 p-1 rounded-2xl w-full md:w-fit custom-scrollbar">
                    {tabs.map(({ key, label, icon: Icon, activeColor }) => (
                        <button
                            key={key}
                            onClick={() => setActiveTab(key)}
                            className={`whitespace-nowrap flex items-center gap-2 px-6 py-2.5 rounded-xl font-semibold text-sm transition-all ${activeTab === key ? `bg-white shadow-sm ${activeColor}` : 'text-gray-500 hover:text-gray-700'}`}
                        >
                            <Icon size={18} />
                            {label}
                        </button>
                    ))}
                </div>
            </div>
            <div className="flex-1 overflow-y-auto">
                {activeTab === 'product-stock' && <ProductStockTab storeId={storeId} />}
                {activeTab === 'ingredient-stock' && <IngredientStockTab storeId={storeId} />}
                {activeTab === 'audit' && <AuditTab storeId={storeId} />}
                {activeTab === 'reports' && <ReportsTab storeId={storeId} />}
            </div>
        </div>
    );
}
