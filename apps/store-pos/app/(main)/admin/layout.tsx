'use client';

import { useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { isAdminRole } from '@hopper/types';

import DrawerProvider from '@/components/DrawerProvider';
import TopBar from '@/components/TopBar';

export default function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const { profile, loading, isAuthenticated } = useAuth();
    const router = useRouter();

    const isAuthorized = useMemo(() => {
        if (loading) return false;
        if (!isAuthenticated || !profile) return false;
        return isAdminRole(profile.role);
    }, [loading, isAuthenticated, profile]);

    useEffect(() => {
        if (!loading) {
            if (!isAuthenticated || !profile) {
                router.push('/login');
            } else if (!isAdminRole(profile.role)) {
                router.push('/');
            }
        }
    }, [loading, isAuthenticated, profile, router]);

    if (loading || !isAuthorized) {
        return (
            <div className="flex h-screen w-full items-center justify-center">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-red-600" />
            </div>
        );
    }

    return (
        <DrawerProvider>
            <div className="flex flex-col h-screen">
                <TopBar />
                <div className="flex flex-1 overflow-hidden relative">
                    <main className="flex-1 overflow-y-auto overflow-x-hidden p-4 md:p-6 custom-scrollbar bg-[var(--background)]">
                        {children}
                    </main>
                </div>
            </div>
        </DrawerProvider>
    );
}
