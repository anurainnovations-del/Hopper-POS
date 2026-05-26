'use client';

import { ShoppingBag, Clock, CheckCircle, XCircle } from 'lucide-react';
import type { Order } from '@hopper/types';

interface RecentOrdersProps {
    orders: Order[];
}

const STATUS_ICON: Record<string, { icon: typeof ShoppingBag; color: string }> = {
    PENDING:    { icon: Clock, color: 'text-yellow-500 bg-yellow-50' },
    CONFIRMED:  { icon: ShoppingBag, color: 'text-blue-500 bg-blue-50' },
    PREPARING:  { icon: ShoppingBag, color: 'text-indigo-500 bg-indigo-50' },
    READY:      { icon: CheckCircle, color: 'text-cyan-500 bg-cyan-50' },
    COMPLETED:  { icon: CheckCircle, color: 'text-green-500 bg-green-50' },
    DELIVERED:  { icon: CheckCircle, color: 'text-emerald-500 bg-emerald-50' },
    CANCELLED:  { icon: XCircle, color: 'text-red-500 bg-red-50' },
};

function timeAgo(dateStr: string): string {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
}

export default function RecentOrders({ orders }: RecentOrdersProps) {
    return (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-gray-50">
                <h2 className="text-lg font-bold text-gray-900">Recent Orders</h2>
                <p className="text-sm text-gray-500">Latest activity</p>
            </div>
            <div className="divide-y divide-gray-50">
                {orders.length === 0 && (
                    <div className="p-6 text-center text-sm text-gray-400 italic">No orders yet</div>
                )}
                {orders.map(order => {
                    const si = STATUS_ICON[order.status] ?? STATUS_ICON.PENDING;
                    const Icon = si.icon;
                    return (
                        <div key={order.id} className="flex items-center gap-4 px-6 py-4 hover:bg-gray-50 transition-colors">
                            <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${si.color}`}>
                                <Icon size={16} />
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold text-gray-900 truncate">{order.order_number}</p>
                                <p className="text-xs text-gray-400 mt-0.5">
                                    {order.order_type} &middot; {order.status.replace(/_/g, ' ')}
                                </p>
                            </div>
                            <div className="text-right shrink-0">
                                <p className="text-sm font-bold text-gray-900">₱{order.total_amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                                <p className="text-[10px] text-gray-400 mt-0.5">{timeAgo(order.created_at)}</p>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
