'use client';

import { useState } from 'react';
import type { DailyRevenue } from '../hooks/useMarketAnalysis';

interface RevenueChartProps {
    data: DailyRevenue[];
}

export default function RevenueChart({ data }: RevenueChartProps) {
    const [daysToShow, setDaysToShow] = useState<number>(7);
    
    // Slice data to only the selected time range. `data` provides up to 30 days.
    const displayData = data.slice(-daysToShow);
    const maxRevenue = Math.max(...displayData.map(d => d.revenue), 1);

    // Generate Path for the SVG line
    const points = displayData.map((day, i) => {
        const x = (i / Math.max(displayData.length - 1, 1)) * 100;
        const y = 100 - (day.revenue / maxRevenue) * 100;
        return `${x},${y}`;
    });
    
    const linePath = `M ${points.join(' L ')}`;
    const areaPath = `${linePath} L 100,100 L 0,100 Z`;

    return (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm flex flex-col h-full">
            <div className="p-6 border-b border-gray-50 flex justify-between items-center">
                <div>
                    <h2 className="text-lg font-bold text-gray-900">Revenue Trend</h2>
                    <p className="text-sm text-gray-500">Overview</p>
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
                <div className="relative flex-1 w-full h-44 mt-4">
                    {/* SVG Line Graph Layer */}
                    <svg className="absolute inset-0 w-full h-full overflow-visible" preserveAspectRatio="none" viewBox="0 0 100 100">
                        <defs>
                            <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.2} />
                                <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
                            </linearGradient>
                        </defs>
                        {/* Area */}
                        <path
                            d={areaPath}
                            fill="url(#revenueGradient)"
                            vectorEffect="non-scaling-stroke"
                        />
                        {/* Line */}
                        <path
                            d={linePath}
                            fill="none"
                            stroke="var(--accent)"
                            strokeWidth="2.5"
                            vectorEffect="non-scaling-stroke"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    </svg>

                    {/* Interaction / Hover Zones overlay */}
                    <div className="absolute inset-0 flex items-end w-full h-full">
                        {displayData.map((day, i) => {
                            const yPct = 100 - ((day.revenue / maxRevenue) * 100);
                            const isToday = i === displayData.length - 1;
                            
                            // Prevent overlapping text on larger ranges
                            const skipFactor = daysToShow > 14 ? 5 : daysToShow > 7 ? 2 : 1;
                            const showLabel = (i % skipFactor === 0) || isToday;
                            
                            return (
                                <div key={day.date} className="group relative flex-1 h-full flex justify-center cursor-crosshair">
                                    
                                    {/* Invisible hover bar to catch mouse events easily over the entire vertical column */}
                                    <div className="w-full h-full absolute inset-0 z-10" />

                                    {/* Hover Tooltip (appears on group hover) */}
                                    <div 
                                        className="opacity-0 group-hover:opacity-100 absolute z-30 pointer-events-none transition-opacity bg-gray-900 text-white text-xs rounded py-1 px-2 whitespace-nowrap shadow-md"
                                        style={{ top: `max(0%, calc(${yPct}% - 35px))` }}
                                    >
                                        ₱{day.revenue.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                                        <div className="text-[10px] text-gray-300 mt-0.5">{day.date}</div>
                                    </div>
                                    
                                    {/* Hover indicator dot directly on the line */}
                                    <div 
                                        className="opacity-0 group-hover:opacity-100 absolute w-2.5 h-2.5 rounded-full bg-white border-2 border-[var(--accent)] z-20 pointer-events-none transition-all shadow"
                                        style={{ top: `calc(${yPct}% - 5px)` }}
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
