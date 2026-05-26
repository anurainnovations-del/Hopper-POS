import { AlertTriangle, AlertCircle } from 'lucide-react';
import type { InventoryAlert } from '../hooks/useAdminAnalytics';

export default function LowStockTracker({ alerts }: { alerts: InventoryAlert[] }) {
    const criticalAlerts = alerts.filter(a => a.currentStock <= 0);
    const lowAlerts = alerts.filter(a => a.currentStock > 0);

    return (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm flex flex-col h-full">
            <div className="p-6 border-b border-gray-50 flex items-center justify-between">
                <div>
                    <h2 className="text-lg font-bold text-gray-900">Low Stock Alerts</h2>
                    <p className="text-sm text-gray-500">
                        {criticalAlerts.length > 0 && (
                            <span className="text-red-600 font-semibold">{criticalAlerts.length} out of stock</span>
                        )}
                        {criticalAlerts.length > 0 && lowAlerts.length > 0 && ' · '}
                        {lowAlerts.length > 0 && (
                            <span className="text-amber-600 font-semibold">{lowAlerts.length} low stock</span>
                        )}
                        {alerts.length === 0 && 'All inventory healthy'}
                    </p>
                </div>
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                    criticalAlerts.length > 0 ? 'bg-red-50 text-red-600' : alerts.length > 0 ? 'bg-amber-50 text-amber-600' : 'bg-green-50 text-green-600'
                }`}>
                    {criticalAlerts.length > 0 ? (
                        <AlertCircle size={20} className="animate-pulse" />
                    ) : alerts.length > 0 ? (
                        <AlertTriangle size={20} className="animate-pulse" />
                    ) : (
                        <span className="w-3 h-3 bg-green-500 rounded-full" />
                    )}
                </div>
            </div>
            <div className="p-6 pt-4 flex-1 overflow-y-auto max-h-[300px]">
                {alerts.length === 0 ? (
                    <div className="text-center py-6">
                        <div className="w-12 h-12 bg-green-50 rounded-full flex items-center justify-center mx-auto mb-3">
                            <span className="w-3 h-3 bg-green-500 rounded-full" />
                        </div>
                        <p className="text-sm font-medium text-gray-900">All Locations Healthy</p>
                        <p className="text-xs text-gray-500">No low stock detected across the platform.</p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {/* Critical (out of stock) first */}
                        {criticalAlerts.map((alert, i) => (
                            <div key={`crit-${alert.storeName}-${alert.productName}-${i}`} className="flex items-center justify-between p-3 rounded-xl border border-red-200 bg-red-50/70">
                                <div>
                                    <p className="text-sm font-bold text-gray-900 flex items-center gap-2">
                                        <AlertCircle size={14} className="text-red-500 flex-shrink-0" />
                                        {alert.productName}
                                    </p>
                                    <p className="text-xs text-gray-500 mt-0.5 ml-[22px]">🏪 {alert.storeName}</p>
                                </div>
                                <div className="text-right">
                                    <span className="inline-flex items-center justify-center px-2 py-1 rounded bg-red-200 text-red-800 text-xs font-bold font-mono">
                                        OUT OF STOCK
                                    </span>
                                </div>
                            </div>
                        ))}
                        {/* Low stock */}
                        {lowAlerts.map((alert, i) => (
                            <div key={`low-${alert.storeName}-${alert.productName}-${i}`} className="flex items-center justify-between p-3 rounded-xl border border-amber-100 bg-amber-50/50">
                                <div>
                                    <p className="text-sm font-bold text-gray-900 flex items-center gap-2">
                                        <span className="w-2 h-2 rounded-full bg-amber-500 flex-shrink-0" />
                                        {alert.productName}
                                    </p>
                                    <p className="text-xs text-gray-500 mt-0.5 ml-4">🏪 {alert.storeName}</p>
                                </div>
                                <div className="text-right">
                                    <span className="inline-flex items-center justify-center px-2 py-1 rounded bg-amber-100 text-amber-700 text-xs font-bold font-mono">
                                        {alert.currentStock} left
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
