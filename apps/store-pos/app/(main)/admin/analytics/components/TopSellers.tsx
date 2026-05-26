import { ShoppingCart } from 'lucide-react';
import type { TopSeller } from '../hooks/useAdminAnalytics';

export default function TopSellers({ data }: { data: TopSeller[] }) {
    return (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm flex flex-col">
            <div className="p-6 border-b border-gray-50 flex items-center justify-between">
                <div>
                    <h2 className="text-lg font-bold text-gray-900">Top Sellers</h2>
                    <p className="text-sm text-gray-500">Platform-wide top 5 products</p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center">
                    <ShoppingCart size={20} strokeWidth={2.5} />
                </div>
            </div>
            <div className="p-6 pt-4 flex-1">
                {data.length === 0 ? (
                    <p className="text-sm text-gray-400 italic text-center py-4">No sales data yet</p>
                ) : (
                    <div className="space-y-4">
                        {data.map((item, i) => (
                            <div key={item.productId} className="flex items-center justify-between group">
                                <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-full bg-gray-50 border border-gray-100 flex items-center justify-center text-xs font-bold text-gray-400 group-hover:bg-[var(--accent)] group-hover:text-white group-hover:border-transparent transition-colors">
                                        #{i + 1}
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold text-gray-900">{item.name}</p>
                                        <p className="text-xs text-gray-500">{item.quantity} units sold</p>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <p className="text-sm font-bold text-[var(--accent)]">
                                        ₱{item.revenue.toLocaleString()}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
