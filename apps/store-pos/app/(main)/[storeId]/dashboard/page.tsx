'use client';

import { useRouter, useParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import {
    ShoppingBag,
    DollarSign,
    Package,
    MapPin,
    Power,
    ArrowUpRight,
    TrendingUp,
    BarChart3,
    RefreshCw,
    Loader2,
} from 'lucide-react';
import StatCard from './components/StatCard';
import RevenueChart from './components/RevenueChart';
import OrdersByStatus from './components/OrdersByStatus';
import PeakHours from './components/PeakHours';
import RecentOrders from './components/RecentOrders';
import { usePermission, PagePermissions } from '@/contexts/PermissionContext';
import { useMarketAnalysis } from './hooks/useMarketAnalysis';

export default function DashboardPage() {
    const { currentStore, profile } = useAuth();
    const { hasPermission, loading: permissionLoading } = usePermission();
    const { analysis, loading: analysisLoading, refresh } = useMarketAnalysis(currentStore?.id);
    const router = useRouter();
    const { storeId } = useParams();

    const hasEditPermission = hasPermission("edit", PagePermissions.DASHBOARD);
    const hasViewPermission = hasPermission("view", PagePermissions.DASHBOARD);

    if (permissionLoading) return <div className="p-4">Loading permissions...</div>;
    if (!hasEditPermission || !hasViewPermission) {
        return <div className="p-4">You do not have permission to access this page.</div>;
    }

    const getGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return 'Good morning';
        if (hour < 18) return 'Good afternoon';
        return 'Good evening';
    };

    const fmtCurrency = (n: number) => `₱${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const fmtChange = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(1)}%`;

    return (
        <div className="max-w-7xl mx-auto">
            {/* Header Section */}
            <header className="mb-10 flex flex-col md:flex-row md:items-center justify-between gap-4 pos-fade-in-up">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Dashboard</h1>
                    <p className="text-gray-500 mt-2 flex items-center gap-2 text-sm">
                        {getGreeting()}, <span className="font-semibold text-gray-900">{profile?.full_name || 'Partner'}</span>
                        <span className="w-1 h-1 rounded-full bg-gray-300"></span>
                        <span className="text-gray-400">Here&apos;s what&apos;s happening today</span>
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={refresh}
                        disabled={analysisLoading}
                        className="p-2 rounded-lg border border-gray-200 text-gray-500 hover:text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
                        title="Refresh data"
                    >
                        {analysisLoading ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
                    </button>
                    <span className="px-3 py-1 bg-green-50 text-green-700 text-xs font-semibold rounded-full border border-green-100 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                        System Online
                    </span>
                </div>
            </header>

            {/* KPI Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-10 pos-fade-in-up pos-stagger-1">
                <StatCard
                    title="Today's Revenue"
                    value={analysisLoading ? '...' : fmtCurrency(analysis.todayRevenue)}
                    change={analysisLoading ? '...' : `${analysis.todayOrders} orders today`}
                    icon={DollarSign}
                    accentColor="text-green-600"
                    bgColor="bg-green-50"
                    index={0}
                />
                <StatCard
                    title="Weekly Revenue"
                    value={analysisLoading ? '...' : fmtCurrency(analysis.weekRevenue)}
                    change={analysisLoading ? '...' : fmtChange(analysis.revenueChange) + ' vs prev week'}
                    icon={TrendingUp}
                    accentColor="text-blue-600"
                    bgColor="bg-blue-50"
                    index={1}
                />
                <StatCard
                    title="Avg. Order Value"
                    value={analysisLoading ? '...' : fmtCurrency(analysis.avgOrderValue)}
                    change={analysisLoading ? '...' : `${analysis.monthOrders} orders this month`}
                    icon={BarChart3}
                    accentColor="text-amber-600"
                    bgColor="bg-amber-50"
                    index={2}
                />
                <StatCard
                    title="Completion Rate"
                    value={analysisLoading ? '...' : `${analysis.completedRate.toFixed(1)}%`}
                    change={analysisLoading ? '...' : `${analysis.cancelledRate.toFixed(1)}% cancelled`}
                    icon={Package}
                    accentColor="text-purple-600"
                    bgColor="bg-purple-50"
                    index={3}
                />
            </div>

            {/* Market Analysis Section */}
            <div className="mb-6 pos-fade-in-up pos-stagger-2">
                <h2 className="text-xl font-bold text-gray-900 mb-1">Market Analysis</h2>
                <p className="text-sm text-gray-500">Insights derived from your order data</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10 pos-fade-in-up pos-stagger-3">
                {/* Revenue Chart — spans 2 cols */}
                <div className="lg:col-span-2">
                    <RevenueChart data={analysis.dailyRevenue} />
                </div>
                {/* Orders by Status */}
                <OrdersByStatus data={analysis.ordersByStatus} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10 pos-fade-in-up pos-stagger-4">
                {/* Peak Hours */}
                <div className="lg:col-span-2">
                    <PeakHours
                        hourData={analysis.ordersByHour}
                        peakHour={analysis.peakHour}
                        peakDay={analysis.peakDay}
                    />
                </div>
                {/* Recent Orders */}
                <RecentOrders orders={analysis.recentOrders} />
            </div>

            {/* Store Status */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 pos-fade-in-up pos-stagger-5">

                {/* Left Column - Store Status (Takes up 2/3) */}
                <div className="lg:col-span-2 space-y-8">
                    {currentStore ? (
                        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                            <div className="p-6 border-b border-gray-50 flex items-center justify-between">
                                <div>
                                    <h2 className="text-lg font-bold text-gray-900">Store Status</h2>
                                    <p className="text-sm text-gray-500">Real-time overview of your store visibility</p>
                                </div>
                                <div className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-2 ${currentStore.is_open
                                    ? 'bg-green-100 text-green-800'
                                    : 'bg-red-100 text-red-800'
                                    }`}>
                                    <Power size={14} strokeWidth={3} />
                                    {currentStore.is_open ? 'OPEN FOR BUSINESS' : 'CURRENTLY CLOSED'}
                                </div>
                            </div>

                            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-8">
                                <div className="space-y-4">
                                    <div className="flex items-start gap-4">
                                        <div className="w-10 h-10 rounded-lg bg-gray-50 flex items-center justify-center text-gray-400">
                                            <ShoppingBag size={20} />
                                        </div>
                                        <div>
                                            <p className="text-sm font-medium text-gray-500 uppercase tracking-wide">Store Name</p>
                                            <p className="text-base font-bold text-gray-900 mt-1">{currentStore.name}</p>
                                        </div>
                                    </div>

                                    <div className="flex items-start gap-4">
                                        <div className="w-10 h-10 rounded-lg bg-gray-50 flex items-center justify-center text-gray-400">
                                            <MapPin size={20} />
                                        </div>
                                        <div>
                                            <p className="text-sm font-medium text-gray-500 uppercase tracking-wide">Location</p>
                                            <p className="text-base font-bold text-gray-900 mt-1">{currentStore.address}</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="bg-gray-50 rounded-xl p-5 border border-gray-100">
                                    <h3 className="text-sm font-bold text-gray-900 mb-3">Quick Actions</h3>
                                    <div className="space-y-2">
                                        <button
                                            onClick={() => router.push(`/${storeId}/settings`)}
                                            className="w-full py-2.5 px-4 bg-white border border-gray-200 hover:border-gray-300 rounded-lg text-sm font-medium text-gray-700 shadow-sm transition-all text-left flex items-center justify-between group hover:translate-x-0.5 active:scale-[0.98]"
                                        >
                                            Update Opening Hours
                                            <ArrowUpRight size={14} className="text-gray-400 group-hover:text-gray-600 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                                        </button>
                                        <button
                                            onClick={() => router.push(`/${storeId}/settings`)}
                                            className="w-full py-2.5 px-4 bg-white border border-gray-200 hover:border-gray-300 rounded-lg text-sm font-medium text-gray-700 shadow-sm transition-all text-left flex items-center justify-between group hover:translate-x-0.5 active:scale-[0.98]"
                                        >
                                            Edit Store Details
                                            <ArrowUpRight size={14} className="text-gray-400 group-hover:text-gray-600 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center">
                            <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4">
                                <Power size={24} className="text-gray-300" />
                            </div>
                            <h3 className="text-lg font-bold text-gray-900">No Store Selected</h3>
                            <p className="text-gray-500">Please select a store from the sidebar to view details.</p>
                        </div>
                    )}
                </div>

                {/* Right Column - Order Type Breakdown */}
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 h-fit">
                    <h2 className="text-lg font-bold text-gray-900 mb-4">Order Types</h2>
                    <div className="space-y-4">
                        {Object.entries(analysis.ordersByType).length === 0 && (
                            <p className="text-sm text-gray-400 italic text-center py-4">No orders yet</p>
                        )}
                        {Object.entries(analysis.ordersByType).map(([type, count]) => (
                            <div key={type} className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${type === 'POS' ? 'bg-blue-50 text-blue-600' : 'bg-green-50 text-green-600'
                                        }`}>
                                        <ShoppingBag size={14} />
                                    </div>
                                    <span className="text-sm font-medium text-gray-700">{type}</span>
                                </div>
                                <span className="text-sm font-bold text-gray-900">{count}</span>
                            </div>
                        ))}
                    </div>

                    <div className="mt-6 pt-4 border-t border-gray-100">
                        <h3 className="text-sm font-bold text-gray-900 mb-3">Quick Insights</h3>
                        <div className="space-y-2 text-xs text-gray-500">
                            <p>Peak hour: <span className="font-bold text-gray-700">{analysis.peakHour > 12 ? `${analysis.peakHour - 12} PM` : `${analysis.peakHour || 12} AM`}</span></p>
                            <p>Busiest day: <span className="font-bold text-gray-700">{analysis.peakDay}</span></p>
                            <p>This month: <span className="font-bold text-gray-700">{analysis.monthOrders} orders</span></p>
                        </div>
                    </div>
                </div>

            </div>
        </div>
    );
}

