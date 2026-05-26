'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { usePermission, PagePermissions } from '@/contexts/PermissionContext';
import { fetchAuditLogs } from '@/services/auditService';
import { getProfileById } from '@/services/profileService';
import type { AuditLog } from '@hopper/types';
import {
    ScrollText, Search, Loader2, RefreshCw,
    Calendar, Activity, Database, User
} from 'lucide-react';
import CustomSelect from '@/components/CustomSelect';
import { AUDIT_ACTION_OPTIONS, AUDIT_TABLE_OPTIONS } from '@/constants/audit';
const ACTION_COLORS: Record<string, string> = {
    CREATE: 'bg-green-100 text-green-700',
    UPDATE: 'bg-blue-100 text-blue-700',
    DELETE: 'bg-red-100 text-red-700',
    LOGIN: 'bg-purple-100 text-purple-700',
    LOGOUT: 'bg-gray-100 text-gray-600',
};

export default function StoreAuditLogsPage() {
    const { storeId } = useParams<{ storeId: string }>();
    const { hasPermission, loading: permLoading } = usePermission();
    const [logs, setLogs] = useState<AuditLog[]>([]);
    const [staffNames, setStaffNames] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [actionFilter, setActionFilter] = useState('');
    const [tableFilter, setTableFilter] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [page, setPage] = useState(1);
    const ITEMS_PER_PAGE = 10;

    const canView = hasPermission('view', PagePermissions.AUDIT_LOGS);

    const loadLogs = useCallback(async () => {
        if (!storeId) return;
        setLoading(true);
        setError(null);
        const result = await fetchAuditLogs({
            storeId,
            action: actionFilter || undefined,
            tableName: tableFilter || undefined,
            limit: 10000,
        });
        if (result.success) {
            setLogs(result.data);
            setPage(1); // Reset page on new load
        } else {
            setError(result.error);
        }
        setLoading(false);
    }, [storeId, actionFilter, tableFilter]);

    useEffect(() => {
        if (!permLoading && canView) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            loadLogs();
        }
    }, [permLoading, canView, loadLogs]);

    useEffect(() => {
        const fetchMissingProfiles = async () => {
            const uniqueIds = Array.from(new Set(logs.map(l => l.user_id).filter(Boolean))) as string[];
            const missingIds = uniqueIds.filter(id => !staffNames[id]);

            if (missingIds.length > 0) {
                const results = await Promise.allSettled(missingIds.map(id => getProfileById(id)));
                const newNames: Record<string, string> = {};
                missingIds.forEach((id, index) => {
                    const res = results[index];
                    if (res.status === 'fulfilled' && res.value.success && res.value.data?.full_name) {
                        newNames[id] = res.value.data.full_name;
                    }
                });
                if (Object.keys(newNames).length > 0) {
                    setStaffNames(prev => ({ ...prev, ...newNames }));
                }
            }
        };
        fetchMissingProfiles();
    }, [logs, staffNames]);

    const filteredLogs = searchTerm
        ? logs.filter(l =>
            l.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            l.table_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            l.action.toLowerCase().includes(searchTerm.toLowerCase())
        )
        : logs;

    const totalPages = Math.ceil(filteredLogs.length / ITEMS_PER_PAGE);
    const paginatedLogs = filteredLogs.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

    const getPageNumbers = () => {
        const pages = [];
        const maxVisible = 5;
        let start = Math.max(1, page - Math.floor(maxVisible / 2));
        let end = Math.min(totalPages, start + maxVisible - 1);

        if (end - start + 1 < maxVisible) {
            start = Math.max(1, end - maxVisible + 1);
        }

        for (let i = start; i <= end; i++) {
            pages.push(i);
        }
        return pages;
    };

    if (permLoading) {
        return (
            <div className="flex items-center justify-center h-full">
                <Loader2 className="animate-spin text-accent" size={32} />
            </div>
        );
    }

    if (!canView) {
        return (
            <div className="flex items-center justify-center h-full">
                <p className="text-gray-500">You do not have permission to view audit logs.</p>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full">
            <div className="flex items-center justify-start ml-6 mt-2 py-1">
                <ScrollText size={28} className="mr-3 text-accent" />
                <h1 className="text-[var(--secondary)] text-2xl font-bold">Audit Logs</h1>
            </div>

            <div className="flex-1 overflow-auto p-6">
                {/* Filters */}
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 mb-6">
                    <div className="flex flex-wrap gap-3 items-end">
                        <div className="flex-1 min-w-48">
                            <label className="text-xs font-semibold text-gray-500 mb-1 block">Search</label>
                            <div className="relative">
                                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="text"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    placeholder="Search logs..."
                                    className="w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-base min-h-[48px] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                                />
                            </div>
                        </div>

                        <div className="min-w-32">
                            <label className="text-xs font-semibold text-gray-500 mb-1 block">Action</label>
                            <CustomSelect
                                value={actionFilter}
                                onChange={(val) => { setActionFilter(val); setPage(1); }}
                                options={AUDIT_ACTION_OPTIONS}
                            />
                        </div>

                        <div className="min-w-40">
                            <label className="text-xs font-semibold text-gray-500 mb-1 block">Table</label>
                            <CustomSelect
                                value={tableFilter}
                                onChange={(val) => { setTableFilter(val); setPage(1); }}
                                options={AUDIT_TABLE_OPTIONS}
                            />
                        </div>

                        <button
                            onClick={loadLogs}
                            disabled={loading}
                            className="h-[38px] px-4 bg-accent text-white rounded-lg font-medium text-sm hover:bg-black transition-colors flex items-center gap-2 disabled:opacity-50"
                        >
                            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                            Refresh
                        </button>
                    </div>
                </div>

                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-4 text-sm">
                        {error}
                    </div>
                )}

                {loading ? (
                    <div className="flex items-center justify-center py-20">
                        <Loader2 className="animate-spin text-accent" size={32} />
                    </div>
                ) : filteredLogs.length === 0 ? (
                    <div className="text-center py-20 text-gray-400">
                        <ScrollText size={48} className="mx-auto mb-3 opacity-50" />
                        <p className="font-medium">No audit logs found</p>
                    </div>
                ) : (
                    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                        <div className="overflow-x-auto custom-scrollbar">
                            <table className="w-full text-sm min-w-[700px]">
                                <thead>
                                    <tr className="border-b border-gray-100 bg-gray-50/50">
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">
                                            <div className="flex items-center gap-1"><Calendar size={14} /> Date</div>
                                        </th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">
                                            <div className="flex items-center gap-1"><Activity size={14} /> Action</div>
                                        </th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">
                                            <div className="flex items-center gap-1"><Database size={14} /> Table</div>
                                        </th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Description</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">
                                            <div className="flex items-center gap-1"><User size={14} /> User</div>
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {paginatedLogs.map((log) => (
                                        <tr key={log.id} className="border-b border-gray-50 hover:bg-gray-50/50">
                                            <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                                                {new Date(log.created_at).toLocaleString('en-US', {
                                                    month: 'short', day: 'numeric',
                                                    hour: 'numeric', minute: '2-digit', hour12: true,
                                                })}
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${ACTION_COLORS[log.action] ?? 'bg-gray-100 text-gray-600'}`}>
                                                    {log.action}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-gray-600 font-mono text-xs">
                                                {log.table_name}
                                            </td>
                                            <td className="px-4 py-3 text-gray-700 max-w-md truncate">
                                                {log.description ?? '—'}
                                            </td>
                                            <td className="px-4 py-3 text-gray-500 text-xs font-medium">
                                                {log.user_id && staffNames[log.user_id] ? (
                                                    <span className="text-gray-800">{staffNames[log.user_id]}</span>
                                                ) : log.user_id ? (
                                                    <span className="font-mono text-gray-400">{log.user_id.slice(0, 8)}...</span>
                                                ) : '—'}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4 mt-4 px-1">
                    <p className="text-sm text-gray-500 font-medium whitespace-nowrap">
                        Showing {Math.min(filteredLogs.length, (page - 1) * ITEMS_PER_PAGE + 1)} to {Math.min(filteredLogs.length, page * ITEMS_PER_PAGE)} of {filteredLogs.length} logs
                    </p>
                    {totalPages > 1 && (
                        <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-1">
                            <button
                                onClick={() => setPage(p => Math.max(1, p - 1))}
                                disabled={page === 1}
                                className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm font-medium hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                Previous
                            </button>

                            {getPageNumbers().map(pageNum => (
                                <button
                                    key={pageNum}
                                    onClick={() => setPage(pageNum)}
                                    className={`w-8 h-8 flex items-center justify-center rounded-lg text-sm font-medium transition-colors ${page === pageNum
                                        ? 'bg-[var(--accent)] text-white'
                                        : 'border border-gray-200 text-gray-600 hover:bg-gray-50'
                                        }`}
                                >
                                    {pageNum}
                                </button>
                            ))}

                            <button
                                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                disabled={page === totalPages}
                                className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm font-medium hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                Next
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
