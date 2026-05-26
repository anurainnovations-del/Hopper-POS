'use client';

import { useState, useEffect, useCallback } from 'react';
import { usePermission, PagePermissions } from '@/contexts/PermissionContext';
import { fetchAuditLogs } from '@/services/auditService';
import { getProfileById } from '@/services/profileService';
import { supabase } from '@/utils/supabase/client';
import type { AuditLog } from '@hopper/types';
import {
    ScrollText, Search, Loader2, RefreshCw,
    Calendar, User, Database, Activity,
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

export default function AdminAuditLogsPage() {
    const { hasPermission, loading: permLoading } = usePermission();
    const [logs, setLogs] = useState<AuditLog[]>([]);
    const [stores, setStores] = useState<Array<{ id: string; name: string }>>([]);
    const [staffNames, setStaffNames] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Filters
    const [actionFilter, setActionFilter] = useState('');
    const [tableFilter, setTableFilter] = useState('');
    const [storeFilter, setStoreFilter] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [page, setPage] = useState(1);
    const ITEMS_PER_PAGE = 10;

    const canView = hasPermission('view', PagePermissions.AUDIT_LOGS);

    const loadLogs = useCallback(async () => {
        setLoading(true);
        setError(null);
        const result = await fetchAuditLogs({
            storeId: storeFilter || undefined,
            action: actionFilter || undefined,
            tableName: tableFilter || undefined,
            from: dateFrom ? new Date(dateFrom).toISOString() : undefined,
            to: dateTo ? new Date(dateTo + 'T23:59:59').toISOString() : undefined,
            limit: 10000,
        });
        if (result.success) {
            setLogs(result.data);
            setPage(1); // Reset page on new load
        } else {
            setError(result.error);
        }
        setLoading(false);
    }, [storeFilter, actionFilter, tableFilter, dateFrom, dateTo]);

    const loadStores = useCallback(async () => {
        const { data, error: storesError } = await supabase
            .from('stores')
            .select('id, name')
            .order('name');

        if (storesError) {
            console.error('Failed to load stores for filter:', storesError);
            return;
        }

        setStores((data ?? []) as Array<{ id: string; name: string }>);
    }, []);

    useEffect(() => {
        if (!permLoading && canView) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            loadLogs();
            loadStores();
        }
    }, [permLoading, canView, loadLogs, loadStores]);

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

            <div className="flex-1 overflow-auto p-6">
                {/* Filters */}
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 mb-6">
                    <div className="flex flex-wrap gap-3 items-end">
                        {/* Search */}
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

                        {/* Action Filter */}
                        <div className="min-w-32">
                            <label className="text-xs font-semibold text-gray-500 mb-1 block">Action</label>
                            <CustomSelect
                                value={actionFilter}
                                onChange={(val) => { setActionFilter(val); setPage(1); }}
                                options={AUDIT_ACTION_OPTIONS}
                            />
                        </div>

                        {/* Table Filter */}
                        <div className="min-w-40">
                            <label className="text-xs font-semibold text-gray-500 mb-1 block">Table</label>
                            <CustomSelect
                                value={tableFilter}
                                onChange={(val) => { setTableFilter(val); setPage(1); }}
                                options={AUDIT_TABLE_OPTIONS}
                            />
                        </div>

                        {/* Store Filter */}
                        <div className="min-w-44">
                            <label className="text-xs font-semibold text-gray-500 mb-1 block">Store</label>
                            <CustomSelect
                                value={storeFilter}
                                onChange={(val) => { setStoreFilter(val); setPage(1); }}
                                options={[
                                    { value: '', label: 'All Stores' },
                                    ...stores.map((store) => ({ value: store.id, label: store.name })),
                                ]}
                            />
                        </div>

                        {/* Date Range */}
                        <div className="min-w-36">
                            <label className="text-xs font-semibold text-gray-500 mb-1 block">From</label>
                            <input
                                type="date"
                                min="2020-01-01"
                                max="9999-12-31"
                                value={dateFrom}
                                onChange={(e) => {
                                    let val = e.target.value;
                                    if (val) {
                                        const parts = val.split('-');
                                        if (parts[0] && parts[0].length > 4) {
                                            parts[0] = parts[0].slice(0, 4);
                                            val = parts.join('-');
                                        }
                                    }
                                    setDateFrom(val);
                                    setPage(1);
                                }}
                                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-base min-h-[48px] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                            />
                        </div>
                        <div className="min-w-36">
                            <label className="text-xs font-semibold text-gray-500 mb-1 block">To</label>
                            <input
                                type="date"
                                min="2020-01-01"
                                max="9999-12-31"
                                value={dateTo}
                                onChange={(e) => {
                                    let val = e.target.value;
                                    if (val) {
                                        const parts = val.split('-');
                                        if (parts[0] && parts[0].length > 4) {
                                            parts[0] = parts[0].slice(0, 4);
                                            val = parts.join('-');
                                        }
                                    }
                                    setDateTo(val);
                                    setPage(1);
                                }}
                                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-base min-h-[48px] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                            />
                        </div>

                        {/* Refresh */}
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

                {/* Error */}
                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-4 text-sm">
                        {error}
                    </div>
                )}

                {/* Table */}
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
                    <div className="bg-white rounded-xl border border-[var(--border-color)] shadow-sm overflow-hidden">
                        <div className="overflow-x-auto custom-scrollbar">
                            <table className="w-full text-sm min-w-[800px]">
                                <thead>
                                    <tr className="border-b border-[var(--border-color)] bg-gray-50/50">
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">
                                            <div className="flex items-center gap-1"><Calendar size={14} /> Date / Time</div>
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
                                            <td className="px-4 py-3 text-gray-700 max-w-xs truncate">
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
