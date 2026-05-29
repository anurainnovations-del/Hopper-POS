'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { useAuth } from '@/contexts/AuthContext';
import { isAdminRole } from '@hopper/types';
import { Mail, Lock, Eye, EyeOff } from 'lucide-react';
import { supabase } from '@/utils/supabase/client';

export default function LoginPage() {
    const [credentials, setCredentials] = useState({ email: '', password: '' });
    const [rememberMe, setRememberMe] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [isVerified, setIsVerified] = useState<boolean | null>(null);
    const [showPassword, setShowPassword] = useState(false);

    const router = useRouter();
    const { login, logout, isAuthenticated, loading, profile, currentStore } = useAuth();

    /* ===============================
       REDIRECT GUARD
    =============================== */
    useEffect(() => {
        if (!loading && isAuthenticated && profile?.role && isVerified === true) {
            if (isAdminRole(profile.role)) {
                router.push('/admin/analytics');
            } else if (currentStore) {
                router.push(`/${currentStore.id}/dashboard`);
            }
        }
    }, [loading, isAuthenticated, profile, currentStore, isVerified, router]);

    /* ===============================
       LOGIN HANDLER
    =============================== */
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError('');
        setIsVerified(null);

        if (!credentials.email || !credentials.password) {
            setError('Please enter both email and password');
            setIsLoading(false);
            return;
        }

        const result = await login(credentials.email, credentials.password);

        if (result.error) {
            setError(result.error);
            setIsLoading(false);
            return;
        }

        /* ===============================
           STAFF VERIFICATION CHECK
        =============================== */
        const {
            data: { user }
        } = await supabase.auth.getUser();

        const { data: verification, error: verifError } = await supabase
            .from('staffs')
            .select('is_verified')
            .eq('staff_id', user?.id)
            .maybeSingle();

        let verified = true; // default = true

        if (
            !verifError &&
            verification?.is_verified !== null &&
            verification?.is_verified !== undefined
        ) {
            verified = verification.is_verified;
        }

        setIsVerified(verified);

        // 🚫 HARD BLOCK
        if (!verified) {
            setError('Your account is not yet verified. Please contact the administrator.');
            setIsLoading(false);
            await logout();
            return;
        }

        // ✅ Redirect handled by useEffect
    };

    /* ===============================
       LOADING STATES
    =============================== */
    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="w-10 h-10 border-4 border-black border-t-transparent rounded-full animate-spin"></div>
            </div>
        );
    }

    if (
        isAuthenticated &&
        profile?.role &&
        isVerified === true &&
        (isAdminRole(profile.role) || currentStore)
    ) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="w-10 h-10 border-4 border-black border-t-transparent rounded-full animate-spin"></div>
            </div>
        );
    }

    /* ===============================
       LOGIN FORM
    =============================== */
    return (
        <div className="min-h-screen flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-slate-50">
            <div className="w-full max-w-md">
                {/* Logo Banner */}
                <div className="text-center mb-8 pos-fade-in-up">
                    <div className="relative w-full h-24 mx-auto mb-2">
                        <Image 
                            src="/banner.svg" 
                            fill 
                            priority 
                            alt="Hopper Logo Banner" 
                            className="object-contain" 
                        />
                    </div>
                    <p className="text-gray-400 text-xs mt-2 uppercase tracking-wider font-semibold">
                        Store Dashboard
                    </p>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Email */}
                    <div className="relative pos-fade-in-up pos-stagger-1">
                        <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                        <input
                            type="email"
                            value={credentials.email}
                            onChange={(e) => {
                                setCredentials(prev => ({ ...prev, email: e.target.value }));
                                if (error) setError('');
                            }}
                            className="w-full pl-12 pr-4 py-4 bg-white border border-gray-200 rounded-xl text-base font-medium text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-black/5 focus:border-gray-400 shadow-sm transition-all"
                            placeholder="Email address"
                            disabled={isLoading}
                            autoComplete="email"
                        />
                    </div>

                    {/* Password */}
                    <div className="relative pos-fade-in-up pos-stagger-2">
                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                        <input
                            type={showPassword ? 'text' : 'password'}
                            value={credentials.password}
                            onChange={(e) => {
                                setCredentials(prev => ({ ...prev, password: e.target.value }));
                                if (error) setError('');
                            }}
                            className="w-full pl-12 pr-12 py-4 bg-white border border-gray-200 rounded-xl text-base font-medium text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-black/5 focus:border-gray-400 shadow-sm transition-all"
                            placeholder="Password"
                            disabled={isLoading}
                            autoComplete="current-password"
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                            tabIndex={-1}
                        >
                            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                    </div>

                    {/* Remember Me + Forgot Password */}
                    <div className="flex items-center justify-between px-1">
                        <label className="flex items-center cursor-pointer group">
                            <input
                                type="checkbox"
                                checked={rememberMe}
                                onChange={(e) => setRememberMe(e.target.checked)}
                                className="w-4 h-4 rounded border-gray-300 text-black focus:ring-black accent-black"
                            />
                            <span className="ml-2 text-gray-600 text-sm font-medium group-hover:text-gray-900 transition-colors">
                                Remember me
                            </span>
                        </label>
                        <Link
                            href="/forgot-password"
                            className="text-gray-500 text-sm font-medium hover:text-gray-900 transition-colors"
                        >
                            Forgot password?
                        </Link>
                    </div>

                    {/* Error */}
                    {error && (
                        <div className="bg-red-50 text-red-600 rounded-xl p-3 text-center border border-red-100 pos-fade-in-up">
                            <span className="text-sm font-medium">{error}</span>
                        </div>
                    )}

                    {/* Login Button */}
                    <button
                        type="submit"
                        disabled={isLoading}
                        className={`w-full py-4 rounded-xl font-bold text-lg transition-all shadow-lg pos-fade-in-up pos-stagger-4 active:scale-[0.97] ${isLoading
                            ? 'bg-gray-300 text-gray-500 cursor-not-allowed shadow-none'
                            : 'bg-[var(--accent)] text-white hover:bg-[var(--accent-dark)]'
                            }`}
                    >
                        {isLoading ? 'Signing in…' : 'Sign In'}
                    </button>

                    <p className="text-center text-gray-400 text-xs pt-4">
                        Hopper POS – Store Dashboard v1.0
                    </p>
                </form>
            </div>
        </div>
    );
}
