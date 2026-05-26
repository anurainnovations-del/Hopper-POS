import type { CustomerBreakdown } from '../hooks/useAdminAnalytics';

export default function CustomerDemographics({ data }: { data: CustomerBreakdown }) {
    const total = data.walkIn + data.firstTimeRegistered + data.returningRegistered;

    const walkInPct = total > 0 ? (data.walkIn / total) * 100 : 0;
    const firstTimePct = total > 0 ? (data.firstTimeRegistered / total) * 100 : 0;
    const returningPct = total > 0 ? (data.returningRegistered / total) * 100 : 0;

    return (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex flex-col h-full">
            <div className="p-6 border-b border-gray-50">
                <h2 className="text-lg font-bold text-gray-900">Customer Segments</h2>
                <p className="text-sm text-gray-500">Walk-ins vs Authenticated Users</p>
            </div>
            
            <div className="p-6 flex-1 flex flex-col justify-center">
                {total === 0 ? (
                    <p className="text-sm text-gray-400 italic text-center py-4">No customers yet</p>
                ) : (
                    <div className="space-y-6">
                        {/* Summary Bar */}
                        <div className="w-full h-4 rounded-full flex overflow-hidden shadow-inner">
                            <div title={`Walk-ins: ${data.walkIn}`} className="bg-gray-400 h-full transition-all" style={{ width: `${walkInPct}%` }} />
                            <div title={`First-Time: ${data.firstTimeRegistered}`} className="bg-blue-400 h-full transition-all" style={{ width: `${firstTimePct}%` }} />
                            <div title={`Returning: ${data.returningRegistered}`} className="bg-[var(--accent)] h-full transition-all" style={{ width: `${returningPct}%` }} />
                        </div>

                        {/* Legend */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-gray-50 pt-6">
                            
                            <div className="flex flex-col items-center p-3 bg-gray-50/50 rounded-xl border border-gray-100/50 hover:bg-gray-50 transition-colors">
                                <div className="flex items-center gap-2 mb-1">
                                    <span className="w-3 h-3 rounded-full bg-gray-400 shadow-sm" />
                                    <span className="text-xs font-bold text-gray-700 uppercase tracking-wide">Walk-in</span>
                                </div>
                                <span className="text-xl font-bold text-gray-900">{data.walkIn}</span>
                                <span className="text-[10px] text-gray-500 font-medium bg-gray-100 px-2 py-0.5 rounded-full mt-1">
                                    POS / Unregistered
                                </span>
                            </div>

                            <div className="flex flex-col items-center p-3 bg-blue-50/30 rounded-xl border border-blue-100/30 hover:bg-blue-50/50 transition-colors">
                                <div className="flex items-center gap-2 mb-1">
                                    <span className="w-3 h-3 rounded-full bg-blue-400 shadow-sm" />
                                    <span className="text-xs font-bold text-gray-700 uppercase tracking-wide">New Reg</span>
                                </div>
                                <span className="text-xl font-bold text-gray-900">{data.firstTimeRegistered}</span>
                                <span className="text-[10px] text-blue-500 font-medium bg-blue-50 px-2 py-0.5 rounded-full mt-1">
                                    1st App Order
                                </span>
                            </div>

                            <div className="flex flex-col items-center p-3 bg-[var(--accent)]/5 rounded-xl border border-[var(--accent)]/10 hover:bg-[var(--accent)]/10 transition-colors">
                                <div className="flex items-center gap-2 mb-1">
                                    <span className="w-3 h-3 rounded-full bg-[var(--accent)] shadow-sm" />
                                    <span className="text-xs font-bold text-gray-700 uppercase tracking-wide">Returning</span>
                                </div>
                                <span className="text-xl font-bold text-gray-900">{data.returningRegistered}</span>
                                <span className="text-[10px] text-[var(--accent)] font-medium bg-[var(--accent)]/10 px-2 py-0.5 rounded-full mt-1">
                                    Loyal Users
                                </span>
                            </div>

                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
