'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { usePermission, PagePermissions } from '@/contexts/PermissionContext';
import { updateMyProfile } from '@/services/profileService';
import {
    Settings,
    User,
    Save,
    Loader2,
    XCircle,
    CheckCircle,
    AlertTriangle,
    Phone,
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

export default function ProfilePage() {
    const { profile, updateProfile } = useAuth();
    const { hasPermission, loading: permissionLoading } = usePermission();

    const canViewProfile = hasPermission('view', PagePermissions.PROFILE);
    const canEditProfile = hasPermission('edit', PagePermissions.PROFILE);

    // Profile form
    const [fullName, setFullName] = useState('');
    const [phone, setPhone] = useState('');
    const [profileSaving, setProfileSaving] = useState(false);
    const [profileChanged, setProfileChanged] = useState(false);

    // Toast
    const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

    // Initialize profile form
    const resetProfileForm = useCallback(() => {
        if (profile) {
            setFullName(profile.full_name || '');
            setPhone(profile.phone || '');
            setProfileChanged(false);
        }
    }, [profile]);

    useEffect(() => { resetProfileForm(); }, [resetProfileForm]);

    // Save profile
    const handleSaveProfile = async () => {
        setProfileSaving(true);
        try {
            const result = await updateMyProfile({
                full_name: fullName.trim(),
                phone: phone.trim() || undefined,
            });
            if (result.success) {
                updateProfile(result.data);
                setToast({ type: 'success', message: 'Profile updated!' });
            } else {
                setToast({ type: 'error', message: result.error || 'Failed to update profile' });
            }
        } catch {
            setToast({ type: 'error', message: 'An unexpected error occurred' });
        } finally {
            setProfileSaving(false);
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

    if (!canViewProfile) {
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
                        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Profile Settings</h1>
                        <p className="text-gray-500 text-sm">Manage your profile</p>
                    </div>
                </div>
            </header>

            <div className="space-y-8">
                {/* ── Profile Settings ── */}
                {canViewProfile && profile && (
                    <section className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden pos-fade-in-up pos-stagger-2">
                        <div className="px-6 py-5 border-b border-gray-100 flex items-center gap-3">
                            <div className="w-9 h-9 rounded-lg bg-purple-50 flex items-center justify-center">
                                <User size={18} className="text-purple-600" />
                            </div>
                            <div>
                                <h2 className="text-lg font-bold text-gray-900">Your Profile</h2>
                                <p className="text-xs text-gray-500">Edit your personal information</p>
                            </div>
                        </div>

                        <div className="p-6 space-y-5">
                            {/* Full Name */}
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
                                    Full Name
                                </label>
                                <div className="relative">
                                    <User className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                                    <input
                                        type="text"
                                        value={fullName}
                                        onChange={(e) => {
                                            setFullName(e.target.value);
                                            setProfileChanged(true);
                                        }}
                                        disabled={!canEditProfile}
                                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 text-sm font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[var(--accent)] transition-all disabled:bg-gray-50 disabled:text-gray-500"
                                        placeholder="Enter your full name"
                                    />
                                </div>
                            </div>

                            {/* Phone */}
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
                                    Phone Number
                                </label>
                                <div className="relative">
                                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                                    <input
                                        type="tel"
                                        value={phone}
                                        onChange={(e) => {
                                            setPhone(e.target.value);
                                            setProfileChanged(true);
                                        }}
                                        disabled={!canEditProfile}
                                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 text-sm font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[var(--accent)] transition-all disabled:bg-gray-50 disabled:text-gray-500"
                                        placeholder="+63 9XX XXX XXXX"
                                    />
                                </div>
                            </div>

                            {/* Role (read-only) */}
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
                                    Role
                                </label>
                                <div className="px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 text-sm font-medium text-gray-500 capitalize">
                                    {profile.role?.replace('_', ' ').toLowerCase()}
                                </div>
                            </div>

                            {/* Save Button */}
                            {canEditProfile && (
                                <div className="flex items-center justify-between pt-2">
                                    <button
                                        onClick={resetProfileForm}
                                        disabled={!profileChanged || profileSaving}
                                        className="text-sm text-gray-500 hover:text-gray-700 font-medium disabled:opacity-30 transition-all"
                                    >
                                        Discard Changes
                                    </button>
                                    <button
                                        onClick={handleSaveProfile}
                                        disabled={!profileChanged || profileSaving || !fullName.trim()}
                                        className="flex items-center gap-2 px-5 py-2.5 bg-[var(--accent)] text-white text-sm font-bold rounded-xl hover:bg-black transition-all shadow-lg shadow-[var(--accent)]/20 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        {profileSaving ? (
                                            <><Loader2 size={16} className="animate-spin" /> Saving...</>
                                        ) : (
                                            <><Save size={16} /> Save Profile</>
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
