'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/utils/supabase/client';
import { ShoppingBag, X } from 'lucide-react';

interface OrderToastData {
    id: string;
    orderNumber: string;
    timestamp: number;
}

const TOAST_DURATION_MS = 120000; // 2 minutes

export default function NewOrderToast() {
    const { currentStore } = useAuth();
    const router = useRouter();
    const [toasts, setToasts] = useState<OrderToastData[]>([]);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    const dismissToast = useCallback((id: string) => {
        setToasts(prev => prev.filter(t => t.id !== id));
    }, []);

    // Auto-dismiss toasts
    useEffect(() => {
        if (toasts.length === 0) return;

        const timers = toasts.map(toast => {
            const elapsed = Date.now() - toast.timestamp;
            const remaining = Math.max(TOAST_DURATION_MS - elapsed, 0);
            return setTimeout(() => dismissToast(toast.id), remaining);
        });

        return () => timers.forEach(clearTimeout);
    }, [toasts, dismissToast]);

    // Subscribe to new orders via Supabase Realtime
    useEffect(() => {
        if (!currentStore?.id) return;

        const channel = supabase
            .channel(`new-orders-${currentStore.id}`)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'orders',
                    filter: `store_id=eq.${currentStore.id}`,
                },
                (payload) => {
                    const newOrder = payload.new as { id: string; order_number?: string; order_type?: string; status?: string };

                    // Only show toast for new delivery orders with pending status
                    if (newOrder.order_type !== 'DELIVERY' || newOrder.status !== 'PENDING') return;

                    // Play notification sound
                    try {
                        if (!audioRef.current) {
                            audioRef.current = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVoGAACAgICAgICAgICAgICAgICAgICAgICAgICAf3hxam1yeH+GjsDAubiuopulr7rCx8jBuLCppaautLq/wL23sa2rq6yusbi+w8TAvbiyr7C0uL/ExsXAvbq5ur3AwsPCvru5uLi5ury+wcPDwb67ubi4ubu/wcTFxMC9ubW1tri7v8LFxsXBvbm2tba3ur7BxcbFwr64s7Kztri8wMTFxcO/u7e0tLW3u7/DxsXEv7u3tLS1uLu/wcTFw8G9ure1tba5vL/CxMPCv7u4tre4ur3AwcTDwr+8uLa2t7m7vsHDw8PAvby5t7e4ury+wcPDw8G/vLm3t7i6vL7Bw8PDwb+8ube3uLq8v8HDw8PBv7y5t7e4ury/wcPDwsG/vLm3t7i6vL/Bw8PCwb+8ubi4ubi7vsHDw8PBv7y6uLi4ubq7v8HDw8LBv724t7e4ubu+wcPDw8G/vLm4uLi5u77Bw8PDwb+8ubi3uLm7vsDCw8PBwL28ube3uLq8v8HDw8LBv7y5t7e3ubi7vsHDw8LBv7y5t7e3ubq9wMPEw8K/vLm3t7e4ury/wsPDwsG/vbq4t7e4ury/wcPDwsG/vbm3t7i5u73AwsPCwcC9uri3t7i6vL/Cw8PCwL68ubi3uLm7vsHDw8LBv7y5uLe4ubq9wMLDwsHAvry5t7e4ubu+wcPDwsHAvrq4t7e4ubu+wcPEw8G/vbq4t7e4ury/wsLCwcC+u7m3t7e4ury/wsLCwcC+u7m3t7e4ury/wsPDwsC+vLm3t7i5u77Bw8PDwb+8ubW1tri7vsHDxcTCv7u3tLS1uLu/wsXFxMG+u7e0tLa4u7/CxcXEwb67t7W1tre7v8LFxcTBvru3tLW2uLu/w8bGxMG9urd=');
                        }
                        audioRef.current.currentTime = 0;
                        audioRef.current.play().catch(() => { /* ignore autoplay restrictions */ });
                    } catch {
                        /* ignore audio errors */
                    }

                    const toastItem: OrderToastData = {
                        id: newOrder.id || `order-${Date.now()}`,
                        orderNumber: newOrder.order_number || 'New',
                        timestamp: Date.now(),
                    };

                    setToasts(prev => [toastItem, ...prev].slice(0, 5)); // max 5 toasts
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [currentStore?.id]);

    if (toasts.length === 0) return null;

    return (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[300] flex flex-col gap-3 items-center pointer-events-none">
            {toasts.map((toast) => (
                <div
                    key={toast.id}
                    onClick={() => {
                        router.push(`/${currentStore?.id}/orders/${toast.id}`);
                        dismissToast(toast.id);
                    }}
                    className="pointer-events-auto flex items-center gap-4 px-7 py-5 rounded-2xl shadow-2xl border-2 border-green-200 bg-white pos-toast-in min-w-[340px] cursor-pointer hover:bg-green-50 transition-colors"
                >
                    <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                        <ShoppingBag size={28} className="text-green-600" />
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="text-lg font-bold text-green-800">New Order Received!</p>
                        <p className="text-sm text-green-600 mt-0.5">Order #{toast.orderNumber}</p>
                    </div>
                    <button
                        onClick={(e) => { e.stopPropagation(); dismissToast(toast.id); }}
                        className="ml-2 text-gray-400 hover:text-gray-600 transition-colors flex-shrink-0"
                    >
                        <X size={20} />
                    </button>
                </div>
            ))}
        </div>
    );
}
