import type { CreatePosOrderInput } from '@hopper/types';

const OFFLINE_ORDERS_KEY = 'PEDRO_OFFLINE_ORDERS';

export interface OfflineOrder {
    id: string; // Unique local identifier
    timestamp: number;
    payload: CreatePosOrderInput;
}

export const offlineSyncService = {
    saveOrder(payload: CreatePosOrderInput): OfflineOrder {
        const currentOrders = this.getOrders();

        const newOrder: OfflineOrder = {
            id: `offline_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
            timestamp: Date.now(),
            payload
        };

        const updatedOrders = [...currentOrders, newOrder];
        localStorage.setItem(OFFLINE_ORDERS_KEY, JSON.stringify(updatedOrders));

        // Dispatch custom event to notify manager in case it wants to react explicitly
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new Event('offline-order-added'));
        }

        return newOrder;
    },

    getOrders(): OfflineOrder[] {
        if (typeof window === 'undefined') return [];
        try {
            const data = localStorage.getItem(OFFLINE_ORDERS_KEY);
            return data ? JSON.parse(data) : [];
        } catch (e) {
            console.error('Failed to parse offline orders', e);
            return [];
        }
    },

    removeOrder(id: string): void {
        const currentOrders = this.getOrders();
        const updatedOrders = currentOrders.filter(order => order.id !== id);
        localStorage.setItem(OFFLINE_ORDERS_KEY, JSON.stringify(updatedOrders));
    },

    clearOrders(): void {
        localStorage.removeItem(OFFLINE_ORDERS_KEY);
    }
};
