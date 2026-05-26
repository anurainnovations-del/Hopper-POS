'use client';

import { useState } from 'react';
import { DollarSign, Package, TrendingUp, BarChart3, RefreshCw, Loader2, Globe, Store as StoreIcon } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useAdminAnalytics } from './hooks/useAdminAnalytics';

import AdminStatCard from './components/AdminStatCard';
import AdminRevenueChart from './components/AdminRevenueChart';
import TopSellers from './components/TopSellers';
import LowStockTracker from './components/LowStockTracker';
import CustomerDemographics from './components/CustomerDemographics';
import CategoryBreakdown from './components/CategoryBreakdown';

export default function AdminAnalyticsPage() {
    const { profile, stores } = useAuth();
    const [selectedStore, setSelectedStore] = useState<string>('all');
    
    // Pass the selected store to the analytics hook
    const { analysis, loading: analysisLoading, refresh } = useAdminAnalytics({
        storeId: selectedStore === 'all' ? undefined : selectedStore
    });

    const fmtCurrency = (n: number) => `₱${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const fmtChange = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(1)}%`;

    return (
        <div className="max-w-7xl mx-auto space-y-10 pb-10">
            {/* Header Section */}
            <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 pos-fade-in-up">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 tracking-tight flex items-center gap-3">
                        Platform Analytics
                        <span className="px-2.5 py-1 bg-[var(--accent)]/10 text-[var(--accent)] text-[10px] font-bold uppercase tracking-widest rounded flex items-center gap-1.5 border border-[var(--accent)]/20 shadow-sm">
                            {selectedStore === 'all' ? (
                                <><Globe size={12} strokeWidth={2.5} /> Global</>
                            ) : (
                                <><StoreIcon size={12} strokeWidth={2.5} /> {stores.find(s => s.id === selectedStore)?.name || 'Store'}</>
                            )}
                        </span>
                    </h1>
                    <p className="text-gray-500 mt-2 flex items-center gap-2 text-sm">
                        Welcome back, <span className="font-semibold text-gray-900">{profile?.full_name || 'Admin'}</span>
                        <span className="w-1 h-1 rounded-full bg-gray-300"></span>
                        <span className="text-gray-400">
                            {selectedStore === 'all' ? "Here's the operational overview across all stores" : "Here's the operational overview for the selected store"}
                        </span>
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    
                    {/* Store Filter Dropdown */}
                    <div className="relative flex items-center">
                        <div className="absolute left-3 text-gray-400 pointer-events-none">
                            <StoreIcon size={16} />
                        </div>
                        <select
                            value={selectedStore}
                            onChange={(e) => setSelectedStore(e.target.value)}
                            className="appearance-none bg-white border border-gray-200 text-gray-700 text-sm font-medium rounded-xl pl-9 pr-10 py-2.5 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30 focus:border-[var(--accent)] transition-all shadow-sm cursor-pointer"
                        >
                            <option value="all">All Stores (Global)</option>
                            {stores.map(store => (
                                <option key={store.id} value={store.id}>
                                    {store.name}
                                </option>
                            ))}
                        </select>
                        <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                            <span className="text-gray-400 text-xs">▼</span>
                        </div>
                    </div>

                    <button
                        onClick={refresh}
                        disabled={analysisLoading}
                        className="p-2.5 rounded-xl border border-gray-200 text-gray-500 hover:text-gray-700 hover:bg-gray-50 transition-colors shadow-sm disabled:opacity-50"
                        title="Refresh data"
                    >
                        {analysisLoading ? <Loader2 size={18} className="animate-spin" /> : <RefreshCw size={18} />}
                    </button>
                </div>
            </header>

            {/* Core KPI Summary */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 pos-fade-in-up pos-stagger-1">
                <AdminStatCard
                    title="Platform Revenue (Today)"
                    value={analysisLoading ? '...' : fmtCurrency(analysis.todayRevenue)}
                    change={analysisLoading ? '...' : `${analysis.todayOrders} total orders`}
                    icon={DollarSign}
                    accentColor="text-green-600"
                    bgColor="bg-green-50"
                    index={0}
                />
                <AdminStatCard
                    title="Weekly Aggregate"
                    value={analysisLoading ? '...' : fmtCurrency(analysis.weekRevenue)}
                    change={analysisLoading ? '...' : fmtChange(analysis.revenueChange) + ' vs prev week'}
                    icon={TrendingUp}
                    accentColor="text-blue-600"
                    bgColor="bg-blue-50"
                    index={1}
                />
                <AdminStatCard
                    title="Avg. Order Value (Month)"
                    value={analysisLoading ? '...' : fmtCurrency(analysis.avgOrderValue)}
                    change={analysisLoading ? '...' : `${analysis.monthOrders} orders total`}
                    icon={BarChart3}
                    accentColor="text-amber-600"
                    bgColor="bg-amber-50"
                    index={2}
                />
                <AdminStatCard
                    title="Completion Rate"
                    value={analysisLoading ? '...' : `${analysis.completedRate.toFixed(1)}%`}
                    change={analysisLoading ? '...' : `${analysis.cancelledRate.toFixed(1)}% friction`}
                    icon={Package}
                    accentColor="text-purple-600"
                    bgColor="bg-purple-50"
                    index={3}
                />
            </div>

            {/* Financials & Demographics */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pos-fade-in-up pos-stagger-2">
                <div className="lg:col-span-2 relative min-h-[350px]">
                    {analysisLoading ? (
                        <div className="absolute inset-0 bg-white rounded-2xl border border-gray-100 shadow-sm flex items-center justify-center">
                            <Loader2 className="animate-spin text-gray-300" size={32} />
                        </div>
                    ) : (
                        <AdminRevenueChart data={analysis.dailyRevenue} />
                    )}
                </div>
                <div className="lg:col-span-1 relative min-h-[350px]">
                    {analysisLoading ? null : <CustomerDemographics data={analysis.customerBreakdown} />}
                </div>
            </div>

            {/* Operations & Products */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pos-fade-in-up pos-stagger-3">
                <div className="lg:col-span-1 relative min-h-[350px]">
                    {analysisLoading ? null : <LowStockTracker alerts={analysis.lowStockAlerts} />}
                </div>
                <div className="lg:col-span-1 relative min-h-[350px]">
                    {analysisLoading ? null : <TopSellers data={analysis.topSellers} />}
                </div>
                <div className="lg:col-span-1 relative min-h-[350px]">
                    {analysisLoading ? null : <CategoryBreakdown data={analysis.categorySales} />}
                </div>
            </div>

        </div>
    );
}
