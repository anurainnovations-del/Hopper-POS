'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { Session } from '@supabase/supabase-js';
import { isAdminRole } from '@hopper/types';
import type { Profile, Store } from '@hopper/types';
import { supabase } from '@/utils/supabase/client';
import { logAudit } from '@/services/auditService';
import { AUDIT_ACTIONS, AUDIT_TABLES } from '@/constants/audit';

interface AuthContextType {
    session: Session | null;
    profile: Profile | null;
    stores: Store[];
    currentStore: Store | null;
    loading: boolean;
    isAuthenticated: boolean;
    login: (email: string, password: string) => Promise<{ error: string | null }>;
    logout: () => Promise<void>;
    setCurrentStore: (store: Store) => void;
    updateCurrentStore: (updated: Store) => void;
    updateProfile: (updated: Profile) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [session, setSession] = useState<Session | null>(null);
    const [profile, setProfile] = useState<Profile | null>(null);
    const [stores, setStores] = useState<Store[]>([]);
    const [currentStore, setCurrentStoreState] = useState<Store | null>(null);
    const [authLoading, setAuthLoading] = useState(true);
    const [dataLoading, setDataLoading] = useState(false);

    const persistStore = (store: Store, userId: string) => {
        localStorage.setItem(`lastStoreId_${userId}`, store.id);
    };

    const setCurrentStore = (store: Store) => {
        setCurrentStoreState(store);
        if (session?.user?.id) {
            persistStore(store, session.user.id);
        }
    };

    const getAssignedStoreId = async (userId: string): Promise<string | null> => {
        const { data, error } = await supabase
            .from('staffs')
            .select('store_id')
            .eq('staff_id', userId)
            .maybeSingle();

        if (error) {
            console.error('Failed to resolve assigned store for auth audit log:', error);
            return null;
        }

        return data?.store_id ?? null;
    };

    // 1. Auth Listener
    useEffect(() => {
        const { data: { subscription } } = supabase.auth.onAuthStateChange(
            async (_event, session) => {
                setSession(session);
                setAuthLoading(false);
            }
        );

        return () => subscription.unsubscribe();
    }, []);

    // 2. Load Profile & Stores when session exists
    useEffect(() => {
        if (!session?.user?.id) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setProfile(null);
            setStores([]);
            setCurrentStoreState(null);
            return;
        }

        const loadData = async () => {
            setDataLoading(true);

            // Load Profile
            const { data: profileData, error: profileError } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', session.user.id)
                .single();

            if (profileError) {
                console.error('Profile error:', profileError);
                setProfile(null);
            } else {
                setProfile(profileData);

                const isAdmin = isAdminRole(profileData.role);

                let stores: Store[] = [];

                if (isAdmin) {
                    const { data } = await supabase
                        .from('stores')
                        .select('*')
                        .order('name');

                    stores = data ?? [];
                } else {
                    const { data } = await supabase
                        .from('staffs')
                        .select('stores(*)')
                        .eq('staff_id', profileData.id)
                        .single();

                    // staff → exactly one store
                    const staffRecord = data as { stores: Store } | null;
                    stores = staffRecord?.stores ? [staffRecord.stores] : [];
                }

                setStores(stores);
                setCurrentStoreState(prev => {
                    if (prev) return prev;
                    const savedId = localStorage.getItem(`lastStoreId_${session.user.id}`);
                    const saved = savedId ? stores.find(s => s.id === savedId) : null;
                    const resolved = saved ?? stores[0] ?? null;
                    if (resolved) persistStore(resolved, session.user.id);
                    return resolved;
                });

            }

            setDataLoading(false);
        };

        loadData();
    }, [session?.user?.id]);

    const login = async (email: string, password: string) => {
        const { error, data } = await supabase.auth.signInWithPassword({ email, password });
        if (!error && data.user) {
            const assignedStoreId = await getAssignedStoreId(data.user.id);
            await logAudit({
                action: AUDIT_ACTIONS.LOGIN,
                table_name: AUDIT_TABLES.PROFILES,
                record_id: data.user.id,
                user_id: data.user.id,
                store_id: assignedStoreId ?? undefined,
                description: 'User logged in',
            });
        }
        return { error: error?.message || null };
    };

    const logout = async () => {
        const userId = session?.user?.id;
        if (userId) {
            const assignedStoreId = await getAssignedStoreId(userId);
            await logAudit({
                action: AUDIT_ACTIONS.LOGOUT,
                table_name: AUDIT_TABLES.PROFILES,
                record_id: userId,
                user_id: userId,
                store_id: assignedStoreId ?? undefined,
                description: 'User logged out',
            });
        }
        await supabase.auth.signOut();
    };

    const updateCurrentStore = (updated: Store) => {
        setCurrentStoreState(updated);
        if (session?.user?.id) persistStore(updated, session.user.id);
        setStores(prev => prev.map(s => s.id === updated.id ? updated : s));
    };

    const updateProfile = (updated: Profile) => {
        setProfile(updated);
    };

    // Loading is true if:
    // 1. Auth is still loading, OR
    // 2. We have a session but profile hasn't loaded yet (dataLoading OR no profile yet)
    const loading = authLoading || (!!session?.user && (dataLoading || !profile));

    const value: AuthContextType = {
        session,
        profile,
        stores,
        currentStore,
        loading,
        isAuthenticated: !!session?.user,
        login,
        logout,
        setCurrentStore,
        updateCurrentStore,
        updateProfile,
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}