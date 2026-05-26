'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { getAnalyticsOrders } from '@/services/orderService';
import { getGlobalLowStock } from '@/services/inventoryService';
import { OrderWithDetails } from '@hopper/types';

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface DailyRevenue {
    date: string; // YYYY-MM-DD
    revenue: number;
    orderCount: number;
    aov: number; // Average order value for the day
}

export interface TopSeller {
    productId: number;
    name: string;
    quantity: number;
    revenue: number;
}

export interface InventoryAlert {
    id: string;
    storeName: string;
    productName: string;
    currentStock: number;
}

export interface CustomerBreakdown {
    walkIn: number;
    firstTimeRegistered: number;
    returningRegistered: number;
}

export interface CategorySales {
    categoryName: string;
    revenue: number;
    itemsSold: number;
}

export interface AdminAnalysis {
    // KPIs
    todayRevenue: number;
    todayOrders: number;
    weekRevenue: number;
    weekOrders: number;
    monthRevenue: number;
    monthOrders: number;
    avgOrderValue: number;

    // Trends
    revenueChange: number;     // % vs previous period
    orderCountChange: number;  // % vs previous period

    // Breakdowns
    dailyRevenue: DailyRevenue[];    // last 30 days
    ordersByStatus: Record<string, number>;
    ordersByType: Record<string, number>;
    ordersByHour: number[];          // 24 slots
    peakHour: number;
    peakDay: string;

    // Recent
    recentOrders: OrderWithDetails[];
    completedRate: number;       // % of orders that completed vs cancelled
    cancelledRate: number;

    // Advanced Admin Analytics
    topSellers: TopSeller[];
    lowStockAlerts: InventoryAlert[];
    customerBreakdown: CustomerBreakdown;
    categorySales: CategorySales[];
}

// ─── Helpers ────────────────────────────────────────────────────────────────────

function startOfDay(d: Date): Date {
    const c = new Date(d);
    c.setHours(0, 0, 0, 0);
    return c;
}

function dayKey(d: Date): string {
    return d.toISOString().slice(0, 10);
}

function dayLabel(d: Date): string {
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

// ─── Hook ───────────────────────────────────────────────────────────────────────

export function useAdminAnalytics({ storeId }: { storeId?: string } = {}) {
    const [orders, setOrders] = useState<OrderWithDetails[]>([]);
    const [lowStockAlerts, setLowStockAlerts] = useState<InventoryAlert[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [ordersRes, stockRes] = await Promise.all([
                getAnalyticsOrders(30, storeId), // Load last 30 days of analytics orders
                getGlobalLowStock(15, storeId) // Anything under 15 units
            ]);

            if (!ordersRes.success) throw new Error(ordersRes.error || 'Failed to load global orders');
            if (!stockRes.success) throw new Error(stockRes.error || 'Failed to load global stock alerts');

            setOrders(ordersRes.data || []);

            const alerts: InventoryAlert[] = (stockRes.data || []).map(item => ({
                id: item.id,
                storeName: item.store?.name || 'Unknown Store',
                productName: item.product?.name || 'Unknown Product',
                currentStock: item.current_stock
            }));
            setLowStockAlerts(alerts);

        } catch (e) {
            setError(e instanceof Error ? e.message : 'Unknown error');
        } finally {
            setLoading(false);
        }
    }, [storeId]);

    useEffect(() => { loadData(); }, [loadData]);

    const analysis: AdminAnalysis = useMemo(() => {
        const now = new Date();
        const todayStart = startOfDay(now);
        const weekStart = new Date(todayStart);
        weekStart.setDate(weekStart.getDate() - 7);
        const prevWeekStart = new Date(weekStart);
        prevWeekStart.setDate(prevWeekStart.getDate() - 7);

        // ── Filter helpers ────────────────────────────────────────────────
        const todayOrders = orders.filter(o => new Date(o.created_at) >= todayStart);
        const weekOrders = orders.filter(o => {
            const d = new Date(o.created_at);
            return d >= weekStart && d <= now;
        });
        const prevWeekOrders = orders.filter(o => {
            const d = new Date(o.created_at);
            return d >= prevWeekStart && d < weekStart;
        });
        const monthOrders = orders; // All loaded orders are within 30 days

        // ── KPIs ──────────────────────────────────────────────────────────
        const todayRevenue = todayOrders.reduce((s, o) => s + (o.total_amount ?? 0), 0);
        const weekRevenue = weekOrders.reduce((s, o) => s + (o.total_amount ?? 0), 0);
        const prevWeekRevenue = prevWeekOrders.reduce((s, o) => s + (o.total_amount ?? 0), 0);
        const monthRevenue = monthOrders.reduce((s, o) => s + (o.total_amount ?? 0), 0);
        const avgOrderValue = monthOrders.length > 0 ? monthRevenue / monthOrders.length : 0;

        const revenueChange = prevWeekRevenue > 0
            ? ((weekRevenue - prevWeekRevenue) / prevWeekRevenue) * 100
            : weekRevenue > 0 ? 100 : 0;
        const orderCountChange = prevWeekOrders.length > 0
            ? ((weekOrders.length - prevWeekOrders.length) / prevWeekOrders.length) * 100
            : weekOrders.length > 0 ? 100 : 0;

        // ── Daily revenue (last 30 days) ───────────────────────────────────
        const dailyRevenue: DailyRevenue[] = [];
        for (let i = 29; i >= 0; i--) {
            const d = new Date(todayStart);
            d.setDate(d.getDate() - i);
            const key = dayKey(d);
            const dayOrders = orders.filter(o => dayKey(new Date(o.created_at)) === key);
            const rev = dayOrders.reduce((s, o) => s + (o.total_amount ?? 0), 0);
            dailyRevenue.push({
                date: dayLabel(d),
                revenue: rev,
                orderCount: dayOrders.length,
                aov: dayOrders.length > 0 ? rev / dayOrders.length : 0
            });
        }

        // ── Breakdowns ────────────────────────────────────────────────────
        const ordersByStatus: Record<string, number> = {};
        const ordersByType: Record<string, number> = {};
        const ordersByHour: number[] = new Array(24).fill(0);

        monthOrders.forEach(o => {
            ordersByStatus[o.status] = (ordersByStatus[o.status] || 0) + 1;
            ordersByType[o.order_type] = (ordersByType[o.order_type] || 0) + 1;
            const h = new Date(o.created_at).getHours();
            ordersByHour[h]++;
        });

        const peakHour = ordersByHour.indexOf(Math.max(...ordersByHour));

        const dayTotals: Record<string, number> = {};
        monthOrders.forEach(o => {
            const wd = new Date(o.created_at).toLocaleDateString('en-US', { weekday: 'long' });
            dayTotals[wd] = (dayTotals[wd] || 0) + 1;
        });
        const peakDay = Object.entries(dayTotals).sort((a, b) => b[1] - a[1])[0]?.[0] || 'N/A';

        const completedCount = monthOrders.filter(o => o.status === 'COMPLETED' || o.status === 'DELIVERED').length;
        const cancelledCount = monthOrders.filter(o => o.status === 'CANCELLED').length;
        const totalFinished = completedCount + cancelledCount;
        const completedRate = totalFinished > 0 ? (completedCount / totalFinished) * 100 : 0;
        const cancelledRate = totalFinished > 0 ? (cancelledCount / totalFinished) * 100 : 0;

        const recentOrders = [...orders]
            .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
            .slice(0, 5);

        // ── Advanced Analytics: Top Sellers ────────────────────────────────
        const productMap: Record<number, TopSeller> = {};
        const categoryMap: Record<string, CategorySales> = {};

        monthOrders.forEach(order => {
            if (order.status === 'CANCELLED' || order.status === 'FAILED') return;

            order.items?.forEach(item => {
                // Top Sellers
                if (!productMap[item.product_id]) {
                    productMap[item.product_id] = {
                        productId: item.product_id,
                        name: item.product?.name || 'Unknown',
                        quantity: 0,
                        revenue: 0
                    };
                }
                productMap[item.product_id].quantity += item.quantity;
                productMap[item.product_id].revenue += item.subtotal;

                // Category Sales
                // @ts-ignore - The API join brings in product.category
                const catName = item.product?.category?.name || 'Uncategorized';
                if (!categoryMap[catName]) {
                    categoryMap[catName] = { categoryName: catName, revenue: 0, itemsSold: 0 };
                }
                categoryMap[catName].revenue += item.subtotal;
                categoryMap[catName].itemsSold += item.quantity;
            });
        });

        const topSellers = Object.values(productMap)
            .sort((a, b) => b.quantity - a.quantity)
            .slice(0, 5);

        const categorySales = Object.values(categoryMap)
            .sort((a, b) => b.revenue - a.revenue);

        // ── Advanced Analytics: Customer Breakdown ─────────────────────────
        let walkIn = 0;
        const customerCounts: Record<string, number> = {};

        monthOrders.forEach(o => {
            if (!o.customer_id) {
                walkIn++;
            } else {
                customerCounts[o.customer_id] = (customerCounts[o.customer_id] || 0) + 1;
            }
        });

        let firstTimeRegistered = 0;
        let returningRegistered = 0;

        Object.values(customerCounts).forEach(orderCount => {
            if (orderCount === 1) {
                firstTimeRegistered += 1; // 1 order from this user
            } else {
                returningRegistered += orderCount; // All of their orders count towards returning
            }
        });

        return {
            todayRevenue,
            todayOrders: todayOrders.length,
            weekRevenue,
            weekOrders: weekOrders.length,
            monthRevenue,
            monthOrders: monthOrders.length,
            avgOrderValue,
            revenueChange, orderCountChange, dailyRevenue, ordersByStatus, ordersByType, ordersByHour, peakHour, peakDay,
            recentOrders, completedRate, cancelledRate,
            topSellers,
            categorySales,
            lowStockAlerts,
            customerBreakdown: {
                walkIn,
                firstTimeRegistered,
                returningRegistered
            }
        };
    }, [orders, lowStockAlerts]);

    return { analysis, loading, error, refresh: loadData };
}
