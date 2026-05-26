'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { getStoreOrders } from '@/services/orderService';
import type { Order } from '@hopper/types';

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface DailyRevenue {
    date: string; // YYYY-MM-DD
    revenue: number;
    orderCount: number;
}

export interface MarketAnalysis {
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
    dailyRevenue: DailyRevenue[];    // last 7 days
    ordersByStatus: Record<string, number>;
    ordersByType: Record<string, number>;
    ordersByHour: number[];          // 24 slots
    peakHour: number;
    peakDay: string;

    // Recent
    recentOrders: Order[];
    completedRate: number;       // % of orders that completed vs cancelled
    cancelledRate: number;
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

export function useMarketAnalysis(storeId: string | undefined) {
    const [orders, setOrders] = useState<Order[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const loadOrders = useCallback(async () => {
        if (!storeId) return;
        setLoading(true);
        setError(null);
        try {
            const res = await getStoreOrders(storeId);
            if (res.success) {
                setOrders(res.data);
            } else {
                setError(res.error || 'Failed to load orders');
            }
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Unknown error');
        } finally {
            setLoading(false);
        }
    }, [storeId]);

    useEffect(() => { loadOrders(); }, [loadOrders]);

    const analysis: MarketAnalysis = useMemo(() => {
        const now = new Date();
        const todayStart = startOfDay(now);
        const weekStart = new Date(todayStart);
        weekStart.setDate(weekStart.getDate() - 7);
        const prevWeekStart = new Date(weekStart);
        prevWeekStart.setDate(prevWeekStart.getDate() - 7);
        const monthStart = new Date(todayStart);
        monthStart.setDate(monthStart.getDate() - 30);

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
        const monthOrders = orders.filter(o => new Date(o.created_at) >= monthStart);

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
            dailyRevenue.push({
                date: dayLabel(d),
                revenue: dayOrders.reduce((s, o) => s + (o.total_amount ?? 0), 0),
                orderCount: dayOrders.length,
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

        // Peak day of week
        const dayTotals: Record<string, number> = {};
        monthOrders.forEach(o => {
            const wd = new Date(o.created_at).toLocaleDateString('en-US', { weekday: 'long' });
            dayTotals[wd] = (dayTotals[wd] || 0) + 1;
        });
        const peakDay = Object.entries(dayTotals).sort((a, b) => b[1] - a[1])[0]?.[0] || 'N/A';

        // Completed vs cancelled rates
        const completedCount = monthOrders.filter(o => o.status === 'COMPLETED' || o.status === 'DELIVERED').length;
        const cancelledCount = monthOrders.filter(o => o.status === 'CANCELLED').length;
        const totalFinished = completedCount + cancelledCount;
        const completedRate = totalFinished > 0 ? (completedCount / totalFinished) * 100 : 0;
        const cancelledRate = totalFinished > 0 ? (cancelledCount / totalFinished) * 100 : 0;

        // Recent 5
        const recentOrders = [...orders]
            .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
            .slice(0, 5);

        return {
            todayRevenue,
            todayOrders: todayOrders.length,
            weekRevenue,
            weekOrders: weekOrders.length,
            monthRevenue,
            monthOrders: monthOrders.length,
            avgOrderValue,
            revenueChange,
            orderCountChange,
            dailyRevenue,
            ordersByStatus,
            ordersByType,
            ordersByHour,
            peakHour,
            peakDay,
            recentOrders,
            completedRate,
            cancelledRate,
        };
    }, [orders]);

    return { analysis, loading, error, refresh: loadOrders };
}
