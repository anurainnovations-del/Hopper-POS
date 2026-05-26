'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/utils/supabase/client';
import { checkID, getStaffInfo, deleteNewStaff, completeStaffRegistration } from "./controller/signup"; 
import { Mail, Lock, User, Phone, ArrowLeft, CheckCircle, Loader2, AlertCircle } from 'lucide-react';

export default function SignupPage() {
    const params = useParams();
    const invitationId = params.userId as string;
    
    const [form, setForm] = useState({ 
        fullName: '', 
        email: '', 
        phone: '', 
        password: '', 
        confirmPassword: '' 
    });
    const [storeId, setStoreId] = useState<string>('');
    const [role, setRole] = useState<string>('STAFF');
    const [isLoading, setIsLoading] = useState(false);
    const [isVerifying, setIsVerifying] = useState(true);
    const [isValidInvitation, setIsValidInvitation] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);

    useEffect(() => {
        async function verifyInvitation() {
            if (!invitationId) {
                setIsVerifying(false);
                return;
            }

            // 1. Check if invitation exists and is not expired
            const exists = await checkID(invitationId);
            
            if (exists.success && exists.data) {
                setIsValidInvitation(true);
                
                // 2. Pre-fill form with invitation details
                const info = await getStaffInfo(invitationId);
                if (info.success && info.data) {
                    setForm(prev => ({
                        ...prev,
                        fullName: info.data?.full_name || '',
                        email: info.data?.email || '',
                        phone: info.data?.phone || ''
                    }));
                    setStoreId(info.data?.store_id || '');
                    setRole(info?.data?.role || "STAFF");
                }
            } else {
                setIsValidInvitation(false);
            }
            
            setIsVerifying(false);
        }

        verifyInvitation();
    }, [invitationId]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (form.password !== form.confirmPassword) {
            setError('Passwords do not match');
            return;
        }

        if (form.password.length < 6) {
            setError('Password must be at least 6 characters');
            return;
        }

        if (!storeId) {
            setError('Invalid invitation: no store associated. Please contact your manager.');
            return;
        }

        setIsLoading(true);

        try {
            // Step 1: Create Supabase Auth user
            // signUp() returns the new user directly in data.user — no need for a
            // separate getUser() call, which would fail if email confirmation is enabled.
            const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
                email: form.email,
                password: form.password,
                options: {
                    data: {
                        full_name: form.fullName,
                        phone: form.phone,
                    },
                },
            });

            if (signUpError) throw signUpError;

            const user = signUpData?.user;
            if (!user) {
                throw new Error('Failed to create authentication account. The email may already be registered.');
            }

            // Step 2: Create the profile and staff records in the database.
            // This sets is_verified = false, requiring admin approval.
            const registrationResult = await completeStaffRegistration({
                auth_user_id: user.id,
                full_name: form.fullName,
                phone: form.phone,
                store_id: storeId,
                role: role
            });

            if (!registrationResult.success) {
                // If profile/staff creation fails, we still want to clean up the invitation
                // so the manager can re-invite. The auth user will need to be manually removed
                // from the Supabase dashboard if this happens.
                throw new Error(registrationResult.error || 'Failed to complete registration');
            }

            // Step 3: Delete the invitation so it cannot be reused
            await deleteNewStaff(invitationId);

            setSuccess(true);
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : 'Registration failed. Please try again.';
            setError(message);
        } finally {
            setIsLoading(false);
        }
    };

    // --- RENDER STATES ---

    if (isVerifying) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[var(--accent)]">
                <div className="text-center">
                    <Loader2 className="text-white animate-spin mx-auto mb-4" size={40} />
                    <p className="text-white/70">Verifying invitation...</p>
                </div>
            </div>
        );
    }

    if (!isValidInvitation) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[var(--accent)] px-4">
                <div className="bg-white rounded-2xl p-8 max-w-md w-full text-center shadow-xl">
                    <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <AlertCircle className="text-red-600" size={32} />
                    </div>
                    <h2 className="text-2xl font-bold text-gray-900 mb-2">Invalid Invitation</h2>
                    <p className="text-gray-600 mb-6">
                        This invitation link is invalid, expired, or has already been used.
                        Please contact your store manager for a new invitation.
                    </p>
                    <Link
                        href="/login"
                        className="inline-block w-full py-3 bg-[#2C2C2C] text-white font-semibold rounded-lg hover:bg-black transition-colors"
                    >
                        Go to Login
                    </Link>
                </div>
            </div>
        );
    }

    if (success) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[var(--accent)] px-4">
                <div className="bg-white rounded-2xl p-8 max-w-md w-full text-center shadow-xl">
                    <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <CheckCircle className="text-green-600" size={32} />
                    </div>
                    <h2 className="text-2xl font-bold text-gray-900 mb-2">Registration Complete!</h2>
                    <p className="text-gray-600 mb-2">
                        Your account has been created successfully.
                    </p>
                    <p className="text-sm text-gray-500 mb-6">
                        Kindly verify your email by checking your inbox.
                        Your account is awaiting admin approval before you can access the system.
                        You can then login once you've verified your email and approved by the admin.
                    </p>
                    <Link
                        href="/login"
                        className="inline-block w-full py-3 bg-[#2C2C2C] text-white font-semibold rounded-lg hover:bg-black transition-colors"
                    >
                        Go to Login
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen flex items-center justify-center py-12 px-4 bg-[var(--accent)]">
            <div className="w-full max-w-md">
                <Link
                    href="/login"
                    className="inline-flex items-center gap-2 text-white/80 hover:text-white mb-6 text-sm font-medium transition-colors"
                >
                    <ArrowLeft size={16} />
                    Back to Login
                </Link>

                <div className="text-center mb-8">
                    <h1 className="text-white text-2xl font-bold">Complete Your Registration</h1>
                    <p className="text-white/70 text-sm mt-1">
                        Welcome, {form.fullName}! Set your password to get started.
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-6 shadow-xl space-y-4">
                    {/* Full Name - Read Only */}
                    <div>
                        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                            Full Name
                        </label>
                        <div className="relative">
                            <User className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                            <input
                                type="text"
                                readOnly
                                value={form.fullName}
                                className="w-full pl-10 pr-4 py-3 bg-gray-100 border border-gray-200 rounded-lg text-sm text-gray-500 cursor-not-allowed"
                            />
                        </div>
                    </div>

                    {/* Email - Read Only */}
                    <div>
                        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                            Email Address
                        </label>
                        <div className="relative">
                            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                            <input
                                type="email"
                                readOnly
                                value={form.email}
                                className="w-full pl-10 pr-4 py-3 bg-gray-100 border border-gray-200 rounded-lg text-sm text-gray-500 cursor-not-allowed"
                            />
                        </div>
                    </div>

                    {/* Phone - Editable */}
                    <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                        Phone Number
                    </label>
                    <div className="relative">
                        <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                        <input
                        type="tel"
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                        placeholder="Enter phone number"
                        />
                    </div>
                    </div>
                    
                    {/* Password */}
                    <div>
                        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                            Create Password
                        </label>
                        <div className="relative">
                            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                            <input
                                type="password"
                                required
                                minLength={6}
                                value={form.password}
                                onChange={(e) => setForm({ ...form, password: e.target.value })}
                                className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                                placeholder="Minimum 6 characters"
                            />
                        </div>
                    </div>

                    {/* Confirm Password */}
                    <div>
                        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                            Confirm Password
                        </label>
                        <div className="relative">
                            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                            <input
                                type="password"
                                required
                                minLength={6}
                                value={form.confirmPassword}
                                onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                                className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                                placeholder="Re-enter your password"
                            />
                        </div>
                    </div>

                    {error && (
                        <div className="p-3 bg-red-50 text-red-700 text-sm rounded-lg border border-red-100 flex items-start gap-2">
                            <AlertCircle size={16} className="mt-0.5 shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={isLoading}
                        className="w-full py-3 rounded-lg font-bold text-base bg-[#2C2C2C] text-white hover:bg-black transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {isLoading ? (
                            <span className="flex items-center justify-center gap-2">
                                <Loader2 className="animate-spin" size={18} />
                                Creating Account...
                            </span>
                        ) : (
                            'Complete Registration'
                        )}
                    </button>

                    <div className="mt-4 p-3 bg-blue-50 border border-blue-100 rounded-lg">
                        <p className="text-xs text-blue-800">
                            <strong>Note:</strong> After registration, your account will be reviewed by an admin
                            before you can access the system.
                        </p>
                    </div>
                </form>
            </div>
        </div>
    );
}