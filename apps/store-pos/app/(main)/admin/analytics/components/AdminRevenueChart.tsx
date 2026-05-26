'use client';

import { useState } from 'react';
import type { DailyRevenue } from '../hooks/useAdminAnalytics';

interface RevenueChartProps {
    data: DailyRevenue[];
}

export default function AdminRevenueChart({ data }: RevenueChartProps) {
    const [daysToShow, setDaysToShow] = useState<number>(7);
    
    const displayData = data.slice(-daysToShow);
    const maxRevenue = Math.max(...displayData.map(d => d.revenue), 1);
    const maxAov = Math.max(...displayData.map(d => d.aov), 1);

    // Generate Path for the primary Revenue line
    const revPoints = displayData.map((day, i) => {
        const x = (i / Math.max(displayData.length - 1, 1)) * 100;
        const y = 100 - (day.revenue / maxRevenue) * 100;
        return `${x},${y}`;
    });
    
    // Generate Path for the secondary AOV line
    const aovPoints = displayData.map((day, i) => {
        const x = (i / Math.max(displayData.length - 1, 1)) * 100;
        // Float the AOV string around the middle so it doesn't overlap completely with revenue peaks
        // Actually mapping it directly to 0-100% of maxAov is easiest visually
        const y = 100 - (day.aov / maxAov) * 100;
        return `${x},${y}`;
    });

    const revLinePath = `M ${revPoints.join(' L ')}`;
    const revAreaPath = `${revLinePath} L 100,100 L 0,100 Z`;
    
    const aovLinePath = `M ${aovPoints.join(' L ')}`;

    return (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm flex flex-col h-full">
            <div className="p-6 border-b border-gray-50 flex justify-between items-center">
                <div>
                    <h2 className="text-lg font-bold text-gray-900">Revenue & AOV Trend</h2>
                    <p className="text-sm text-gray-500">Global Overview</p>
                </div>
                <select
                    value={daysToShow}
                    onChange={(e) => setDaysToShow(Number(e.target.value))}
                    className="text-sm font-medium border border-gray-200 rounded-lg bg-gray-50 px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-[var(--accent)] cursor-pointer"
                >
                    <option value={7}>Last 7 Days</option>
                    <option value={14}>Last 14 Days</option>
                    <option value={30}>Last 30 Days</option>
                </select>
            </div>
            
            <div className="p-6 pb-8 flex-1 flex flex-col">
                <div className="flex gap-4 mb-2 justify-end text-xs font-medium text-gray-500">
                    <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-sm bg-[var(--accent)]" /> Revenue
                    </div>
                    <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-sm border-2 border-orange-400 border-dashed" /> Average Order Value
                    </div>
                </div>

                <div className="relative flex-1 w-full h-44 mt-2">
                    {/* SVG Line Graph Layer */}
                    <svg className="absolute inset-0 w-full h-full overflow-visible" preserveAspectRatio="none" viewBox="0 0 100 100">
                        <defs>
                            <linearGradient id="revenueGradientAdmin" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.2} />
                                <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
                            </linearGradient>
                        </defs>
                        {/* Area (Revenue) */}
                        <path
                            d={revAreaPath}
                            fill="url(#revenueGradientAdmin)"
                            vectorEffect="non-scaling-stroke"
                        />
                        {/* Line (Revenue) */}
                        <path
                            d={revLinePath}
                            fill="none"
                            stroke="var(--accent)"
                            strokeWidth="2.5"
                            vectorEffect="non-scaling-stroke"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                        {/* Line (AOV) */}
                        <path
                            d={aovLinePath}
                            fill="none"
                            stroke="#fb923c" /* orange-400 */
                            strokeWidth="2"
                            strokeDasharray="4,4"
                            vectorEffect="non-scaling-stroke"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    </svg>

                    {/* Interaction / Hover Zones overlay */}
                    <div className="absolute inset-0 flex items-end w-full h-full">
                        {displayData.map((day, i) => {
                            const revYPct = 100 - ((day.revenue / maxRevenue) * 100);
                            const aovYPct = 100 - ((day.aov / maxAov) * 100);
                            const isToday = i === displayData.length - 1;
                            
                            const skipFactor = daysToShow > 14 ? 5 : daysToShow > 7 ? 2 : 1;
                            const showLabel = (i % skipFactor === 0) || isToday;
                            
                            // Align tooltip above whichever metric is physically higher on screen (lowest Y pct)
                            const tooltipY = Math.min(revYPct, aovYPct);

                            return (
                                <div key={day.date} className="group relative flex-1 h-full flex justify-center cursor-crosshair">
                                    <div className="w-full h-full absolute inset-0 z-10" />

                                    {/* Tooltip */}
                                    <div 
                                        className="opacity-0 group-hover:opacity-100 absolute z-30 pointer-events-none transition-opacity bg-gray-900 text-white text-xs rounded py-2 px-3 shadow-md flex flex-col gap-1 min-w-[120px]"
                                        style={{ top: `max(0%, calc(${tooltipY}% - 55px))` }}
                                    >
                                        <div className="text-[10px] text-gray-400 border-b border-gray-700 pb-1 mb-1 font-medium">{day.date}</div>
                                        <div className="flex justify-between items-center gap-2">
                                            <span className="text-gray-300">Revenue</span>
                                            <span className="font-bold">₱{day.revenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                                        </div>
                                        <div className="flex justify-between items-center gap-2">
                                            <span className="text-orange-300">AOV</span>
                                            <span className="font-bold text-orange-400">₱{day.aov.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                                        </div>
                                    </div>
                                    
                                    {/* Revenue Hover Dot */}
                                    <div 
                                        className="opacity-0 group-hover:opacity-100 absolute w-2.5 h-2.5 rounded-full bg-white border-2 border-[var(--accent)] z-20 pointer-events-none transition-all shadow"
                                        style={{ top: `calc(${revYPct}% - 5px)` }}
                                    />

                                    {/* AOV Hover Dot */}
                                    <div 
                                        className="opacity-0 group-hover:opacity-100 absolute w-2 h-2 rounded-full bg-white border-2 border-orange-400 z-20 pointer-events-none transition-all shadow"
                                        style={{ top: `calc(${aovYPct}% - 4px)` }}
                                    />

                                    {/* X-Axis Label */}
                                    {showLabel && (
                                        <div className="absolute -bottom-7 w-full text-center">
                                           <span className={`text-[10px] sm:text-xs font-medium whitespace-nowrap ${isToday ? 'text-[var(--accent)] font-bold' : 'text-gray-400'}`}>
                                               {day.date.split(',')[0]}
                                           </span>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
}
