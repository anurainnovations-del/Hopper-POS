'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { supabase } from '@/utils/supabase/client';
import { useAuth } from './AuthContext';
import { usePathname } from 'next/navigation';
import { isAdminRole } from '@hopper/types';

export interface StockNotification {
    id: string;
    ingredientId?: string;
    productId?: number;
    ingredientName: string;
    unit: string;
    currentStock: number;
    reorderPoint: number;
    storeId: string;
    timestamp: Date;
    alertType: 'ingredient' | 'product';
    severity: 'low' | 'critical'; // low = below reorder, critical = 0 stock
}

interface NotificationContextType {
    notifications: StockNotification[];
    unreadCount: number;
    markAllRead: () => void;
    dismiss: (id: string) => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function useNotifications() {
    const context = useContext(NotificationContext);
    if (context === undefined) {
        throw new Error('useNotifications must be used within a NotificationProvider');
    }
    return context;
}

const LOW_STOCK_THRESHOLD = 10; // Products with stock <= this count as low
const PRODUCT_REORDER_POINT = 10; // Default reorder point for products

export function NotificationProvider({ children }: { children: React.ReactNode }) {
    const { currentStore, stores, profile } = useAuth();
    const pathname = usePathname();
    const [notifications, setNotifications] = useState<StockNotification[]>([]);
    const [readIds, setReadIds] = useState<Set<string>>(new Set());
    const ingredientChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
    const productChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

    const scopedStoreIds = useMemo(() => {
        const isAdminPath = pathname?.startsWith('/admin');
        const isAdmin = profile ? isAdminRole(profile.role) : false;

        if (isAdminPath && isAdmin) {
            return Array.from(new Set(stores.map((store) => store.id).filter(Boolean)));
        }

        return currentStore?.id ? [currentStore.id] : [];
    }, [pathname, profile, stores, currentStore?.id]);

    // ── Fetch ingredient low-stock items ────────────────────────────────────
    const fetchIngredientLowStock = useCallback(async (storeId: string): Promise<StockNotification[]> => {
        const { data, error } = await supabase
            .from('ingredient_inventory')
            .select('id, ingredient_id, current_stock, reorder_point, store_id, raw_ingredients(name, unit)')
            .eq('store_id', storeId);

        if (error || !data) {
            console.warn('[NotificationContext] Failed to fetch ingredient low stock:', error);
            return [];
        }

        return data
            .filter((row) => {
                const stock = row.current_stock ?? 0;
                return stock <= row.reorder_point;
            })
            .map((row) => {
                const ing = Array.isArray(row.raw_ingredients)
                    ? row.raw_ingredients[0]
                    : row.raw_ingredients;
                const stock = row.current_stock ?? 0;
                return {
                    id: `ing_${row.id}`,
                    ingredientId: row.ingredient_id,
                    ingredientName: (ing as { name: string; unit: string })?.name ?? 'Unknown',
                    unit: (ing as { name: string; unit: string })?.unit ?? '',
                    currentStock: stock,
                    reorderPoint: row.reorder_point,
                    storeId: row.store_id,
                    timestamp: new Date(),
                    alertType: 'ingredient' as const,
                    severity: stock <= 0 ? 'critical' as const : 'low' as const,
                };
            });
    }, []);

    // ── Fetch product low-stock items ───────────────────────────────────────
    const fetchProductLowStock = useCallback(async (storeId: string): Promise<StockNotification[]> => {
        const { data, error } = await supabase
            .from('inventory_items')
            .select('id, product_id, current_stock, store_id, products(name)')
            .eq('store_id', storeId)
            .or(`current_stock.lte.${LOW_STOCK_THRESHOLD},current_stock.is.null`);

        if (error || !data) {
            console.warn('[NotificationContext] Failed to fetch product low stock:', error);
            return [];
        }

        return data.map((row) => {
            const product = Array.isArray(row.products) ? row.products[0] : row.products;
            const stock = row.current_stock ?? 0;
            return {
                id: `prod_${row.id}`,
                productId: row.product_id,
                ingredientName: (product as { name: string })?.name ?? 'Unknown Product',
                unit: 'units',
                currentStock: stock,
                reorderPoint: PRODUCT_REORDER_POINT,
                storeId: row.store_id,
                timestamp: new Date(),
                alertType: 'product' as const,
                severity: stock <= 0 ? 'critical' as const : 'low' as const,
            };
        });
    }, []);

    // ── Combined fetch ──────────────────────────────────────────────────────
    const fetchAll = useCallback(async (storeIds: string[]) => {
        if (storeIds.length === 0) {
            setNotifications([]);
            return;
        }

        const [ingredientAlertsByStore, productAlertsByStore] = await Promise.all([
            Promise.all(storeIds.map((storeId) => fetchIngredientLowStock(storeId))),
            Promise.all(storeIds.map((storeId) => fetchProductLowStock(storeId))),
        ]);

        const combined = [...ingredientAlertsByStore.flat(), ...productAlertsByStore.flat()]
            .sort((a, b) => {
                // Critical (out of stock) first, then low stock
                if (a.severity !== b.severity) return a.severity === 'critical' ? -1 : 1;
                return a.currentStock - b.currentStock;
            });

        setNotifications(combined);
    }, [fetchIngredientLowStock, fetchProductLowStock]);

    // ── Realtime subscriptions ──────────────────────────────────────────────
    useEffect(() => {
        if (scopedStoreIds.length === 0) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setNotifications([]);
            return;
        }

        const storeIdSet = new Set(scopedStoreIds);
        const storeFilter = scopedStoreIds.length === 1
            ? `store_id=eq.${scopedStoreIds[0]}`
            : undefined;

        setNotifications([]);

        // Initial fetch
        fetchAll(scopedStoreIds);

        // ── Subscribe to ingredient_inventory changes ───────────────────────
        const ingredientChannel = supabase
            .channel(`stock-ingredients-${scopedStoreIds.join('_')}`)
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'ingredient_inventory',
                    ...(storeFilter ? { filter: storeFilter } : {}),
                },
                async (payload) => {
                    if (payload.eventType === 'DELETE') {
                        const oldRow = payload.old as { id: string; store_id?: string };
                        if (oldRow.store_id && !storeIdSet.has(oldRow.store_id)) {
                            return;
                        }
                        setNotifications(prev => prev.filter(n => n.id !== `ing_${oldRow.id}`));
                        return;
                    }

                    const row = payload.new as {
                        id: string;
                        ingredient_id: string;
                        current_stock: number;
                        reorder_point: number;
                        store_id: string;
                    };

                    if (!storeIdSet.has(row.store_id)) {
                        setNotifications(prev => prev.filter(n => n.id !== `ing_${row.id}`));
                        return;
                    }

                    if (row.current_stock <= row.reorder_point) {
                        const { data: ing } = await supabase
                            .from('raw_ingredients')
                            .select('name, unit')
                            .eq('id', row.ingredient_id)
                            .single();

                        const notification: StockNotification = {
                            id: `ing_${row.id}`,
                            ingredientId: row.ingredient_id,
                            ingredientName: ing?.name ?? 'Unknown',
                            unit: ing?.unit ?? '',
                            currentStock: row.current_stock,
                            reorderPoint: row.reorder_point,
                            storeId: row.store_id,
                            timestamp: new Date(),
                            alertType: 'ingredient',
                            severity: row.current_stock <= 0 ? 'critical' : 'low',
                        };

                        setNotifications(prev => {
                            const filtered = prev.filter(n => n.id !== `ing_${row.id}`);
                            return [notification, ...filtered];
                        });
                    } else {
                        setNotifications(prev => prev.filter(n => n.id !== `ing_${row.id}`));
                    }
                }
            )
            .subscribe();

        ingredientChannelRef.current = ingredientChannel;

        // ── Subscribe to inventory_items (product inventory) changes ────────
        const productChannel = supabase
            .channel(`stock-products-${scopedStoreIds.join('_')}`)
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'inventory_items',
                    ...(storeFilter ? { filter: storeFilter } : {}),
                },
                async (payload) => {
                    if (payload.eventType === 'DELETE') {
                        const oldRow = payload.old as { id: string; store_id?: string };
                        if (oldRow.store_id && !storeIdSet.has(oldRow.store_id)) {
                            return;
                        }
                        setNotifications(prev => prev.filter(n => n.id !== `prod_${oldRow.id}`));
                        return;
                    }

                    const row = payload.new as {
                        id: string;
                        product_id: number;
                        current_stock: number;
                        store_id: string;
                    };

                    if (!storeIdSet.has(row.store_id)) {
                        setNotifications(prev => prev.filter(n => n.id !== `prod_${row.id}`));
                        return;
                    }

                    const stock = row.current_stock ?? 0;

                    if (stock <= LOW_STOCK_THRESHOLD) {
                        const { data: product } = await supabase
                            .from('products')
                            .select('name')
                            .eq('id', row.product_id)
                            .single();

                        const notification: StockNotification = {
                            id: `prod_${row.id}`,
                            productId: row.product_id,
                            ingredientName: product?.name ?? 'Unknown Product',
                            unit: 'units',
                            currentStock: stock,
                            reorderPoint: PRODUCT_REORDER_POINT,
                            storeId: row.store_id,
                            timestamp: new Date(),
                            alertType: 'product',
                            severity: stock <= 0 ? 'critical' : 'low',
                        };

                        setNotifications(prev => {
                            const filtered = prev.filter(n => n.id !== `prod_${row.id}`);
                            return [notification, ...filtered];
                        });
                    } else {
                        setNotifications(prev => prev.filter(n => n.id !== `prod_${row.id}`));
                    }
                }
            )
            .subscribe();

        productChannelRef.current = productChannel;

        return () => {
            ingredientChannel.unsubscribe();
            productChannel.unsubscribe();
            ingredientChannelRef.current = null;
            productChannelRef.current = null;
        };
    }, [scopedStoreIds, fetchAll]);

    const unreadCount = notifications.filter((n) => !readIds.has(n.id)).length;

    const markAllRead = useCallback(() => {
        setReadIds(new Set(notifications.map((n) => n.id)));
    }, [notifications]);

    const dismiss = useCallback((id: string) => {
        setNotifications((prev) => prev.filter((n) => n.id !== id));
        setReadIds((prev) => {
            const next = new Set(prev);
            next.delete(id);
            return next;
        });
    }, []);

    return (
        <NotificationContext.Provider value={{ notifications, unreadCount, markAllRead, dismiss }}>
            {children}
        </NotificationContext.Provider>
    );
}
