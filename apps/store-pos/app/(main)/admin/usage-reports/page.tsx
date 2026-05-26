'use client';
import ReportsTab from '../../[storeId]/ingredients/components/ReportsTab';

export default function GlobalUsageReportsPage() {
    return (
        <div className="flex flex-col h-full h-[calc(100vh-120px)] w-full max-w-7xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="flex flex-col gap-2">
                <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Global Usage Reports</h1>
                <p className="text-sm text-gray-500">Aggregate ingredient usage variants across all stores simultaneously to measure enterprise-level efficiency and leakage.</p>
            </div>
            
            <div className="flex-1 overflow-hidden">
                <ReportsTab />
            </div>
        </div>
    );
}
