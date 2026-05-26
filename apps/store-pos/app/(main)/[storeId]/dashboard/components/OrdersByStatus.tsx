'use client';

interface OrdersByStatusProps {
    data: Record<string, number>;
}

const STATUS_COLORS: Record<string, { bg: string; text: string; dot: string }> = {
    PENDING:    { bg: 'bg-yellow-50', text: 'text-yellow-700', dot: 'bg-yellow-500' },
    CONFIRMED:  { bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500' },
    PREPARING:  { bg: 'bg-indigo-50', text: 'text-indigo-700', dot: 'bg-indigo-500' },
    READY:      { bg: 'bg-cyan-50', text: 'text-cyan-700', dot: 'bg-cyan-500' },
    PICKED_UP:  { bg: 'bg-teal-50', text: 'text-teal-700', dot: 'bg-teal-500' },
    DELIVERED:  { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
    COMPLETED:  { bg: 'bg-green-50', text: 'text-green-700', dot: 'bg-green-500' },
    CANCELLED:  { bg: 'bg-red-50', text: 'text-red-700', dot: 'bg-red-500' },
};

export default function OrdersByStatus({ data }: OrdersByStatusProps) {
    const total = Object.values(data).reduce((s, v) => s + v, 0);

    const sorted = Object.entries(data).sort((a, b) => b[1] - a[1]);

    return (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-gray-50">
                <h2 className="text-lg font-bold text-gray-900">Orders by Status</h2>
                <p className="text-sm text-gray-500">Last 30 days &middot; {total} total</p>
            </div>
            <div className="p-6 space-y-3">
                {sorted.length === 0 && (
                    <p className="text-sm text-gray-400 italic text-center py-4">No orders yet</p>
                )}
                {sorted.map(([status, count]) => {
                    const pct = total > 0 ? (count / total) * 100 : 0;
                    const colors = STATUS_COLORS[status] ?? { bg: 'bg-gray-50', text: 'text-gray-700', dot: 'bg-gray-400' };
                    return (
                        <div key={status} className="space-y-1.5">
                            <div className="flex items-center justify-between text-sm">
                                <span className={`inline-flex items-center gap-1.5 font-medium ${colors.text}`}>
                                    <span className={`w-2 h-2 rounded-full ${colors.dot}`} />
                                    {status.replace(/_/g, ' ')}
                                </span>
                                <span className="text-gray-500 font-medium">{count} ({pct.toFixed(0)}%)</span>
                            </div>
                            <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                                <div
                                    className={`h-full rounded-full transition-all ${colors.dot}`}
                                    style={{ width: `${pct}%` }}
                                />
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
