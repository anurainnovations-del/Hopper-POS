"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { PagePermissions, usePermission } from "@/contexts/PermissionContext";
import {
  Pencil, Trash2, Users, X, Save, Search, Calendar,
  FilterX, Store as StoreIcon, CheckCircle,
  XCircle, Clock, Shield, Loader2,
} from "lucide-react";
import { UserRole } from "@hopper/types";
import CustomSelect from '@/components/CustomSelect';
import {
  type Profile,
  type Staff,
  type StaffStore,
  type PendingStaff,
  getAllStaff,
  fetchStaffRoles,
  editStaff,
  deleteStaff,
  fetchStores,
  fetchPendingVerification,
  approveStaff,
  rejectStaff,
} from './controller/staffs';
import { fetchPendingRiders, type PendingRiderInfo } from './controller/riders';

// ─── Types ─────────────────────────────────────────────────────────────────

type ActionLoading = Record<string, 'approve' | 'reject'>;

const ROLE_ORDER: UserRole[] = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.STORE_OWNER,
  UserRole.MANAGER,
  UserRole.STAFF,
];

// ─── Component ─────────────────────────────────────────────────────────────

export default function ManagementPage() {
  const { hasPermission, loading: permissionLoading } = usePermission();
  const hasEditPermission = hasPermission("edit", PagePermissions.MANAGEMENT);
  const hasViewPermission = hasPermission("view", PagePermissions.MANAGEMENT);

  // Data
  const [staffs, setStaffs] = useState<Staff[]>([]);
  const [roles, setRoles] = useState<Profile['role'][]>([]);
  const [stores, setStores] = useState<StaffStore[]>([]);
  const [pendingStaff, setPendingStaff] = useState<PendingStaff[]>([]);
  const [pendingRiders, setPendingRiders] = useState<PendingRiderInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'staff' | 'pending' | 'riders'>('staff');

  // Filter states
  const [filterRole, setFilterRole] = useState<"ALL" | Profile['role']>("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Modal states
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [editingStaff, setEditingStaff] = useState<Profile | null>(null);
  const [editingStoreId, setEditingStoreId] = useState<string>("");
  const [deletingStaff, setDeletingStaff] = useState<Profile | null>(null);
  const [reviewingRider, setReviewingRider] = useState<PendingRiderInfo | null>(null);

  // Per-row action loading (keyed by staff_id: 'approve' | 'reject')
  const [actionLoading, setActionLoading] = useState<ActionLoading>({});

  // Global save/delete loading
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // ── Data loading ──────────────────────────────────────────────────────────

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      const [rolesRes, staffsRes, storesRes, pendingRes, ridersRes] = await Promise.all([
        fetchStaffRoles(),
        getAllStaff(),
        fetchStores(),
        fetchPendingVerification(),
        fetchPendingRiders(),
      ]);

      setRoles(rolesRes.success && rolesRes.data ? rolesRes.data : []);
      setStaffs(staffsRes.success && staffsRes.data ? staffsRes.data : []);
      setStores(storesRes.success && storesRes.data ? storesRes.data : []);
      setPendingStaff(pendingRes.success && pendingRes.data ? pendingRes.data : []);
      setPendingRiders(ridersRes.success && ridersRes.data ? ridersRes.data : []);
      setLoading(false);
    };

    loadData();
  }, []);

  // ── Guards ────────────────────────────────────────────────────────────────

  if (permissionLoading) return <div className="p-4">Loading permissions...</div>;
  if (!hasViewPermission) {
    return <div className="p-4">You do not have permission to access this page.</div>;
  }

  // ── Filter / sort logic ───────────────────────────────────────────────────

  const filteredStaffs = staffs
    .filter(item => {
      const staff = item.profile;
      const role = staff.role?.toUpperCase() || "";

      if (filterRole !== "ALL" && role !== filterRole.toUpperCase()) return false;

      if (searchTerm) {
        const name = staff.full_name?.toLowerCase() || "";
        if (!name.includes(searchTerm.toLowerCase())) return false;
      }

      if (startDate || endDate) {
        const staffDate = new Date(staff.created_at);
        if (startDate && staffDate < new Date(startDate)) return false;
        if (endDate) {
          const end = new Date(endDate);
          end.setHours(23, 59, 59, 999);
          if (staffDate > end) return false;
        }
      }

      return true;
    })
    .sort((a, b) =>
      (a.profile.full_name?.toLowerCase() || "").localeCompare(
        b.profile.full_name?.toLowerCase() || ""
      )
    );

  // ── Handlers ──────────────────────────────────────────────────────────────

  const openEditModal = (staffItem: Staff) => {
    setEditingStaff(staffItem.profile);
    setEditingStoreId(staffItem.store?.store_id || "");
  };

  const handleEdit = async () => {
    if (!editingStaff) return;
    setIsSaving(true);
    try {
      const result = await editStaff(editingStaff, editingStoreId || undefined);
      if (result.success && result.data) {
        setStaffs(prev =>
          prev.map(s => s.profile.id === editingStaff.id ? result.data! : s)
        );
        setEditingStaff(null);
        setEditingStoreId("");
      } else {
        alert("Failed to update staff.");
      }
    } catch (error) {
      console.error("Error updating staff:", error);
      alert("An error occurred while updating.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingStaff) return;
    setIsDeleting(true);
    try {
      const result = await deleteStaff(deletingStaff.id);
      if (result.success) {
        setStaffs(prev => prev.filter(s => s.profile.id !== deletingStaff.id));
        setDeletingStaff(null);
      } else {
        alert("Failed to delete staff.");
      }
    } catch (error) {
      console.error("Error deleting staff:", error);
      alert("Failed to delete staff. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleApprove = async (staffId: string) => {
    setActionLoading(prev => ({ ...prev, [staffId]: 'approve' }));
    try {
      const result = await approveStaff(staffId);
      if (result.success) {
        // Find if they were in pending staff
        const approvedStaff = pendingStaff.find(p => p.staff_id === staffId);
        // Ensure they disappear from rider list if they were there
        const approvedRider = pendingRiders.find(p => p.id === staffId);

        setStaffs(prev => {
          const exists = prev.some(s => s.profile.id === staffId);
          if (exists) {
            // Update the existing entry's verification flag
            return prev.map(s =>
              s.profile.id === staffId ? { ...s, is_verified: true } : s
            );
          }
          // Fallback: if missing from the main list, add it based on where we approved from
          if (approvedStaff) {
            return [
              ...prev,
              {
                profile: approvedStaff.profile,
                store: { store_id: approvedStaff.store_id, store_name: approvedStaff.store_name },
                is_verified: true,
              },
            ];
          } else if (approvedRider) {
            return [
              ...prev,
              {
                profile: { id: approvedRider.id, role: UserRole.RIDER, full_name: approvedRider.full_name, phone: approvedRider.phone, avatar_url: approvedRider.profile_photo, created_at: approvedRider.created_at, updated_at: new Date().toISOString() },
                store: null,
                is_verified: true,
              }
            ]
          }
          return prev;
        });
        setPendingStaff(prev => prev.filter(p => p.staff_id !== staffId));
        setPendingRiders(prev => prev.filter(p => p.id !== staffId));
        if (reviewingRider?.id === staffId) setReviewingRider(null);
      } else {
        alert(result.error || 'Failed to approve user.');
      }
    } finally {
      setActionLoading(prev => { const n = { ...prev }; delete n[staffId]; return n; });
    }
  };

  const handleReject = async (staffId: string, name: string, isRider: boolean = false) => {
    const msg = isRider
      ? `Reject and delete ${name}'s application? They will have to re-register with valid documents from the app.`
      : `Reject ${name}? This removes their store assignment. They can be re-invited by the manager.`;

    if (!confirm(msg)) return;

    setActionLoading(prev => ({ ...prev, [staffId]: 'reject' }));
    try {
      const result = isRider ? await deleteStaff(staffId) : await rejectStaff(staffId);
      if (result.success) {
        setPendingStaff(prev => prev.filter(p => p.staff_id !== staffId));
        setPendingRiders(prev => prev.filter(p => p.id !== staffId));
        if (reviewingRider?.id === staffId) setReviewingRider(null);
      } else {
        alert(result.error || 'Failed to reject application.');
      }
    } finally {
      setActionLoading(prev => { const n = { ...prev }; delete n[staffId]; return n; });
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────

  const header = (
    <div className="flex flex-col gap-6 mb-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Staff Management</h1>
          <p className="text-gray-500 text-sm mt-1">
            {activeTab === 'staff'
              ? <>Showing <span className="font-bold text-gray-900">{filteredStaffs.length}</span> of {staffs.length} staff</>
              : activeTab === 'pending'
                ? <>Showing <span className="font-bold text-gray-900">{pendingStaff.length}</span> pending verification</>
                : <>Showing <span className="font-bold text-gray-900">{pendingRiders.length}</span> pending riders</>
            }
          </p>
        </div>

        {/* Tab switcher */}
        <div className="flex bg-gray-100 p-1 rounded-lg">
          <button
            onClick={() => setActiveTab('staff')}
            className={`px-4 py-2 text-sm font-bold rounded-md transition-all ${activeTab === 'staff' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
          >
            All Staff ({staffs.length})
          </button>
          <button
            onClick={() => setActiveTab('pending')}
            className={`relative px-4 py-2 text-sm font-bold rounded-md transition-all ${activeTab === 'pending' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
          >
            Pending Verification
            {pendingStaff.length > 0 && (
              <span className="ml-2 inline-flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-orange-500 rounded-full">
                {pendingStaff.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('riders')}
            className={`relative px-4 py-2 text-sm font-bold rounded-md transition-all ${activeTab === 'riders' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
          >
            Pending Riders
            {pendingRiders.length > 0 && (
              <span className="ml-2 inline-flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-emerald-500 rounded-full">
                {pendingRiders.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Filters — only shown on All Staff tab */}
      {activeTab === 'staff' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 p-1 items-center">
          <div className="md:col-span-3 relative group">
            <Users className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[var(--accent)] z-10" size={18} />
            <CustomSelect
              value={filterRole}
              onChange={(val) => setFilterRole(val as "ALL" | Profile['role'])}
              className="pl-7"
              options={[
                { value: 'ALL', label: 'All Roles' },
                ...roles.map(role => ({ value: role, label: role.replace('_', ' ') }))
              ]}
            />
          </div>

          {/* Search */}
          <div className="md:col-span-4 relative group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[var(--accent)]" size={18} />
            <input
              type="text"
              placeholder="Search by name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 bg-white focus:ring-2 focus:ring-[var(--accent)] outline-none text-base min-h-[48px]"
            />
          </div>

          {/* Date range */}
          <div className="md:col-span-2 relative group">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[var(--accent)]" size={18} />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 bg-white focus:ring-2 focus:ring-[var(--accent)] outline-none text-gray-600 text-base min-h-[48px]"
            />
          </div>
          <div className="md:col-span-2 relative group">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[var(--accent)]" size={18} />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 bg-white focus:ring-2 focus:ring-[var(--accent)] outline-none text-gray-600 text-base min-h-[48px]"
            />
          </div>

          {/* Clear filters */}
          {(searchTerm || startDate || endDate || filterRole !== "ALL") && (
            <div className="md:col-span-1">
              <button
                onClick={() => { setSearchTerm(""); setStartDate(""); setEndDate(""); setFilterRole("ALL"); }}
                className="w-full h-full flex items-center justify-center gap-2 px-2 py-2.5 text-sm font-bold text-red-600 bg-red-50 rounded-xl hover:bg-red-100 border border-red-100"
                title="Clear filters"
              >
                <FilterX size={18} />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );

  // ── All Staff table ───────────────────────────────────────────────────────

  const staffsTable = (
    <div className="overflow-x-auto border border-gray-100 rounded-xl bg-white shadow-sm custom-scrollbar">
      <table className="w-full text-left border-collapse min-w-[800px]">
        <thead>
          <tr className="bg-gray-50/50 text-gray-500 text-xs font-bold uppercase tracking-wider border-b border-gray-100">
            <th className="px-6 py-4">Staff</th>
            <th className="px-6 py-4">Store</th>
            <th className="px-6 py-4">Role</th>
            <th className="px-6 py-4">Status</th>
            <th className="px-6 py-4">Joined</th>
            <th className="px-6 py-4">Last Updated</th>
            <th className="px-6 py-4 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {filteredStaffs.length > 0 ? filteredStaffs.map((item) => {
            const { profile, store } = item;
            return (
              <tr key={profile.id} className="hover:bg-gray-50 transition-colors">
                {/* Name + Avatar */}
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div
                      className="relative h-10 w-10 rounded-full bg-gray-200 overflow-hidden flex-shrink-0 cursor-zoom-in transition-transform hover:scale-105"
                      onClick={() => profile.avatar_url && setSelectedImage(profile.avatar_url)}
                    >
                      {profile.avatar_url ? (
                        <Image src={profile.avatar_url} alt={profile.full_name || ""} fill sizes="40px" className="object-cover" />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center text-gray-400 font-bold">
                          {profile.full_name?.charAt(0) || "?"}
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="font-semibold text-gray-900">{profile.full_name || "Unknown"}</div>
                      <div className="text-xs text-gray-500">{profile.phone || "No phone"}</div>
                    </div>
                  </div>
                </td>

                {/* Store */}
                <td className="px-6 py-4 text-sm text-gray-600">
                  {store ? (
                    <span className="flex items-center gap-1">
                      <StoreIcon size={14} className="text-gray-400" /> {store.store_name}
                    </span>
                  ) : (
                    <span className="text-gray-400 italic">Unassigned</span>
                  )}
                </td>

                {/* Role */}
                <td className="px-6 py-4">
                  <span className="px-2.5 py-0.5 text-xs font-medium bg-blue-50 text-blue-600 rounded-md ring-1 ring-inset ring-blue-700/10">
                    {profile.role}
                  </span>
                </td>

                {/* Verification status */}
                <td className="px-6 py-4">
                  {item.is_verified === true ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-1 rounded-lg border border-emerald-100">
                      <CheckCircle size={12} /> Verified
                    </span>
                  ) : item.is_verified === false ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 bg-orange-50 px-2 py-1 rounded-lg border border-orange-100">
                      <div className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse" />
                      Pending
                    </span>
                  ) : (
                    <span className="text-gray-400 italic text-xs">—</span>
                  )}
                </td>

                {/* Dates */}
                <td className="px-6 py-4 text-sm text-gray-500">
                  {new Date(profile.created_at).toLocaleDateString()}
                </td>
                <td className="px-6 py-4 text-sm text-gray-500">
                  {new Date(profile.updated_at).toLocaleDateString()}
                </td>

                {/* Actions */}
                <td className="px-6 py-4 text-right">
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => openEditModal(item)}
                      disabled={!hasEditPermission}
                      title="Edit staff"
                      className="p-2 text-gray-400 hover:text-blue-600 transition-colors disabled:opacity-30"
                    >
                      <Pencil size={18} />
                    </button>
                    <button
                      onClick={() => setDeletingStaff(profile)}
                      disabled={!hasEditPermission}
                      title="Delete staff"
                      className="p-2 text-gray-400 hover:text-red-600 transition-colors disabled:opacity-30"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </td>
              </tr>
            );
          }) : (
            <tr>
              <td colSpan={7} className="px-6 py-12 text-center text-gray-400 italic">
                No staff found matching your filters.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );

  // ── Pending Verification table ────────────────────────────────────────────

  const pendingTable = (
    <div className="overflow-x-auto border border-gray-100 rounded-xl bg-white shadow-sm custom-scrollbar">
      <table className="w-full text-left border-collapse min-w-[800px]">
        <thead>
          <tr className="bg-gray-50/50 text-gray-500 text-xs font-bold uppercase tracking-wider border-b border-gray-100">
            <th className="px-6 py-4">Staff</th>
            <th className="px-6 py-4">Store</th>
            <th className="px-6 py-4">Role</th>
            <th className="px-6 py-4">Registered</th>
            <th className="px-6 py-4">Status</th>
            <th className="px-6 py-4 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {pendingStaff.length > 0 ? pendingStaff.map((item) => {
            const loading = actionLoading[item.staff_id];
            return (
              <tr key={item.staff_id} className="hover:bg-gray-50 transition-colors">
                {/* Name */}
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-orange-100 flex items-center justify-center text-orange-600 font-bold text-sm flex-shrink-0">
                      {item.profile.full_name?.charAt(0) || '?'}
                    </div>
                    <div>
                      <div className="font-semibold text-gray-900">{item.profile.full_name || 'Unknown'}</div>
                      <div className="text-xs text-gray-500">{item.profile.phone || 'No phone'}</div>
                    </div>
                  </div>
                </td>

                {/* Store */}
                <td className="px-6 py-4 text-sm text-gray-600">
                  <span className="flex items-center gap-1">
                    <StoreIcon size={14} className="text-gray-400" /> {item.store_name}
                  </span>
                </td>

                {/* Role */}
                <td className="px-6 py-4">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-100">
                    <Shield size={12} className="mr-1" />
                    {item.profile.role}
                  </span>
                </td>

                {/* Registered — using profile.created_at (staffs table has no created_at) */}
                <td className="px-6 py-4 text-sm text-gray-500">
                  <div className="flex items-center gap-1">
                    <Clock size={14} className="text-gray-400" />
                    {new Date(item.profile.created_at).toLocaleDateString()}
                  </div>
                </td>

                {/* Status */}
                <td className="px-6 py-4">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 bg-orange-50 px-2 py-1 rounded-lg border border-orange-100">
                    <div className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse" />
                    Pending
                  </span>
                </td>

                {/* Actions */}
                <td className="px-6 py-4 text-right">
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => handleApprove(item.staff_id)}
                      disabled={!!loading || !hasEditPermission}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-green-700 bg-green-50 rounded-lg border border-green-200 transition-colors disabled:opacity-50 ${!hasEditPermission ? 'cursor-not-allowed' : 'hover:bg-green-100'}`}
                    >
                      {loading === 'approve'
                        ? <Loader2 size={12} className="animate-spin" />
                        : <CheckCircle size={14} />
                      }
                      Approve
                    </button>
                    <button
                      onClick={() => handleReject(item.staff_id, item.profile.full_name || 'this staff member')}
                      disabled={!!loading || !hasEditPermission}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-red-700 bg-red-50 rounded-lg border border-red-200 transition-colors disabled:opacity-50 ${!hasEditPermission ? 'cursor-not-allowed' : 'hover:bg-red-100'}`}
                    >
                      {loading === 'reject'
                        ? <Loader2 size={12} className="animate-spin" />
                        : <XCircle size={14} />
                      }
                      Reject
                    </button>
                  </div>
                </td>
              </tr>
            );
          }) : (
            <tr>
              <td colSpan={6} className="px-6 py-12 text-center text-gray-400 italic">
                No pending verifications.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );

  // ── Pending Riders table ──────────────────────────────────────────────────

  const pendingRidersTable = (
    <div className="overflow-x-auto border border-gray-100 rounded-xl bg-white shadow-sm custom-scrollbar">
      <table className="w-full text-left border-collapse min-w-[800px]">
        <thead>
          <tr className="bg-gray-50/50 text-gray-500 text-xs font-bold uppercase tracking-wider border-b border-gray-100">
            <th className="px-6 py-4">Rider Info</th>
            <th className="px-6 py-4">Vehicle Details</th>
            <th className="px-6 py-4">Location</th>
            <th className="px-6 py-4">Registered</th>
            <th className="px-6 py-4">Status</th>
            <th className="px-6 py-4 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {pendingRiders.length > 0 ? pendingRiders.map((item) => {
            const loading = actionLoading[item.id];
            return (
              <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                {/* Rider Info */}
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div
                      className="relative h-10 w-10 rounded-full bg-gray-200 overflow-hidden flex-shrink-0 cursor-zoom-in hover:scale-105 transition-transform"
                      onClick={() => item.profile_photo && setSelectedImage(item.profile_photo)}
                    >
                      {item.profile_photo ? (
                        <Image src={item.profile_photo} alt={item.full_name} fill sizes="40px" className="object-cover" />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center text-gray-400 font-bold bg-gray-100">
                          {item.full_name?.charAt(0) || '?'}
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="font-semibold text-gray-900">{item.full_name || 'Unknown'}</div>
                      <div className="text-xs text-gray-500">{item.phone || item.email || 'No contact info'}</div>
                    </div>
                  </div>
                </td>

                {/* Vehicle */}
                <td className="px-6 py-4">
                  <div className="flex flex-col gap-1">
                    <span className="text-sm font-semibold text-gray-800">{item.vehicle_type} • {item.plate_number}</span>
                    <span className="text-xs text-gray-500">{item.vehicle_model}</span>
                  </div>
                </td>

                <td className="px-6 py-4 text-sm text-gray-600 max-w-[200px] truncate" title={item.address}>
                  {item.address}
                </td>

                <td className="px-6 py-4 text-sm text-gray-500">
                  <div className="flex items-center gap-1">
                    <Clock size={14} className="text-gray-400" />
                    {new Date(item.created_at).toLocaleDateString()}
                  </div>
                </td>

                <td className="px-6 py-4">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded-lg border border-blue-100">
                    Needs Review
                  </span>
                </td>

                <td className="px-6 py-4 text-right">
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => setReviewingRider(item)}
                      disabled={!!loading || !hasEditPermission}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-blue-700 bg-blue-50 rounded-lg border border-blue-200 transition-colors disabled:opacity-50 hover:bg-blue-100`}
                    >
                      {loading === 'approve' ? <Loader2 size={12} className="animate-spin" /> : "Review & Verify"}
                    </button>
                    <button
                      onClick={() => handleReject(item.id, item.full_name || 'this rider', true)}
                      disabled={!!loading || !hasEditPermission}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-red-700 bg-red-50 rounded-lg border border-red-200 transition-colors disabled:opacity-50 hover:bg-red-100`}
                    >
                      {loading === 'reject' ? <Loader2 size={12} className="animate-spin" /> : <XCircle size={14} />}
                    </button>
                  </div>
                </td>
              </tr>
            );
          }) : (
            <tr>
              <td colSpan={6} className="px-6 py-12 text-center text-gray-400 italic">
                No pending riders to verify.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );

  // ── Edit modal ────────────────────────────────────────────────────────────

  const editModal = editingStaff && (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-xl overflow-visible">
        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
          <h3 className="font-bold text-gray-900">Edit Staff Profile</h3>
          <button onClick={() => setEditingStaff(null)} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>
        <div className="p-6 space-y-4">
          {/* Full Name */}
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Full Name</label>
            <input
              type="text"
              value={editingStaff.full_name || ""}
              onChange={(e) => setEditingStaff({ ...editingStaff, full_name: e.target.value })}
              className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--accent)] outline-none"
            />
          </div>

          {/* Phone */}
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Phone Number</label>
            <input
              type="text"
              value={editingStaff.phone || ""}
              onChange={(e) => setEditingStaff({ ...editingStaff, phone: e.target.value })}
              className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--accent)] outline-none"
            />
          </div>

          {/* Store reassignment — Admin-only privilege (hidden for riders) */}
          {editingStaff.role !== 'RIDER' && (
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                Assigned Store
                <span className="ml-1 text-blue-500 font-normal normal-case">(admin can reassign)</span>
              </label>
              <CustomSelect
                value={editingStoreId}
                onChange={setEditingStoreId}
                options={[
                  { value: '', label: '— Unassigned —' },
                  ...stores.map((store) => ({ value: store.store_id, label: store.store_name }))
                ]}
              />
            </div>
          )}

          {/* Role */}
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Role</label>
            {/** Keep role options stable and complete by showing known hierarchy order first. */}
            <CustomSelect
              value={editingStaff.role}
              onChange={(val) => setEditingStaff({ ...editingStaff, role: val as Profile['role'] })}
              options={
                [...roles]
                  .sort((a, b) => {
                    const idxA = ROLE_ORDER.indexOf(a as UserRole);
                    const idxB = ROLE_ORDER.indexOf(b as UserRole);
                    const orderA = idxA === -1 ? Number.MAX_SAFE_INTEGER : idxA;
                    const orderB = idxB === -1 ? Number.MAX_SAFE_INTEGER : idxB;
                    return orderA - orderB;
                  })
                  .map((role) => ({ value: role, label: role.replace('_', ' ') }))
              }
            />
          </div>
        </div>
        <div className="p-6 pt-0 flex gap-3">
          <button
            onClick={() => setEditingStaff(null)}
            className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-gray-600 font-bold hover:bg-gray-50 transition-all"
          >
            Cancel
          </button>
          <button
            onClick={handleEdit}
            disabled={isSaving}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--accent)] text-white font-bold hover:bg-black transition-all shadow-lg shadow-[var(--accent)]/20 disabled:opacity-50"
          >
            {isSaving
              ? <><Loader2 size={16} className="animate-spin" /> Saving...</>
              : <><Save size={18} /> Save Changes</>
            }
          </button>
        </div>
      </div>
    </div>
  );

  // ── Review Rider Modal ────────────────────────────────────────────────────

  const reviewRiderModal = reviewingRider && (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-4xl shadow-xl my-4 flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50 sticky top-0 rounded-t-2xl z-10">
          <div>
            <h3 className="font-bold text-gray-900 text-lg">Verify Rider Registration</h3>
            <p className="text-xs text-gray-500">Review documents and vehicle details carefully.</p>
          </div>
          <button onClick={() => setReviewingRider(null)} className="text-gray-400 hover:text-gray-600 bg-white rounded-full p-1 border border-gray-200">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 custom-scrollbar">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Info Column */}
            <div className="space-y-6">
              <div className="bg-gray-50 rounded-xl p-5 border border-gray-100">
                <h4 className="text-xs font-bold text-gray-500 uppercase mb-4 tracking-wider flex items-center gap-2"><Users size={14} /> Basic Information</h4>
                <div className="space-y-4">
                  <div>
                    <div className="text-xs text-gray-400 mb-1">Full Name</div>
                    <div className="font-semibold text-gray-900">{reviewingRider.full_name}</div>
                  </div>
                  <div className="flex flex-col xl:flex-row xl:gap-4 gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-gray-400 mb-1">Email</div>
                      <div className="font-semibold text-gray-900 break-all">{reviewingRider.email}</div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-gray-400 mb-1">Phone Number</div>
                      <div className="font-semibold text-gray-900">{reviewingRider.phone}</div>
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-400 mb-1">Address</div>
                    <div className="font-semibold text-gray-900">{reviewingRider.address}</div>
                  </div>
                </div>
              </div>

              <div className="bg-blue-50/50 rounded-xl p-5 border border-blue-100/50">
                <h4 className="text-xs font-bold text-blue-600 uppercase mb-4 tracking-wider">Vehicle Details</h4>
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-xs text-gray-400 mb-1">Vehicle Type</div>
                      <div className="font-semibold text-gray-900 bg-white px-3 py-1 rounded inline-block border border-gray-200">{reviewingRider.vehicle_type}</div>
                    </div>
                    <div>
                      <div className="text-xs text-gray-400 mb-1">Plate Number</div>
                      <div className="font-bold text-gray-900 text-lg uppercase">{reviewingRider.plate_number}</div>
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-400 mb-1">Vehicle Model</div>
                    <div className="font-semibold text-gray-900">{reviewingRider.vehicle_model}</div>
                  </div>
                  {/* License Info conditionally shown if the vehicle type corresponds to motor/car */}
                  <div className="grid grid-cols-2 gap-4 pt-2 border-t border-blue-100/50 mt-2">
                    <div>
                      <div className="text-xs text-gray-400 mb-1">License Number</div>
                      <div className="font-semibold text-gray-900">{reviewingRider.license_number || 'N/A'}</div>
                    </div>
                    <div>
                      <div className="text-xs text-gray-400 mb-1">Expiry Date</div>
                      <div className="font-semibold text-gray-900">{reviewingRider.license_expiry_date || 'N/A'}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Documents Column */}
            <div className="space-y-6">
              <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Uploaded Documents</h4>

              <div className="space-y-4">
                {/* Gov ID Front */}
                <div className="border border-gray-200 rounded-xl overflow-hidden bg-gray-50">
                  <div className="px-4 py-2 border-b border-gray-200 bg-white flex justify-between items-center">
                    <span className="text-sm font-semibold text-gray-700">Government ID (Front)</span>
                    {reviewingRider.government_id_front && (
                      <button onClick={() => setSelectedImage(reviewingRider.government_id_front)} className="text-xs text-blue-600 hover:underline">View Full</button>
                    )}
                  </div>
                  <div className="h-40 relative bg-gray-100 flex items-center justify-center">
                    {reviewingRider.government_id_front ? (
                      <Image src={reviewingRider.government_id_front} alt="Gov ID Front" fill className="object-contain" />
                    ) : (
                      <span className="text-gray-400 text-sm italic">Image not uploaded</span>
                    )}
                  </div>
                </div>

                {/* Gov ID Back */}
                <div className="border border-gray-200 rounded-xl overflow-hidden bg-gray-50">
                  <div className="px-4 py-2 border-b border-gray-200 bg-white flex justify-between items-center">
                    <span className="text-sm font-semibold text-gray-700">Government ID (Back)</span>
                    {reviewingRider.government_id_back && (
                      <button onClick={() => setSelectedImage(reviewingRider.government_id_back)} className="text-xs text-blue-600 hover:underline">View Full</button>
                    )}
                  </div>
                  <div className="h-40 relative bg-gray-100 flex items-center justify-center">
                    {reviewingRider.government_id_back ? (
                      <Image src={reviewingRider.government_id_back} alt="Gov ID Back" fill className="object-contain" />
                    ) : (
                      <span className="text-gray-400 text-sm italic">Image not uploaded</span>
                    )}
                  </div>
                </div>

                {/* Driver's License */}
                <div className="border border-gray-200 rounded-xl overflow-hidden bg-gray-50">
                  <div className="px-4 py-2 border-b border-gray-200 bg-white flex justify-between items-center">
                    <span className="text-sm font-semibold text-gray-700">Driver's License</span>
                    {reviewingRider.drivers_license && (
                      <button onClick={() => setSelectedImage(reviewingRider.drivers_license)} className="text-xs text-blue-600 hover:underline">View Full</button>
                    )}
                  </div>
                  <div className="h-40 relative bg-gray-100 flex items-center justify-center">
                    {reviewingRider.drivers_license ? (
                      <Image src={reviewingRider.drivers_license} alt="Driver's License" fill className="object-contain" />
                    ) : (
                      <span className="text-gray-400 text-sm italic">{['Bicycle', 'BICYCLE'].includes(reviewingRider.vehicle_type) ? 'Not required for bicycle' : 'Image not uploaded'}</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 border-t border-gray-100 flex gap-4 bg-gray-50/50 sticky bottom-0 rounded-b-2xl">
          <button
            onClick={() => handleReject(reviewingRider.id, reviewingRider.full_name, true)}
            disabled={!!actionLoading[reviewingRider.id]}
            className="flex-1 px-4 py-3 rounded-xl border border-red-200 text-red-600 font-bold hover:bg-red-50 flex justify-center items-center gap-2 transition-all"
          >
            {actionLoading[reviewingRider.id] === 'reject' ? <Loader2 size={18} className="animate-spin" /> : <XCircle size={18} />} Reject Application
          </button>
          <button
            onClick={() => handleApprove(reviewingRider.id)}
            disabled={!!actionLoading[reviewingRider.id]}
            className="flex-1 px-4 py-3 rounded-xl bg-green-600 text-white font-bold hover:bg-green-700 shadow-lg shadow-green-600/20 flex justify-center items-center gap-2 transition-all disabled:opacity-50"
          >
            {actionLoading[reviewingRider.id] === 'approve' ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle size={18} />} Verify & Approve
          </button>
        </div>
      </div>
    </div>
  );

  // ── Image preview modal ───────────────────────────────────────────────────

  const previewModal = selectedImage && (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={() => setSelectedImage(null)}
    >
      <div className="relative max-w-3xl w-full flex justify-center">
        <button className="absolute -top-12 right-0 text-white hover:text-gray-300"><X size={32} /></button>
        <div className="relative w-full h-[80vh]">
          <Image
            src={selectedImage}
            alt="Preview"
            fill
            sizes="(max-width: 1024px) 100vw, 768px"
            className="object-contain rounded-lg shadow-2xl"
          />
        </div>
      </div>
    </div>
  );

  // ── Delete confirmation modal ─────────────────────────────────────────────

  const deleteModal = deletingStaff && (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
        <div className="p-6 text-center">
          <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4">
            <Trash2 className="h-6 w-6 text-red-600" />
          </div>
          <h3 className="text-lg font-bold text-gray-900">Delete Staff?</h3>
          <p className="text-sm text-gray-500 mt-2">
            Are you sure you want to delete <strong>{deletingStaff.full_name}</strong>?
            This action cannot be undone.
          </p>
        </div>
        <div className="flex gap-3 p-6 pt-0">
          <button
            onClick={() => setDeletingStaff(null)}
            className="flex-1 px-4 py-2 text-sm font-bold text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition-all"
          >
            Cancel
          </button>
          <button
            onClick={handleDelete}
            disabled={isDeleting}
            className="flex-1 px-4 py-2 text-sm font-bold text-white bg-red-600 rounded-xl hover:bg-red-700 transition-all shadow-lg shadow-red-200 disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isDeleting
              ? <><Loader2 size={14} className="animate-spin" /> Deleting...</>
              : "Yes, Delete"
            }
          </button>
        </div>
      </div>
    </div>
  );

  // ── Root render ───────────────────────────────────────────────────────────

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {loading ? (
        <div className="flex flex-col items-center justify-center py-24 bg-white border border-gray-100 rounded-2xl shadow-sm">
          <div className="flex items-center gap-3 text-gray-500">
            <Users className="text-gray-300" size={24} />
            <span className="text-sm font-medium tracking-wide uppercase">
              Fetching Staff Database...
            </span>
          </div>
        </div>
      ) : (
        <>
          {header}
          {activeTab === 'staff' ? staffsTable : activeTab === 'pending' ? pendingTable : pendingRidersTable}
          {previewModal}
          {editModal}
          {reviewRiderModal}
          {deleteModal}
        </>
      )}
    </div>
  );
}