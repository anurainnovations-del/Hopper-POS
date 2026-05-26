import { UserRole } from './types';

/**
 * Role hierarchy from highest to lowest power level.
 * Higher index = lower power level.
 */
export const ROLE_HIERARCHY: UserRole[] = [
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.OWNER,
    UserRole.STAFF,
];

/**
 * Get the power level of a role (lower number = more power).
 * Returns -1 if role is not found.
 */
export function getRoleLevel(role: UserRole): number {
    const index = ROLE_HIERARCHY.indexOf(role);
    return index === -1 ? ROLE_HIERARCHY.length : index;
}

/**
 * Check if a user's role meets or exceeds the minimum required role.
 * 
 * @example
 * hasMinimumRole(UserRole.STORE_OWNER, UserRole.MANAGER) // true - owner outranks manager
 * hasMinimumRole(UserRole.STAFF, UserRole.STORE_OWNER)   // false - staff is below owner
 */
export function hasMinimumRole(userRole: UserRole, minimumRole: UserRole): boolean {
    return getRoleLevel(userRole) <= getRoleLevel(minimumRole);
}

/**
 * Alias for hasMinimumRole with more readable semantics.
 */
export const isRoleAtLeast = hasMinimumRole;

/**
 * Check if a role can access the Store POS application.
 * Allowed roles: SUPER_ADMIN, ADMIN, STORE_OWNER, MANAGER, STAFF
 */
export function canAccessPOS(role: UserRole): boolean {
    return hasMinimumRole(role, UserRole.STAFF);
}

/**
 * Check if a role has admin-level access (platform administration).
 * Allowed roles: SUPER_ADMIN, ADMIN
 */
export function isAdminRole(role: UserRole): boolean {
    return [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.OWNER].includes(role);
}

/**
 * Check if a role is a store-level role (works at a specific store).
 * Roles: STORE_OWNER, MANAGER, STAFF
 */
export function isStoreRole(role: UserRole): boolean {
    return !isAdminRole(role);
}

/**
 * Get roles that are allowed to access a feature requiring the minimum role.
 */
export function getAllowedRoles(minimumRole: UserRole): UserRole[] {
    const minLevel = getRoleLevel(minimumRole);
    return ROLE_HIERARCHY.filter((_, index) => index <= minLevel);
}
