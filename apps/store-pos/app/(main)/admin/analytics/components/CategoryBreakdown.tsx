import type { CategorySales } from '../hooks/useAdminAnalytics';

export default function CategoryBreakdown({ data }: { data: CategorySales[] }) {
    const totalRev = data.reduce((sum, d) => sum + d.revenue, 0);

    return (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex flex-col h-full">
            <div className="p-6 border-b border-gray-50">
                <h2 className="text-lg font-bold text-gray-900">Sales by Category</h2>
                <p className="text-sm text-gray-500">Revenue split across catalog</p>
            </div>
            <div className="p-6 space-y-4">
                {data.length === 0 ? (
                    <p className="text-sm text-gray-400 italic text-center py-4">No categories with sales yet</p>
                ) : (
                    data.map((cat, i) => {
                        const pct = totalRev > 0 ? (cat.revenue / totalRev) * 100 : 0;
                        // cycle through nice colors
                        const colors = ['bg-indigo-500', 'bg-emerald-500', 'bg-amber-500', 'bg-fuchsia-500', 'bg-rose-500', 'bg-cyan-500'];
                        const colorClass = colors[i % colors.length];

                        return (
                            <div key={cat.categoryName} className="space-y-1.5">
                                <div className="flex items-center justify-between text-sm">
                                    <span className="font-bold text-gray-900">
                                        {cat.categoryName}
                                    </span>
                                    <div className="flex flex-col items-end">
                                        <span className="font-bold text-gray-900">₱{cat.revenue.toLocaleString()}</span>
                                        <span className="text-[10px] text-gray-500">{pct.toFixed(1)}% &middot; {cat.itemsSold} items</span>
                                    </div>
                                </div>
                                <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                                    <div
                                        className={`h-full rounded-full transition-all ${colorClass}`}
                                        style={{ width: `${pct}%` }}
                                    />
                                </div>
                            </div>
                        );
                    })
                )}
            </div>
        </div>
    );
}
