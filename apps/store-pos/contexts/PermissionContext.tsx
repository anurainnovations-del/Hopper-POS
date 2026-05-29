'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { supabase } from '@/utils/supabase/client';
import type { SupabaseClient } from '@supabase/supabase-js';
import { handleError, type ApiResult } from '@hopper/api';

export enum PagePermissions {
  DASHBOARD = "DASHBOARD",
  STORE_POS = "STORE_POS",
  INVENTORY = "INVENTORY",
  ORDERS = "ORDERS",
  SETTINGS = "SETTINGS",
  STORES = "STORES",
  PRODUCTS = "PRODUCTS",
  MANAGEMENT = "MANAGEMENT",
  STORE_STAFF = "STORE_STAFF",
  ROLE_MANAGEMENT = "ROLE_MANAGEMENT",
  PROFILE = "PROFILE",
  AUDIT_LOGS = "AUDIT_LOGS",
  MODIFIERS = "MODIFIERS"
}

export interface Permission {
  view: string[];
  edit: string[];
}

export interface RolePermissions extends Permission {
  role: string;
}

/**
 * Permissions API operations
 */
export function createPermissionAPI(supabase: SupabaseClient) {
  return {
    /**
     * Get permissions for a specific role
     */
    async getPermissionsForRole(role: string): Promise<ApiResult<Permission>> {
      try {
        const { data, error } = await supabase
          .from('user_roles')
          .select('permissions')
          .eq('role', role)
          .maybeSingle();

        if (error) throw error;

        const permissions = (data?.permissions as Permission);
        return {
          success: true,
          data: {
            view: Array.isArray(permissions.view) ? permissions.view : [],
            edit: Array.isArray(permissions.edit) ? permissions.edit : [],
          },
        };
      } catch (error) {
        const apiError = handleError(error);
        return { success: false, error: apiError.message };
      }
    },
  };
}

const permissionAPI = createPermissionAPI(supabase);

interface PermissionContextType {
  hasPermission: (action: string, feature: string) => boolean;
  loading: boolean;
};

const PermissionContext = createContext<PermissionContextType | undefined>(undefined);

export function usePermission() {
  const context = useContext(PermissionContext);
  if (context === undefined) {
    throw new Error('usePermission must be used within a PermissionProvider');
  }
  return context;
}

export function PermissionProvider({ children }: { children: React.ReactNode }) {
  const { profile, loading: authLoading } = useAuth();
  const [permissions, setPermissions] = useState<Permission>({ view: [], edit: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoading(true);
      return;
    }

    if (!profile?.role) {
      setPermissions({ view: [], edit: [] });
      setLoading(false);
      return;
    }

    const fetchPermissions = async () => {
      setLoading(true);

      if (profile.role === 'SUPER_ADMIN' || profile.role === 'ADMIN') {
        setPermissions({ view: ["ALL"], edit: ["ALL"] });
        setLoading(false);
        return;
      }

      const result = await permissionAPI.getPermissionsForRole(profile.role);

      if (result.success) {
        console.log('Fetched permissions for role:', profile.role, result.data);
        setPermissions(result.data);
      } else {
        console.error('Error fetching permissions:', result.error);
        setPermissions({ view: [], edit: [] });
      }
      setLoading(false);
    };

    fetchPermissions();
  }, [profile?.role, authLoading]);

  const hasPermission = (action: string, feature: string): boolean => {
    if (profile?.role === 'SUPER_ADMIN' || profile?.role === 'ADMIN') {
      return true;
    }

    const isAllowed = (action === 'view')
      ? permissions.view.includes("ALL") || permissions.view.includes(feature)
      : permissions.edit.includes("ALL") || permissions.edit.includes(feature);

    console.log(`Checking permission for action: ${action}, feature: ${feature} - Allowed: ${isAllowed} - Permissions:`, permissions);
    return isAllowed;
  }

  return (
    <PermissionContext.Provider value={{ hasPermission, loading }}>
      {children}
    </PermissionContext.Provider>
  );
}