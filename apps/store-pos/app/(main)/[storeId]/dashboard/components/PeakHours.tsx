'use client';

interface PeakHoursProps {
    hourData: number[];
    peakHour: number;
    peakDay: string;
}

export default function PeakHours({ hourData, peakHour, peakDay }: PeakHoursProps) {
    const maxOrders = Math.max(...hourData, 1);

    // Only show business hours (6 AM to 11 PM)
    const startHour = 6;
    const endHour = 23;
    const slicedHours = hourData.slice(startHour, endHour + 1);

    return (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-gray-50">
                <h2 className="text-lg font-bold text-gray-900">Peak Hours</h2>
                <p className="text-sm text-gray-500">Order volume by hour of day (last 30 days)</p>
            </div>
            <div className="p-6">
                {/* Peak summary */}
                <div className="flex gap-4 mb-6">
                    <div className="flex-1 bg-blue-50 rounded-xl p-3 border border-blue-100">
                        <p className="text-xs text-blue-500 font-medium uppercase">Busiest Hour</p>
                        <p className="text-lg font-bold text-blue-800 mt-1">
                            {peakHour > 12 ? `${peakHour - 12}:00 PM` : peakHour === 0 ? '12:00 AM' : `${peakHour}:00 ${peakHour < 12 ? 'AM' : 'PM'}`}
                        </p>
                    </div>
                    <div className="flex-1 bg-purple-50 rounded-xl p-3 border border-purple-100">
                        <p className="text-xs text-purple-500 font-medium uppercase">Busiest Day</p>
                        <p className="text-lg font-bold text-purple-800 mt-1">{peakDay}</p>
                    </div>
                </div>

                {/* Hour bars */}
                <div className="flex items-end gap-[3px] h-28">
                    {slicedHours.map((count, i) => {
                        const hour = startHour + i;
                        const heightPct = maxOrders > 0 ? (count / maxOrders) * 100 : 0;
                        const isPeak = hour === peakHour;
                        return (
                            <div key={hour} className="flex-1 flex flex-col items-center justify-end h-full" title={`${hour}:00 — ${count} orders`}>
                                <div
                                    className={`w-full rounded-t transition-all ${
                                        isPeak ? 'bg-[var(--accent)]' : count > 0 ? 'bg-gray-200' : 'bg-gray-100'
                                    }`}
                                    style={{ height: `${Math.max(heightPct, 2)}%` }}
                                />
                            </div>
                        );
                    })}
                </div>
                <div className="flex justify-between mt-2 text-[10px] text-gray-400 font-medium">
                    <span>6 AM</span>
                    <span>12 PM</span>
                    <span>6 PM</span>
                    <span>11 PM</span>
                </div>
            </div>
        </div>
    );
}
