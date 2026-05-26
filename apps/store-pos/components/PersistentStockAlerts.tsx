'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useNotifications } from '@/contexts/NotificationContext';
import { useAuth } from '@/contexts/AuthContext';
import { AlertCircle, AlertTriangle, X, Package, Beaker } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { playNotificationSound } from '@/utils/notificationSound';

interface StockAlert {
    id: string;
    productName: string;
    type: 'OUT_OF_STOCK' | 'LOW_STOCK';
    alertSource: 'ingredient' | 'product';
    storeId: string;
    currentStock: number;
    reorderPoint: number;
    unit: string;
}

const OUT_OF_STOCK_INTERVAL_MS = 3 * 60 * 1000; // 3 minutes
const LOW_STOCK_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const TOAST_DURATION_MS = 30 * 1000; // 30 seconds

export default function PersistentStockAlerts() {
    const { notifications } = useNotifications();
    const { stores, currentStore } = useAuth();
    const pathname = usePathname();
    const [alerts, setAlerts] = useState<StockAlert[]>([]);

    const outOfStockIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const lowStockIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const notificationsRef = useRef(notifications);
    const hasInitialRun = useRef(false);
    const isAdminRoute = pathname?.startsWith('/admin');
    const isStoreRoute = /^\/[^/]+\//.test(pathname ?? '') && !isAdminRoute;
    const pathSegments = (pathname ?? '').split('/').filter(Boolean);
    const isPopupExcludedRoute = pathSegments[1] === 'store' || pathSegments[1] === 'orders';
    const canShowPopups = isStoreRoute && !isPopupExcludedRoute;

    useEffect(() => {
        notificationsRef.current = notifications;
    }, [notifications]);

    useEffect(() => {
        setAlerts([]);
        hasInitialRun.current = false;
    }, [currentStore?.id]);

    useEffect(() => {
        if (isAdminRoute || !canShowPopups) {
            setAlerts([]);
            hasInitialRun.current = false;
        }
    }, [isAdminRoute, canShowPopups]);

    const removeAlert = useCallback((id: string) => {
        setAlerts(prev => prev.filter(a => a.id !== id));
    }, []);

    const addAlerts = useCallback((newAlerts: StockAlert[]) => {
        if (newAlerts.length === 0 || !canShowPopups) return;

        const hasCritical = newAlerts.some((alert) => alert.type === 'OUT_OF_STOCK');
        playNotificationSound(hasCritical ? 'critical' : 'warning');

        setAlerts(prev => [...prev, ...newAlerts]);

        // Auto-dismiss after duration
        newAlerts.forEach(alert => {
            setTimeout(() => {
                removeAlert(alert.id);
            }, TOAST_DURATION_MS);
        });
    }, [removeAlert, canShowPopups]);

    const checkOutOfStock = useCallback(() => {
        const currentNotifications = notificationsRef.current;
        const toAdd: StockAlert[] = [];

        currentNotifications.forEach(n => {
            if (!currentStore?.id || n.storeId !== currentStore.id) return;

            if (n.currentStock === 0) {
                toAdd.push({
                    id: `oos_${n.alertType}_${n.ingredientId || n.productId}_${Date.now()}`,
                    productName: n.ingredientName,
                    type: 'OUT_OF_STOCK',
                    alertSource: n.alertType,
                    storeId: n.storeId,
                    currentStock: n.currentStock,
                    reorderPoint: n.reorderPoint,
                    unit: n.unit,
                });
            }
        });
        addAlerts(toAdd);
    }, [addAlerts, currentStore?.id]);

    const checkLowStock = useCallback(() => {
        const currentNotifications = notificationsRef.current;
        const toAdd: StockAlert[] = [];

        currentNotifications.forEach(n => {
            if (!currentStore?.id || n.storeId !== currentStore.id) return;

            if (n.currentStock > 0 && n.currentStock <= n.reorderPoint) {
                toAdd.push({
                    id: `low_${n.alertType}_${n.ingredientId || n.productId}_${Date.now()}`,
                    productName: n.ingredientName,
                    type: 'LOW_STOCK',
                    alertSource: n.alertType,
                    storeId: n.storeId,
                    currentStock: n.currentStock,
                    reorderPoint: n.reorderPoint,
                    unit: n.unit,
                });
            }
        });
        addAlerts(toAdd);
    }, [addAlerts, currentStore?.id]);

    useEffect(() => {
        if (!canShowPopups) {
            hasInitialRun.current = false;
            return;
        }

        notificationsRef.current = notifications;
        if (!hasInitialRun.current && notifications.length > 0) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            checkOutOfStock();
            checkLowStock();
            hasInitialRun.current = true;
        }
    }, [notifications, checkOutOfStock, checkLowStock, canShowPopups]);

    useEffect(() => {
        if (!canShowPopups) {
            if (outOfStockIntervalRef.current) clearInterval(outOfStockIntervalRef.current);
            if (lowStockIntervalRef.current) clearInterval(lowStockIntervalRef.current);
            outOfStockIntervalRef.current = null;
            lowStockIntervalRef.current = null;
            return;
        }

        outOfStockIntervalRef.current = setInterval(checkOutOfStock, OUT_OF_STOCK_INTERVAL_MS);
        lowStockIntervalRef.current = setInterval(checkLowStock, LOW_STOCK_INTERVAL_MS);

        return () => {
            if (outOfStockIntervalRef.current) clearInterval(outOfStockIntervalRef.current);
            if (lowStockIntervalRef.current) clearInterval(lowStockIntervalRef.current);
        };
    }, [checkOutOfStock, checkLowStock, canShowPopups]);

    if (!canShowPopups || alerts.length === 0) return null;

    return (
        <div className="fixed top-6 right-6 z-[200] flex flex-col gap-3 pointer-events-none max-h-[90vh] overflow-hidden">
            {alerts.slice(-10).map((alert) => {
                const isCritical = alert.type === 'OUT_OF_STOCK';
                const isProduct = alert.alertSource === 'product';
                const href = isProduct ? `/${alert.storeId}/inventory` : `/${alert.storeId}/ingredients`;

                return (
                    <div
                        key={alert.id}
                        className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border w-80 pos-toast-in bg-white group transition-colors hover:bg-gray-50 cursor-pointer ${
                            isCritical ? 'border-red-200' : 'border-amber-200'
                        }`}
                    >
                        <Link
                            href={href}
                            className="flex items-center gap-3 flex-1 min-w-0"
                            onClick={() => removeAlert(alert.id)}
                        >
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                                isCritical ? 'bg-red-50 text-red-500' : 'bg-amber-50 text-amber-500'
                            }`}>
                                {isCritical ? (
                                    <AlertCircle size={20} className="fill-red-500/20" />
                                ) : (
                                    <AlertTriangle size={20} className="fill-amber-500/20" />
                                )}
                            </div>

                            <div className="flex-1 min-w-0 flex flex-col items-start justify-center">
                                <div className="flex items-center gap-1.5 w-full">
                                    <h4 className="text-base font-medium truncate text-gray-800">
                                        {alert.productName}
                                    </h4>
                                    {isProduct ? (
                                        <Package size={12} className="text-blue-500 flex-shrink-0" />
                                    ) : (
                                        <Beaker size={12} className="text-purple-500 flex-shrink-0" />
                                    )}
                                </div>
                                <p className="text-sm text-gray-500 mt-0.5">
                                    {isCritical ? (
                                        <span className="text-red-600 font-semibold">Out of stock</span>
                                    ) : (
                                        <>Stock: <span className="font-semibold text-amber-600">{alert.currentStock}</span> / {alert.reorderPoint} {alert.unit}</>
                                    )}
                                </p>
                                <p className="text-xs text-gray-400 mt-1 flex items-center gap-1">
                                    <span className="truncate w-full hover:underline decoration-1 underline-offset-2">
                                        {stores.find(s => s.id === alert.storeId)?.name || alert.storeId}
                                    </span>
                                </p>
                            </div>
                        </Link>

                        <button
                            onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                removeAlert(alert.id);
                            }}
                            className={`p-1.5 rounded-lg transition-colors flex-shrink-0 ${
                                isCritical
                                    ? 'text-red-400 hover:text-red-600 hover:bg-red-50'
                                    : 'text-amber-400 hover:text-amber-600 hover:bg-amber-50'
                            }`}
                        >
                            <X size={16} />
                        </button>
                    </div>
                );
            })}
        </div>
    );
}
