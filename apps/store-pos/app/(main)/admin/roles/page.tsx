"use client";

import React, { useEffect, useState } from "react";
// 1. Import PagePermissions enum
import { PagePermissions, usePermission } from "@/contexts/PermissionContext";
import {
    Pencil,
    Trash2,
    Shield,
    X,
    Save,
    Search,
    FilterX,
    Plus,
    Check,
    AlertCircle,
    Lock
} from "lucide-react";
import {
    fetchRoles,
    createRole,
    updateRole,
    deleteRole,
    type Role,
    type RolePermission
} from './controller/roles';

export default function RoleManagementPage() {
    const { hasPermission, loading: permissionLoading } = usePermission();

    // Permission check for this specific page
    const hasEditPermission = hasPermission("edit", PagePermissions.ROLE_MANAGEMENT);
    const hasViewPermission = hasPermission("view", PagePermissions.ROLE_MANAGEMENT);

    // --- STATE ---
    const [roles, setRoles] = useState<Role[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");

    // Modal States
    const [isAdding, setIsAdding] = useState(false);
    const [editingRole, setEditingRole] = useState<Role | null>(null);
    const [deletingRole, setDeletingRole] = useState<Role | null>(null);

    // Form State
    const [formData, setFormData] = useState<{ role: string; permissions: RolePermission }>({
        role: "",
        permissions: { view: [], edit: [] }
    });

    const [isSaving, setIsSaving] = useState<boolean>(false);
    const [isDeleting, setIsDeleting] = useState<boolean>(false);

    const loadData = async () => {
        setLoading(true);
        try {
            const res = await fetchRoles();
            if (res.success && res.data) {
                setRoles(res.data);
            }
        } catch (error) {
            console.error("Failed to load roles", error);
        } finally {
            setLoading(false);
        }
    };

    // --- INITIAL LOAD ---
    useEffect(() => {
        loadData();
    }, []);

    if (permissionLoading) return <div className="p-4">Loading permissions...</div>;
    if (!hasViewPermission) {
        return <div className="p-4">You do not have permission to access this page.</div>;
    }

    // --- HANDLERS ---
    const filteredRoles = roles.filter(item => {
        if (searchTerm) {
            return item.role.toLowerCase().includes(searchTerm.toLowerCase());
        }
        return true;
    }).sort((a, b) => a.role.localeCompare(b.role));

    const resetForm = () => {
        setFormData({ role: "", permissions: { view: [], edit: [] } });
        setEditingRole(null);
        setIsAdding(false);
    };

    const openEditModal = (roleItem: Role) => {
        setEditingRole(roleItem);
        setFormData({
            role: roleItem.role,
            permissions: JSON.parse(JSON.stringify(roleItem.permissions))
        });
    };

    const handleTogglePermission = (type: 'view' | 'edit', module: string) => {
        setFormData(prev => {
            const currentList = prev.permissions[type];
            const exists = currentList.includes(module);
            const newList = exists
                ? currentList.filter(m => m !== module)
                : [...currentList, module];

            return {
                ...prev,
                permissions: {
                    ...prev.permissions,
                    [type]: newList
                }
            };
        });
    };

    const handleSave = async () => {
        if (!formData.role) return alert("Role Name is required");

        setIsSaving(true);
        try {
            if (editingRole) {
                const result = await updateRole({ ...editingRole, ...formData });
                if (result.success && result.data) {
                    setRoles(prev => prev.map(r => r.id === editingRole.id ? result.data! : r));
                    resetForm();
                }
            } else {
                const result = await createRole(formData);
                if (result.success && result.data) {
                    setRoles(prev => [...prev, result.data!]);
                    resetForm();
                }
            }
        } catch (error) {
            console.error("Error saving role:", error);
            alert("Failed to save role.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!deletingRole) return;
        setIsDeleting(true);
        try {
            await deleteRole(deletingRole.id);
            setRoles(prev => prev.filter(r => r.id !== deletingRole.id));
            setDeletingRole(null);
        } catch (error) {
            console.error("Error deleting role:", error);
            alert("Failed to delete role.");
        } finally {
            setIsDeleting(false);
        }
    };

    // --- RENDER HELPERS ---

    // 2. Helper to get all enum values as an array
    const permissionModules = Object.values(PagePermissions);

    const header = (
        <div className="flex flex-col gap-6 mb-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Role Management</h1>
                    <p className="text-gray-500 text-sm mt-1">
                        Define access levels for the system using <span className="font-mono text-xs bg-gray-100 px-1 py-0.5 rounded">PagePermissions</span>
                    </p>
                </div>
                <button
                    onClick={() => { resetForm(); setIsAdding(true); }}
                    disabled={!hasEditPermission}
                    className="flex items-center gap-2 bg-[var(--accent)] text-white px-5 py-2.5 rounded-xl font-bold hover:bg-black transition-all shadow-lg shadow-[var(--accent)]/20 active:scale-95 disabled:opacity-50"
                >
                    <Plus size={20} /> Add Role
                </button>
            </div>

            {/* Search Filter */}
            <div className="relative group max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[var(--accent)]" size={18} />
                <input
                    type="text"
                    placeholder="Search roles..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 bg-white focus:ring-2 focus:ring-[var(--accent)] outline-none"
                />
                {searchTerm && (
                    <button onClick={() => setSearchTerm("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-red-500">
                        <FilterX size={16} />
                    </button>
                )}
            </div>
        </div>
    );

    const rolesTable = (
        <div className="overflow-x-auto border border-gray-100 rounded-xl bg-white shadow-sm">
            <table className="w-full text-left border-collapse">
                <thead>
                    <tr className="bg-gray-50/50 text-gray-500 text-xs font-bold uppercase tracking-wider">
                        <th className="px-6 py-4">Role Name</th>
                        <th className="px-6 py-4">View Access</th>
                        <th className="px-6 py-4">Edit Access</th>
                        <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                    {filteredRoles.length > 0 ? filteredRoles.map((role) => {
                        const isSuperAdmin = role.permissions.view.includes("ALL");

                        // 1. Identify if the role is CUSTOMER or RIDER
                        const isProtectedRole = ["CUSTOMER", "RIDER", "SUPER_ADMIN"].includes(role.role);

                        return (
                            <tr key={role.id} className="hover:bg-gray-50 transition-colors">
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isSuperAdmin ? 'bg-purple-100 text-purple-600' : 'bg-gray-100 text-gray-600'}`}>
                                            {isSuperAdmin ? <Lock size={20} /> : <Shield size={20} />}
                                        </div>
                                        <div>
                                            <div className="font-bold text-gray-900">{role.role}</div>
                                            {isSuperAdmin && <span className="text-[10px] text-purple-600 font-bold uppercase">System Admin</span>}
                                            {/* Optional: Add a label for Protected roles */}
                                            {isProtectedRole && <span className="text-[10px] text-blue-600 font-bold uppercase">System Default</span>}
                                        </div>
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    {isSuperAdmin ? (
                                        <span className="px-2 py-1 bg-green-100 text-green-700 rounded-lg text-xs font-bold">ALL ACCESS</span>
                                    ) : (
                                        <div className="flex flex-wrap gap-1 max-w-[200px]">
                                            {role.permissions.view.length > 0 ? role.permissions.view.slice(0, 3).map(p => (
                                                <span key={p} className="text-[10px] px-1.5 py-0.5 bg-blue-50 text-blue-600 rounded border border-blue-100">{p}</span>
                                            )) : <span className="text-gray-400 text-xs italic">None</span>}
                                            {role.permissions.view.length > 3 && <span className="text-[10px] text-gray-400">+{role.permissions.view.length - 3}</span>}
                                        </div>
                                    )}
                                </td>
                                <td className="px-6 py-4">
                                    {isSuperAdmin ? (
                                        <span className="px-2 py-1 bg-green-100 text-green-700 rounded-lg text-xs font-bold">ALL ACCESS</span>
                                    ) : (
                                        <div className="flex flex-wrap gap-1 max-w-[200px]">
                                            {role.permissions.edit.length > 0 ? role.permissions.edit.slice(0, 3).map(p => (
                                                <span key={p} className="text-[10px] px-1.5 py-0.5 bg-orange-50 text-orange-600 rounded border border-orange-100">{p}</span>
                                            )) : <span className="text-gray-400 text-xs italic">None</span>}
                                            {role.permissions.edit.length > 3 && <span className="text-[10px] text-gray-400">+{role.permissions.edit.length - 3}</span>}
                                        </div>
                                    )}
                                </td>
                                <td className="px-6 py-4 text-right">
                                    <div className="flex justify-end gap-2">
                                        {/* 2. Disable Edit if Protected */}
                                        <button
                                            onClick={() => openEditModal(role)}
                                            disabled={!hasEditPermission || isProtectedRole}
                                            className="p-2 text-gray-400 hover:text-blue-600 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                                            title={isProtectedRole ? "Cannot edit system default roles" : "Edit Role"}
                                        >
                                            <Pencil size={18} />
                                        </button>

                                        {/* 3. Disable Delete if Protected */}
                                        <button
                                            onClick={() => setDeletingRole(role)}
                                            disabled={!hasEditPermission || isSuperAdmin || isProtectedRole}
                                            className="p-2 text-gray-400 hover:text-red-600 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                                            title={isProtectedRole ? "Cannot delete system default roles" : "Delete Role"}
                                        >
                                            <Trash2 size={18} />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        );
                    }) : (
                        <tr>
                            <td colSpan={4} className="px-6 py-12 text-center text-gray-400 italic">
                                No roles found.
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
    );

    const roleFormModal = (
        (isAdding || editingRole) && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
                <div className="bg-white rounded-2xl w-full max-w-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in duration-200 flex flex-col min-h-[600px] max-h-[90vh]">
                    {/* Modal Header */}
                    <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                        <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-[var(--accent)] text-white flex items-center justify-center">
                                <Shield size={18} />
                            </div>
                            <h3 className="font-bold text-gray-900">{isAdding ? "Create New Role" : "Edit Role Permissions"}</h3>
                        </div>
                        <button onClick={resetForm} className="text-gray-400 hover:text-gray-600 transition-colors">
                            <X size={20} />
                        </button>
                    </div>

                    {/* Modal Body */}
                    <div className="p-6 overflow-y-auto">
                        <div className="space-y-6">
                            {/* Role Identifier */}
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Role Identifier <span className="text-red-500">*</span></label>
                                <input
                                    type="text"
                                    value={formData.role}
                                    onChange={(e) => setFormData({ ...formData, role: e.target.value.toUpperCase() })}
                                    placeholder="e.g. STORE_MANAGER"
                                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--accent)] outline-none font-medium uppercase placeholder:normal-case"
                                    disabled={!!editingRole && (editingRole.role === "SUPER_ADMIN" || editingRole.role === "OWNER")}
                                />
                                <p className="text-[10px] text-gray-400 mt-1 flex items-center gap-1">
                                    <AlertCircle size={10} /> Role name must be unique and uppercase.
                                </p>
                            </div>

                            <hr className="border-gray-100" />

                            {/* Permissions Matrix */}
                            <div>
                                <div className="flex items-center justify-between mb-3">
                                    <label className="block text-xs font-bold text-gray-500 uppercase">Module Permissions</label>
                                    <div className="text-[10px] text-gray-400 bg-gray-50 px-2 py-1 rounded border border-gray-100">
                                        System Modules ({permissionModules.length})
                                    </div>
                                </div>

                                <div className="border border-gray-200 rounded-xl overflow-hidden">
                                    <table className="w-full text-left text-sm">
                                        <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">
                                            <tr>
                                                <th className="px-4 py-3">Module</th>
                                                <th className="px-4 py-3 text-center w-24">View</th>
                                                <th className="px-4 py-3 text-center w-24">Edit</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {/* 3. Map over the ENUM values instead of hardcoded strings */}
                                            {permissionModules.map(module => {
                                                const hasView = formData.permissions.view.includes(module) || formData.permissions.view.includes("ALL");
                                                const hasEdit = formData.permissions.edit.includes(module) || formData.permissions.edit.includes("ALL");
                                                const isGlobal = formData.permissions.view.includes("ALL");

                                                return (
                                                    <tr key={module} className="hover:bg-gray-50 transition-colors">
                                                        <td className="px-4 py-3 font-medium text-gray-700">{module.replace(/_/g, ' ')}</td>
                                                        <td className="px-4 py-3 text-center">
                                                            <button
                                                                onClick={() => handleTogglePermission('view', module)}
                                                                disabled={isGlobal}
                                                                className={`w-6 h-6 shrink-0 aspect-square rounded border flex items-center justify-center mx-auto transition-all ${hasView ? 'bg-blue-500 border-blue-500 text-white' : 'bg-white border-gray-300 text-transparent hover:border-blue-400'}`}
                                                            >
                                                                <Check size={14} strokeWidth={3} />
                                                            </button>
                                                        </td>
                                                        <td className="px-4 py-3 text-center">
                                                            <button
                                                                onClick={() => handleTogglePermission('edit', module)}
                                                                disabled={isGlobal}
                                                                className={`w-6 h-6 shrink-0 aspect-square rounded border flex items-center justify-center mx-auto transition-all ${hasEdit ? 'bg-[var(--accent)] border-transparent text-white' : 'bg-white border-gray-300 text-transparent hover:border-gray-400'}`}
                                                            >
                                                                <Check size={14} strokeWidth={3} />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                )
                                            })}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Super Admin Toggle */}
                                <div className="mt-3 flex items-center gap-2 p-2 bg-gray-50/50 rounded-lg border border-dashed border-gray-200">
                                    <input
                                        type="checkbox"
                                        id="superAdmin"
                                        checked={formData.permissions.view.includes("ALL")}
                                        onChange={(e) => {
                                            if (e.target.checked) {
                                                setFormData({ ...formData, permissions: { view: ["ALL"], edit: ["ALL"] } });
                                            } else {
                                                setFormData({ ...formData, permissions: { view: [], edit: [] } });
                                            }
                                        }}
                                        className="rounded border-gray-300 text-[var(--accent)] focus:ring-[var(--accent)]"
                                    />
                                    <label htmlFor="superAdmin" className="text-xs font-bold text-gray-700 cursor-pointer select-none">
                                        Grant Full System Access (Super Admin)
                                    </label>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Modal Footer */}
                    <div className="p-6 pt-0 flex gap-3 mt-auto bg-white border-t border-gray-50 pt-4">
                        <button onClick={resetForm} className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-gray-600 font-bold hover:bg-gray-50 transition-all">
                            Cancel
                        </button>
                        <button
                            onClick={handleSave}
                            disabled={isSaving}
                            className="flex-[2] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--accent)] text-white font-bold hover:bg-black transition-all shadow-lg shadow-[var(--accent)]/20 disabled:opacity-50"
                        >
                            <Save size={18} /> {isSaving ? "Saving..." : (editingRole ? "Save Changes" : "Create Role")}
                        </button>
                    </div>
                </div>
            </div>
        )
    );

    const deleteModal = deletingRole && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
                <div className="p-6 text-center">
                    <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4">
                        <Trash2 className="h-6 w-6 text-red-600" />
                    </div>
                    <h3 className="text-lg font-bold text-gray-900">Delete Role?</h3>
                    <p className="text-sm text-gray-500 mt-2">
                        Are you sure you want to delete <strong>{deletingRole.role}</strong>?
                        Any users currently assigned to this role may lose access.
                    </p>
                </div>
                <div className="flex gap-3 p-6 pt-0">
                    <button
                        onClick={() => setDeletingRole(null)}
                        className="flex-1 px-4 py-2 text-sm font-bold text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition-all"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleDelete}
                        disabled={isDeleting}
                        className="flex-1 px-4 py-2 text-sm font-bold text-white bg-red-600 rounded-xl hover:bg-red-700 transition-all shadow-lg shadow-red-200 disabled:opacity-50"
                    >
                        {isDeleting ? "Deleting..." : "Yes, Delete"}
                    </button>
                </div>
            </div>
        </div>
    );

    return (
        <div className="p-6 max-w-7xl mx-auto">
            {loading ? (
                <div className="flex flex-col items-center justify-center py-24 bg-white border border-gray-100 rounded-2xl shadow-sm">
                    <div className="flex items-center gap-3 text-gray-500 animate-pulse">
                        <Shield className="text-gray-300" size={24} />
                        <span className="text-sm font-medium tracking-wide uppercase">
                            Loading Roles...
                        </span>
                    </div>
                </div>
            ) : (
                <>
                    {header}
                    {rolesTable}
                    {roleFormModal}
                    {deleteModal}
                </>
            )}
        </div>
    );
}