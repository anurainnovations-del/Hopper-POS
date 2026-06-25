'use client';

import { useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { ShoppingBag, ChefHat, Beaker, SlidersHorizontal } from 'lucide-react';
import ProductsTab from './components/ProductsTab';
import RecipesTab from './components/RecipesTab';
import IngredientsTab from './components/IngredientsTab';
import ModifiersTab from './components/ModifiersTab';

type Tab = 'products' | 'recipes' | 'ingredients' | 'modifiers';

function MenuPageInner() {
    const { currentStore } = useAuth();
    const searchParams = useSearchParams();
    const initialTab = (searchParams.get('tab') as Tab) ?? 'products';
    const [activeTab, setActiveTab] = useState<Tab>(initialTab);

    const storeId = currentStore?.id;
    if (!storeId) return null;

    const tabs: { key: Tab; label: string; icon: React.ElementType; color: string; activeColor: string }[] = [
        { key: 'products', label: 'Products', icon: ShoppingBag, color: 'text-gray-500', activeColor: 'text-accent' },
        { key: 'recipes', label: 'Recipes', icon: ChefHat, color: 'text-gray-500', activeColor: 'text-amber-600' },
        { key: 'ingredients', label: 'Ingredients', icon: Beaker, color: 'text-gray-500', activeColor: 'text-purple-600' },
        { key: 'modifiers', label: 'Modifiers', icon: SlidersHorizontal, color: 'text-gray-500', activeColor: 'text-blue-600' },
    ];

    return (
        <div className="p-6 max-w-7xl mx-auto flex flex-col min-h-0">
            <div className="mb-6 flex-shrink-0">
                <h1 className="text-2xl font-bold text-gray-900 mb-4">Menu</h1>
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
                {activeTab === 'products' && <ProductsTab storeId={storeId} />}
                {activeTab === 'recipes' && <RecipesTab storeId={storeId} />}
                {activeTab === 'ingredients' && <IngredientsTab storeId={storeId} />}
                {activeTab === 'modifiers' && <ModifiersTab storeId={storeId} />}
            </div>
        </div>
    );
}

export default function MenuPage() {
    return (
        <Suspense fallback={null}>
            <MenuPageInner />
        </Suspense>
    );
}
