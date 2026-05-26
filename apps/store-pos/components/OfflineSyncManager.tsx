'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { offlineSyncService } from '@/services/offlineSyncService';
import { createPosOrder } from '@/services/orderService';
import { WifiOff, CloudUpload, CheckCircle2 } from 'lucide-react';

export default function OfflineSyncManager() {
    const [offlineCount, setOfflineCount] = useState(0);
    const [isOnline, setIsOnline] = useState(true);
    const [isSyncing, setIsSyncing] = useState(false);
    const [syncedBatch, setSyncedBatch] = useState(0);
    const [showSuccess, setShowSuccess] = useState(false);

    // Prevent overlapping sync loops
    const syncLock = useRef(false);

    const checkQueue = useCallback(() => {
        const orders = offlineSyncService.getOrders();
        setOfflineCount(orders.length);
    }, []);

    const flushQueue = useCallback(async () => {
        if (!navigator.onLine || syncLock.current) return;

        const orders = offlineSyncService.getOrders();
        if (orders.length === 0) return;

        syncLock.current = true;
        setIsSyncing(true);
        let successCount = 0;

        for (const order of orders) {
            try {
                // If we are online, this naturally hits Supabase now without being intercepted
                const result = await createPosOrder(order.payload);
                if (result.success) {
                    offlineSyncService.removeOrder(order.id);
                    successCount++;
                }
            } catch (error) {
                console.error(`OfflineSync: Failed to upload order ${order.id}`, error);
                // We keep it in the queue for the next loop
            }
        }

        setIsSyncing(false);
        syncLock.current = false;
        checkQueue();

        if (successCount > 0) {
            setSyncedBatch(successCount);
            setShowSuccess(true);
            setTimeout(() => setShowSuccess(false), 6000);
        }
    }, [checkQueue]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setIsOnline(navigator.onLine);
        checkQueue();

        const handleOnline = () => {
            setIsOnline(true);
            flushQueue();
        };

        const handleOffline = () => {
            setIsOnline(false);
        };

        const handleOrderAdded = () => {
            checkQueue();
        };

        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        window.addEventListener('offline-order-added', handleOrderAdded);

        // Universal 30s fallback loop to ensure stragglers are caught
        const interval = setInterval(() => {
            if (navigator.onLine) {
                flushQueue();
            } else {
                checkQueue();
            }
        }, 30000);

        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
            window.removeEventListener('offline-order-added', handleOrderAdded);
            clearInterval(interval);
        };
    }, [checkQueue, flushQueue]);

    // Don't render anything if there's no offline state and no success messages to show
    if (offlineCount === 0 && !showSuccess && isOnline) return null;

    return (
        <div className="fixed bottom-6 right-6 z-[200] flex flex-col gap-3 pointer-events-none">
            {/* Active Offline Warning / Syncing Indicator */}
            {(!isOnline || offlineCount > 0) && !showSuccess && (
                <div className="pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border border-amber-200 bg-white pos-toast-in">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${isSyncing ? 'bg-blue-50 text-blue-500' : 'bg-amber-50 text-amber-500'
                        }`}>
                        {isSyncing ? (
                            <CloudUpload size={20} className="animate-pulse" />
                        ) : (
                            <WifiOff size={20} />
                        )}
                    </div>

                    <div className="flex-1 min-w-0 pr-2">
                        <h4 className={`text-sm font-bold truncate ${isSyncing ? 'text-blue-700' : 'text-amber-700'
                            }`}>
                            {isSyncing ? 'Syncing to Database...' : 'Running Offline'}
                        </h4>
                        <p className={`text-xs ${isSyncing ? 'text-blue-600' : 'text-amber-600'
                            }`}>
                            {offlineCount} {offlineCount === 1 ? 'order' : 'orders'} pending upload
                        </p>
                    </div>
                </div>
            )}

            {/* Sync Success Toast */}
            {showSuccess && (
                <div className="pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border border-green-200 bg-white pos-toast-in">
                    <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 bg-green-50 text-green-500">
                        <CheckCircle2 size={20} />
                    </div>

                    <div className="flex-1 min-w-0 pr-2">
                        <h4 className="text-sm font-bold truncate text-green-700">
                            Connection Restored!
                        </h4>
                        <p className="text-xs text-green-600">
                            Successfully synced {syncedBatch} offline {syncedBatch === 1 ? 'order' : 'orders'}
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
}
