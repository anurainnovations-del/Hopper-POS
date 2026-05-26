'use client';

import { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import DrawerProvider from '@/components/DrawerProvider';
import TopBar from '@/components/TopBar';
import NewOrderToast from '@/components/NewOrderToast';
import { CartProvider } from './store/context/CartContext';
import DesktopOrderPanel from './store/components/DesktopOrderPanel';
import MobileFloatingCart from './store/components/MobileFloatingCart';
import MobileOrderOverlay from './store/components/MobileOrderOverlay';

export default function DashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const { isAuthenticated, loading } = useAuth();
    const router = useRouter();
    const pathname = usePathname();
    const [showMobileOrder, setShowMobileOrder] = useState(false);

    // Check if we're on a store page
    const isStorePage = pathname?.includes('/store');

    useEffect(() => {
        if (!loading && !isAuthenticated) {
            router.push('/login');
        }
    }, [loading, isAuthenticated, router]);

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[var(--background)]">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-12 h-12 border-4 border-[var(--accent)] border-t-transparent rounded-full animate-spin"></div>
                    <p className="text-[var(--secondary)]">Loading...</p>
                </div>
            </div>
        );
    }

    if (!isAuthenticated) {
        return null;
    }

    return (
        <CartProvider>
            <DrawerProvider>
                <div className="flex flex-col h-screen">
                    <TopBar />
                    <NewOrderToast />
                    <div className="flex flex-1 overflow-hidden relative">
                        <main className={`flex-1 overflow-y-auto overflow-x-hidden p-4 md:p-6 custom-scrollbar transition-all duration-300 bg-[var(--background)] ${isStorePage ? 'xl:mr-[360px]' : ''}`}>
                            {children}
                        </main>
                        {isStorePage && (
                            <>
                                <DesktopOrderPanel />
                                <MobileFloatingCart onOpen={() => setShowMobileOrder(true)} />
                                <MobileOrderOverlay
                                    isOpen={showMobileOrder}
                                    onClose={() => setShowMobileOrder(false)}
                                />
                            </>
                        )}
                    </div>
                </div>
            </DrawerProvider>
        </CartProvider>
    );
}
