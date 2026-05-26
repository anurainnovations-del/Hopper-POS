'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { canAccessPOS, isAdminRole } from '@hopper/types';

export default function Home() {
  const { isAuthenticated, loading, profile, currentStore } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      if (isAuthenticated) {
        // Check if user has access to POS
        if (profile?.role && canAccessPOS(profile.role)) {
          if (isAdminRole(profile.role)) {
            router.push('/admin/management');
          } else if (currentStore) {
            router.push(`/${currentStore.id}/dashboard`);
          }
        } else {
          // Authenticated but no access (e.g. customer)
          // For now, redirect to login which handles "Access Denied" view
          router.push('/login');
        }
      } else {
        router.push('/login');
      }
    }
  }, [loading, isAuthenticated, profile, currentStore, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--background)]">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-4 border-[var(--accent)] border-t-transparent rounded-full animate-spin"></div>
        <p className="text-[var(--secondary)]">Loading...</p>

        {!loading && isAuthenticated && !currentStore && (
          <div className="mt-4 text-center">
            <p className="text-red-500 font-semibold">No associated stores found used by this account.</p>
            <button
              onClick={() => router.push('/login')}
              className="mt-2 text-sm text-[var(--accent)] hover:underline"
            >
              Back to Login
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
