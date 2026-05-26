import { supabase } from '@/utils/supabase/client';
import { createOrdersAPI } from '@hopper/api';
import type { CreatePosOrderInput, UpdateOrderStatusInput } from '@hopper/types';
import { logAudit } from '@/services/auditService';
import { offlineSyncService } from './offlineSyncService';
import { OrderStatus } from "@hopper/types"
import { AUDIT_ACTIONS, AUDIT_TABLES } from '@/constants/audit';

const ordersApi = createOrdersAPI(supabase);

export async function createPosOrder(input: CreatePosOrderInput) {
    // Intercept checkout if there is zero active internet connection
    if (typeof window !== 'undefined' && !navigator.onLine) {
        offlineSyncService.saveOrder(input);

        // Mock a success response so the POS UI can flush the cart and continue
        return {
            success: true as const,
            data: {
                id: `offline_temp_${Date.now()}`,
                order_number: `OFFV-${Date.now().toString().slice(-4)}`,
                status: OrderStatus.CONFIRMED,
            } as unknown as import('@hopper/types').Order
        };
    }

    const result = await ordersApi.createPosOrder(input);
    if (result.success) {
        logAudit({ action: AUDIT_ACTIONS.CREATE, table_name: AUDIT_TABLES.ORDERS, record_id: result.data.id, store_id: input.store_id, user_id: input.created_by, new_values: { order_type: 'POS', item_count: input.items.length }, description: `POS order ${result.data.order_number} created` });
    }
    return result;
}

export async function getStoreOrders(storeId: string) {
    return ordersApi.getAll({ storeId });
}

export async function getAnalyticsOrders(days: number = 30, storeId?: string) {
    return ordersApi.getAnalyticsOrders({ days, storeId });
}

export async function getOrderById(orderId: string) {
    return ordersApi.getById(orderId);
}

export async function updateOrderStatus(orderId: string, input: UpdateOrderStatusInput, currentUserId?: string) {
    const result = await ordersApi.updateStatus(orderId, input);

    if (result.success) {
        logAudit({
            action: AUDIT_ACTIONS.UPDATE,
            table_name: AUDIT_TABLES.ORDERS,
            record_id: orderId,
            store_id: result.data.store_id,
            user_id: currentUserId,
            new_values: { status: input.status },
            description: `Order ${result.data.order_number} status changed to ${input.status}`,
        });
    }

    return result;
}