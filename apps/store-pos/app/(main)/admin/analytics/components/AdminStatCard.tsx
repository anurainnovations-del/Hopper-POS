import { TrendingUp } from 'lucide-react';

interface StatCardProps {
    title: string,
    value: string,
    change: string,
    icon: React.ComponentType<{ size?: number; strokeWidth?: number }>,
    accentColor: string,
    bgColor: string,
    index?: number,
}
const AdminStatCard = ({ title, value, change, icon: Icon, accentColor, bgColor, index = 0 }: StatCardProps) => {
    return (
        <div
            className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 hover:shadow-md hover:-translate-y-1 transition-all duration-300 pos-fade-in-up"
            style={{ animationDelay: `${0.05 + index * 0.08}s` }}
        >
            <div className="flex items-start justify-between mb-4">
                <div className={`w-10 h-10 rounded-lg ${bgColor} ${accentColor} flex items-center justify-center transition-transform duration-200 group-hover:scale-110`}>
                    <Icon size={20} strokeWidth={2.5} />
                </div>
                <div className="flex items-center gap-1 text-xs font-medium text-gray-400 bg-gray-50 px-2 py-1 rounded-md">
                    <TrendingUp size={12} />
                    <span>Global</span>
                </div>
            </div>
            <div>
                <p className="text-sm font-medium text-gray-500">{title}</p>
                <h3 className="text-2xl font-bold text-gray-900 mt-1 tracking-tight">{value}</h3>
                <p className={`text-xs font-medium mt-2 ${change.includes('+') ? 'text-green-600' : 'text-gray-400'}`}>
                    {change}
                </p>
            </div>
        </div>
    )
}

export default AdminStatCard
