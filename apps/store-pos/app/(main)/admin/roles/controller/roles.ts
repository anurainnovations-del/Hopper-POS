import { supabase } from "@/utils/supabase/client";

// --- CONFIGURATION ---
const TABLE_NAME = 'user_roles'; 

// --- TYPES ---
export interface RolePermission {
    view: string[];
    edit: string[];
}

export interface Role {
    id: string; // We will map the 'role' column here for frontend compatibility
    role: string;
    permissions: RolePermission;
    created_at?: string;
}

// Response Wrapper
interface ServiceResponse<T> {
    success: boolean;
    data?: T;
    error?: string;
}

/**
 * Fetch all roles from the database
 */
export const fetchRoles = async (): Promise<ServiceResponse<Role[]>> => {
    try {
        const { data, error } = await supabase
            .from(TABLE_NAME)
            .select('*') // Selects role, permissions
            .order('role', { ascending: true });

        if (error) throw error;

        // Map the DB structure to our frontend Role interface
        // We use the 'role' as the 'id' since it's the primary key
        const formattedData: Role[] = (data || []).map(row => ({
            id: row.role, // IMPORTANT: Use role as the stable ID
            role: row.role,
            permissions: row.permissions,
            created_at: row.created_at || new Date().toISOString()
        }));

        return { success: true, data: formattedData };
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        console.error("Error fetching roles:", message);
        return { success: false, error: message };
    }
};

/**
 * Create a new role
 */
export const createRole = async (
    roleData: Omit<Role, 'id' | 'created_at'>
): Promise<ServiceResponse<Role>> => {
    try {
        const formattedRole = roleData.role.toUpperCase().trim();

        // Check for duplicates
        const { data: existing } = await supabase
            .from(TABLE_NAME)
            .select('role')
            .eq('role', formattedRole)
            .single();

        if (existing) {
            return { success: false, error: `Role '${formattedRole}' already exists.` };
        }

        const { data, error } = await supabase
            .from(TABLE_NAME)
            .insert({
                role: formattedRole, // This is the PK
                permissions: roleData.permissions
            })
            .select()
            .single();

        if (error) throw error;

        return { 
            success: true, 
            data: { 
                id: data.role, 
                role: data.role, 
                permissions: data.permissions 
            } 
        };
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        console.error("Error creating role:", message);
        return { success: false, error: message };
    }
};

/**
 * Update an existing role
 * Note: If the user changes the Role Name, 'updatedRole.id' must contain the ORIGINAL name
 * to locate the record, while 'updatedRole.role' contains the NEW name.
 */
export const updateRole = async (
    updatedRole: Role
): Promise<ServiceResponse<Role>> => {
    try {
        const newRoleName = updatedRole.role.toUpperCase().trim();

        const { data, error } = await supabase
            .from(TABLE_NAME)
            .update({
                role: newRoleName, // Allow renaming the role
                permissions: updatedRole.permissions
            })
            .eq('role', updatedRole.id) // Find record by the OLD name (stored in id)
            .select()
            .single();

        if (error) throw error;

        return { 
            success: true, 
            data: { 
                id: data.role, // Update ID to the new name
                role: data.role, 
                permissions: data.permissions 
            } 
        };
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        console.error("Error updating role:", message);
        return { success: false, error: message };
    }
};

/**
 * Delete a role
 */
export const deleteRole = async (id: string): Promise<ServiceResponse<null>> => {
    try {
        // 'id' passed here is actually the role name (e.g., "MANAGER")
        const { error } = await supabase
            .from(TABLE_NAME)
            .delete()
            .eq('role', id); // Delete by role column

        if (error) throw error;

        return { success: true };
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        console.error("Error deleting role:", message);
        return { success: false, error: message };
    }
};