'use client';

import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Bell, AlertTriangle, AlertCircle, Store, Package, Beaker, Check } from 'lucide-react';
import Link from 'next/link';
import { useNotifications } from '@/contexts/NotificationContext';
import { useAuth } from '@/contexts/AuthContext';

export default function NotificationBell() {
    const { notifications, unreadCount, markAllRead } = useNotifications();
    const { currentStore, stores } = useAuth();
    const [open, setOpen] = useState(false);
    const [dropdownPos, setDropdownPos] = useState({ top: 0, right: 0 });
    const buttonRef = useRef<HTMLButtonElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);

    // Position the portal dropdown relative to the button
    useEffect(() => {
        if (open && buttonRef.current) {
            const rect = buttonRef.current.getBoundingClientRect();
            setDropdownPos({
                top: rect.bottom + 8,
                right: window.innerWidth - rect.right,
            });
        }
    }, [open]);

    // Close on outside click
    useEffect(() => {
        function handleClick(e: MouseEvent) {
            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(e.target as Node) &&
                buttonRef.current &&
                !buttonRef.current.contains(e.target as Node)
            ) {
                setOpen(false);
            }
        }
        if (open) document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, [open]);

    const criticalCount = notifications.filter(n => n.severity === 'critical').length;
    const lowCount = notifications.filter(n => n.severity === 'low').length;

    return (
        <div className="relative">
            {/* Bell Button */}
            <button
                ref={buttonRef}
                onClick={() => setOpen(!open)}
                className="relative h-14 w-14 min-w-14 bg-[var(--primary)] rounded-xl flex justify-center items-center hover:scale-110 hover:shadow-lg transition-all cursor-pointer"
            >
                <Bell size={20} className={`text-[var(--secondary)] ${unreadCount > 0 ? 'animate-[wiggle_0.5s_ease-in-out]' : ''}`} />
                {unreadCount > 0 && (
                    <span className={`absolute -top-1 -right-1 text-white text-[10px] font-bold rounded-full min-w-5 h-5 flex items-center justify-center px-1 shadow-lg ${
                        criticalCount > 0 ? 'bg-red-500 animate-pulse' : 'bg-amber-500 animate-pulse'
                    }`}>
                        {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                )}
            </button>

            {/* Dropdown rendered in a portal so it escapes any overflow constraints */}
            {open && createPortal(
                <div
                    ref={dropdownRef}
                    style={{ top: dropdownPos.top, right: dropdownPos.right }}
                    className="fixed w-96 bg-white rounded-xl shadow-2xl border border-gray-100 z-[9999] overflow-hidden">
                    {/* Header */}
                    <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-gray-50/50">
                        <div>
                            <h3 className="text-base font-bold text-gray-800">Stock Alerts</h3>
                            <p className="text-xs text-gray-500 mt-0.5">
                                {criticalCount > 0 && (
                                    <span className="text-red-600 font-semibold">{criticalCount} critical</span>
                                )}
                                {criticalCount > 0 && lowCount > 0 && ' · '}
                                {lowCount > 0 && (
                                    <span className="text-amber-600 font-semibold">{lowCount} low</span>
                                )}
                                {notifications.length === 0 && 'All stock levels healthy'}
                            </p>
                        </div>
                        {unreadCount > 0 && (
                            <button
                                onClick={markAllRead}
                                className="flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-[var(--accent)] transition-colors px-2 py-1 rounded-lg hover:bg-gray-100"
                            >
                                <Check size={14} />
                                Mark read
                            </button>
                        )}
                    </div>

                    {/* Body */}
                    <div className="max-h-96 overflow-y-auto">
                        {notifications.length === 0 ? (
                            <div className="px-4 py-10 text-center">
                                <div className="w-12 h-12 bg-green-50 rounded-full flex items-center justify-center mx-auto mb-3">
                                    <span className="w-3 h-3 bg-green-500 rounded-full" />
                                </div>
                                <p className="text-sm font-medium text-gray-700">All Clear</p>
                                <p className="text-xs text-gray-400 mt-1">No stock alerts in this view</p>
                            </div>
                        ) : (
                            notifications.map((n) => {
                                const isCritical = n.severity === 'critical';
                                const isProduct = n.alertType === 'product';
                                const href = isProduct
                                    ? `/${n.storeId}/inventory`
                                    : `/${n.storeId}/ingredients`;
                                const storeName = stores.find((store) => store.id === n.storeId)?.name
                                    ?? currentStore?.name
                                    ?? n.storeId;

                                return (
                                    <Link
                                        key={n.id}
                                        href={href}
                                        onClick={() => setOpen(false)}
                                        className={`flex items-start gap-3 px-4 py-3 hover:bg-gray-50 border-b border-gray-50 last:border-b-0 group transition-colors cursor-pointer ${
                                            isCritical ? 'bg-red-50/30' : ''
                                        }`}
                                    >
                                        <div className="shrink-0 mt-0.5">
                                            {isCritical ? (
                                                <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center">
                                                    <AlertCircle size={18} className="text-red-500" />
                                                </div>
                                            ) : (
                                                <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center">
                                                    <AlertTriangle size={18} className="text-amber-500" />
                                                </div>
                                            )}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2">
                                                <p className="text-sm font-semibold text-gray-800 truncate">
                                                    {n.ingredientName}
                                                </p>
                                                <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                                                    isProduct 
                                                        ? 'bg-blue-50 text-blue-600' 
                                                        : 'bg-purple-50 text-purple-600'
                                                }`}>
                                                    {isProduct ? <Package size={9} /> : <Beaker size={9} />}
                                                    {isProduct ? 'Product' : 'Ingredient'}
                                                </span>
                                            </div>
                                            <p className="text-xs text-gray-500 mt-0.5">
                                                {n.currentStock === 0
                                                    ? <span className="text-red-600 font-bold">⚠ Out of stock</span>
                                                    : <>Stock: <span className="font-semibold text-amber-600">{n.currentStock}</span> / {n.reorderPoint} {n.unit}</>
                                                }
                                            </p>
                                            {storeName && (
                                                <p className="text-[10px] text-gray-400 mt-1 flex items-center gap-1">
                                                    <Store size={10} className="text-gray-300" />
                                                    {storeName}
                                                </p>
                                            )}
                                        </div>
                                    </Link>
                                );
                            })
                        )}
                    </div>
                </div>
                , document.body)}
        </div>
    );
}
