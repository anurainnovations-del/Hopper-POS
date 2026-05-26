'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { usePermission, PagePermissions } from '@/contexts/PermissionContext';
import { updateStore } from '@/services/storeService';
import {
    Settings,
    Store as StoreIcon,
    Save,
    Loader2,
    XCircle,
    CheckCircle,
    AlertTriangle,
    ImageIcon,
    MapPin,
} from 'lucide-react';

function Toast({ type, message, onClose }: { type: 'success' | 'error'; message: string; onClose: () => void }) {
    useEffect(() => {
        const t = setTimeout(onClose, 3500);
        return () => clearTimeout(t);
    }, [onClose]);

    return (
        <div className={`fixed top-6 left-1/2 -translate-x-1/2 z-[200] flex items-center gap-3 px-5 py-3 rounded-xl shadow-2xl border pos-toast-in ${type === 'success'
            ? 'bg-green-50 border-green-200 text-green-800'
            : 'bg-red-50 border-red-200 text-red-800'
            }`}>
            {type === 'success' ? <CheckCircle size={18} /> : <AlertTriangle size={18} />}
            <span className="text-sm font-medium">{message}</span>
        </div>
    );
}

export default function SettingsPage() {
    const { currentStore, profile, updateCurrentStore } = useAuth();
    const { hasPermission, loading: permissionLoading } = usePermission();

    const canViewSettings = hasPermission('view', PagePermissions.SETTINGS);
    const canEditSettings = hasPermission('edit', PagePermissions.SETTINGS);

    // Store form
    const [storeName, setStoreName] = useState('');
    const [storeAddress, setStoreAddress] = useState('');
    const [storeImageUrl, setStoreImageUrl] = useState('');
    const [storeSaving, setStoreSaving] = useState(false);
    const [storeChanged, setStoreChanged] = useState(false);

    // Profile form
    const [fullName, setFullName] = useState('');
    const [phone, setPhone] = useState('');
    const [profileChanged, setProfileChanged] = useState(false);

    // Toast
    const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

    // Initialize store form
    const resetStoreForm = useCallback(() => {
        if (currentStore) {
            setStoreName(currentStore.name || '');
            setStoreAddress(currentStore.address || '');
            setStoreImageUrl(currentStore.image_url || '');
            setStoreChanged(false);
        }
    }, [currentStore]);

    // Initialize profile form
    const resetProfileForm = useCallback(() => {
        if (profile) {
            setFullName(profile.full_name || '');
            setPhone(profile.phone || '');
            setProfileChanged(false);
        }
    }, [profile]);

    useEffect(() => { resetStoreForm(); }, [resetStoreForm]);
    useEffect(() => { resetProfileForm(); }, [resetProfileForm]);

    // Track changes
    useEffect(() => {
        if (!currentStore) return;
        const changed = storeName !== (currentStore.name || '') ||
            storeAddress !== (currentStore.address || '') ||
            storeImageUrl !== (currentStore.image_url || '');
        setStoreChanged(changed);
    }, [storeName, storeAddress, storeImageUrl, currentStore]);

    useEffect(() => {
        if (!profile) return;
        const changed = fullName !== (profile.full_name || '') ||
            phone !== (profile.phone || '');
        setProfileChanged(changed);
    }, [fullName, phone, profile]);

    // Unsaved changes warning
    useEffect(() => {
        const hasUnsaved = storeChanged || profileChanged;
        const handler = (e: BeforeUnloadEvent) => {
            if (hasUnsaved) {
                e.preventDefault();
            }
        };
        window.addEventListener('beforeunload', handler);
        return () => window.removeEventListener('beforeunload', handler);
    }, [storeChanged, profileChanged]);

    // Save store
    const handleSaveStore = async () => {
        if (!currentStore) return;
        setStoreSaving(true);
        try {
            const result = await updateStore(currentStore.id, {
                name: storeName.trim(),
                address: storeAddress.trim(),
                image_url: storeImageUrl.trim() || undefined,
            });
            if (result.success) {
                updateCurrentStore(result.data);
                setToast({ type: 'success', message: 'Store settings saved!' });
            } else {
                setToast({ type: 'error', message: result.error || 'Failed to save store settings' });
            }
        } catch {
            setToast({ type: 'error', message: 'An unexpected error occurred' });
        } finally {
            setStoreSaving(false);
        }
    };

    // Loading / permissions
    if (permissionLoading) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="w-8 h-8 border-4 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }
    

    if (!canViewSettings) {
        return (
            <div className="flex flex-col items-center justify-center h-full text-center">
                <XCircle size={48} className="text-red-400 mb-3" />
                <h2 className="text-lg font-bold text-gray-900">Access denied</h2>
                <p className="text-sm text-gray-500">
                    You don&apos;t have permission to view settings.
                </p>
            </div>
        );
    }

    return (
        <div className="max-w-3xl mx-auto">
            {/* Toast */}
            {toast && <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />}

            {/* Header */}
            <header className="mb-8 pos-fade-in-up">
                <div className="flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 rounded-xl bg-[var(--accent)]/10 flex items-center justify-center">
                        <Settings size={20} className="text-[var(--accent)]" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Store Settings</h1>
                        <p className="text-gray-500 text-sm">Manage your store</p>
                    </div>
                </div>
            </header>

            <div className="space-y-8">
                {/* ── Store Settings ── */}
                {canViewSettings && currentStore && (
                    <section className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden pos-fade-in-up pos-stagger-1">
                        <div className="px-6 py-5 border-b border-gray-100 flex items-center gap-3">
                            <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center">
                                <StoreIcon size={18} className="text-blue-600" />
                            </div>
                            <div>
                                <h2 className="text-lg font-bold text-gray-900">Store Profile</h2>
                                <p className="text-xs text-gray-500">Edit your store&apos;s public information</p>
                            </div>
                        </div>

                        <div className="p-6 space-y-5">
                            {/* Store Name */}
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
                                    Store Name
                                </label>
                                <div className="relative">
                                    <StoreIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                                    <input
                                        type="text"
                                        value={storeName}
                                        onChange={(e) => setStoreName(e.target.value)}
                                        disabled={!canEditSettings}
                                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 text-sm font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[var(--accent)] transition-all disabled:bg-gray-50 disabled:text-gray-500"
                                        placeholder="Enter store name"
                                    />
                                </div>
                            </div>

                            {/* Store Address */}
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
                                    Address
                                </label>
                                <div className="relative">
                                    <MapPin className="absolute left-3 top-3 text-gray-400" size={16} />
                                    <textarea
                                        value={storeAddress}
                                        onChange={(e) => setStoreAddress(e.target.value)}
                                        disabled={!canEditSettings}
                                        rows={2}
                                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 text-sm font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[var(--accent)] transition-all resize-none disabled:bg-gray-50 disabled:text-gray-500"
                                        placeholder="Enter store address"
                                    />
                                </div>
                            </div>

                            {/* Store Image URL */}
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
                                    Image URL
                                </label>
                                <div className="relative">
                                    <ImageIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                                    <input
                                        type="url"
                                        value={storeImageUrl}
                                        onChange={(e) => setStoreImageUrl(e.target.value)}
                                        disabled={!canEditSettings}
                                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 text-sm font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[var(--accent)] transition-all disabled:bg-gray-50 disabled:text-gray-500"
                                        placeholder="https://example.com/store-image.jpg"
                                    />
                                </div>
                            </div>

                            {/* Save Button */}
                            {canEditSettings && (
                                <div className="flex items-center justify-between pt-2">
                                    <button
                                        onClick={resetStoreForm}
                                        disabled={!storeChanged || storeSaving}
                                        className="text-sm text-gray-500 hover:text-gray-700 font-medium disabled:opacity-30 transition-all"
                                    >
                                        Discard Changes
                                    </button>
                                    <button
                                        onClick={handleSaveStore}
                                        disabled={!storeChanged || storeSaving || !storeName.trim()}
                                        className="flex items-center gap-2 px-5 py-2.5 bg-[var(--accent)] text-white text-sm font-bold rounded-xl hover:bg-black transition-all shadow-lg shadow-[var(--accent)]/20 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        {storeSaving ? (
                                            <><Loader2 size={16} className="animate-spin" /> Saving...</>
                                        ) : (
                                            <><Save size={16} /> Save Store Settings</>
                                        )}
                                    </button>
                                </div>
                            )}
                        </div>
                    </section>
                )}
            </div>
        </div>
    );
}
