'use client';

import { useState, useEffect } from 'react';
import {
    createStaffInvitation,
    sendInvitationEmail,
    fetchPendingInvitations,
    cancelInvitation,
    fetchStaffs,
    fetchStoreRoles,
    editStoreStaff,
} from './controller/staff';
import {
    Copy, UserPlus, CheckCircle, X, Trash2, XCircle,
    Users, Search, Mail, Phone, Clock, Shield, Check, Pencil, Send
} from 'lucide-react';
import CustomSelect from '@/components/CustomSelect';
import { useAuth } from '@/contexts/AuthContext';
import { usePermission, PagePermissions } from '@/contexts/PermissionContext';
import { type Staff, type PendingInvitation, type Profile } from './controller/staff';

type TabType = 'verified' | 'pending-verification' | 'invitations';

export default function StoreManagementPage() {
    const { currentStore } = useAuth();
    const storeId = currentStore?.id;
    const { hasPermission, loading: permissionLoading } = usePermission();
    const hasViewPermission = hasPermission('view', PagePermissions.STORE_STAFF);
    const hasEditPermission = hasPermission('edit', PagePermissions.STORE_STAFF);

    const [activeTab, setActiveTab] = useState<TabType>('verified');
    const [loading, setLoading] = useState(true);

    const [allStaff, setAllStaff] = useState<Staff[]>([]);
    const [pendingInvitations, setPendingInvitations] = useState<PendingInvitation[]>([]);
    const [availableRoles, setAvailableRoles] = useState<string[]>([]);
    const [searchTerm, setSearchTerm] = useState("");

    const [showInviteModal, setShowInviteModal] = useState(false);
    const [showSuccessModal, setShowSuccessModal] = useState(false);

    const [inviteForm, setInviteForm] = useState({ full_name: '', email: '', phone: '', role: '' });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [invitationUrl, setInvitationUrl] = useState<string>('');
    const [invitedEmail, setInvitedEmail] = useState<string>('');
    const [invitationEmailSent, setInvitationEmailSent] = useState<boolean>(true);
    const [invitationEmailError, setInvitationEmailError] = useState<string>('');
    const [sendingEmailForId, setSendingEmailForId] = useState<string | null>(null);
    const [copiedId, setCopiedId] = useState<string | null>(null);

    // Edit role state
    const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
    const [editingRole, setEditingRole] = useState<string>('');
    const [isSavingRole, setIsSavingRole] = useState(false);

    useEffect(() => {
        if (storeId) {
            loadData(storeId);
        } else {
            setLoading(false);
        }
    }, [storeId]);

    const loadData = async (id: string) => {
        setLoading(true);
        try {
            const [invitationsResult, staffResult, rolesResult] = await Promise.all([
                fetchPendingInvitations(id),
                fetchStaffs(id),
                fetchStoreRoles(),
            ]);

            if (invitationsResult.success) setPendingInvitations(invitationsResult.data || []);
            if (staffResult.success) setAllStaff(staffResult.data || []);
            if (rolesResult.success) {
                const roles = rolesResult.data || [];
                setAvailableRoles(roles);
                // Set default role for invite form
                if (roles.length > 0) setInviteForm(f => ({ ...f, role: f.role || roles[0] }));
            }
        } catch (error) {
            console.error("Failed to load staff data", error);
        } finally {
            setLoading(false);
        }
    };

    // Set default role when modal opens and roles are already loaded
    const openInviteModal = () => {
        setInviteForm(f => ({ ...f, role: f.role || availableRoles[0] || '' }));
        setShowInviteModal(true);
    };

    const handleInviteStaff = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!storeId) {
            alert("Store information is missing. Please refresh.");
            return;
        }
        if (!inviteForm.role) {
            alert("Please select a role.");
            return;
        }

        setIsSubmitting(true);

        try {
            const result = await createStaffInvitation({
                full_name: inviteForm.full_name,
                email: inviteForm.email,
                phone: inviteForm.phone,
                role: inviteForm.role,
                store_id: storeId,
            });

            if (result.success) {
                setInvitationUrl(result.data.invitation_url);
                setInvitedEmail(inviteForm.email);
                setInvitationEmailSent(result.data.email_sent);
                setInvitationEmailError(result.data.email_error || '');
                setShowSuccessModal(true);
                setShowInviteModal(false);
                setInviteForm({ full_name: '', email: '', phone: '', role: availableRoles[0] || '' });
                loadData(storeId);
            } else {
                alert(result.error || 'Failed to create invitation');
            }
        } catch (error) {
            alert(error instanceof Error ? error.message : 'An error occurred');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleCopyInvitationUrl = async (invitationId: string) => {
        const finalUrl = `${window.location.origin}/signup/${invitationId}`;

        if (finalUrl) {
            await navigator.clipboard.writeText(finalUrl);
            setCopiedId(invitationId);
            setTimeout(() => setCopiedId(null), 2000);
        }
    };

    const handleCancelInvitation = async (invitationId: string) => {
        if (!storeId) return;
        if (!confirm('Are you sure you want to cancel this invitation?')) return;

        const result = await cancelInvitation(invitationId);
        if (result.success) loadData(storeId);
        else alert(result.error || 'Failed to cancel invitation');
    };

    const handleSendInvitationEmail = async ({
        id,
        email,
        fullName,
        invitationLink,
        role,
        invitationStoreId,
    }: {
        id: string;
        email: string;
        fullName?: string;
        invitationLink: string;
        role?: string;
        invitationStoreId?: string;
    }) => {
        setSendingEmailForId(id);
        try {
            const result = await sendInvitationEmail({
                email,
                full_name: fullName,
                invitation_url: invitationLink,
                role,
                store_id: invitationStoreId,
            });

            if (result.success) {
                alert(`Invitation email sent to ${email}.`);
                return;
            }

            alert(result.error || 'Failed to send invitation email');
        } catch (error) {
            alert(error instanceof Error ? error.message : 'An error occurred while sending the invitation email');
        } finally {
            setSendingEmailForId(null);
        }
    };

    const handleStartEditRole = (staff: Staff) => {
        setEditingStaffId(staff.profile.id);
        setEditingRole(staff.profile.role);
    };

    const handleCancelEditRole = () => {
        setEditingStaffId(null);
        setEditingRole('');
    };

    const handleSaveRole = async (staff: Staff) => {
        if (!editingRole || editingRole === staff.profile.role) {
            handleCancelEditRole();
            return;
        }
        setIsSavingRole(true);
        try {
            const updatedProfile: Profile = { ...staff.profile, role: editingRole };
            const result = await editStoreStaff(updatedProfile);
            if (result.success) {
                // Optimistically update local state
                setAllStaff(prev => prev.map(s =>
                    s.profile.id === staff.profile.id
                        ? { ...s, profile: { ...s.profile, role: editingRole } }
                        : s
                ));
                handleCancelEditRole();
            } else {
                alert(result.error || 'Failed to update role');
            }
        } catch (error) {
            alert(error instanceof Error ? error.message : 'An error occurred');
        } finally {
            setIsSavingRole(false);
        }
    };

    // Split staff by is_verified
    const verifiedStaff = allStaff.filter(s => s.is_verified === true);
    const pendingVerificationStaff = allStaff.filter(s => s.is_verified !== true);

    const getFilteredData = () => {
        const lowerSearch = searchTerm.toLowerCase();
        if (activeTab === 'verified') {
            return verifiedStaff.filter(s =>
                s.profile?.full_name?.toLowerCase().includes(lowerSearch) ||
                s.profile?.phone?.toLowerCase().includes(lowerSearch)
            );
        } else if (activeTab === 'pending-verification') {
            return pendingVerificationStaff.filter(s =>
                s.profile?.full_name?.toLowerCase().includes(lowerSearch) ||
                s.profile?.phone?.toLowerCase().includes(lowerSearch)
            );
        } else {
            return pendingInvitations.filter(i =>
                i.full_name?.toLowerCase().includes(lowerSearch) ||
                i.email?.toLowerCase().includes(lowerSearch)
            );
        }
    };

    const filteredList = getFilteredData();

    if (permissionLoading) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="w-8 h-8 border-4 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    if (!hasViewPermission) {
        return (
            <div className="flex flex-col items-center justify-center h-full text-center">
                <XCircle size={48} className="text-red-400 mb-3" />
                <h2 className="text-lg font-bold text-gray-900">Access denied</h2>
                <p className="text-sm text-gray-500">You don&apos;t have permission to view staff management.</p>
            </div>
        );
    }

    if (!currentStore && !loading) {
        return <div className="p-6 text-center text-gray-500">Please select a store to manage staff.</div>;
    }

    const header = (
        <div className="flex flex-col gap-6 mb-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Staff Management</h1>
                    <p className="text-gray-500 text-sm mt-1">
                        Store: <span className="font-bold text-[var(--accent)]">{currentStore?.name}</span>
                    </p>
                </div>
                {hasEditPermission && (
                    <button
                        onClick={openInviteModal}
                        disabled={!storeId}
                        className="flex items-center gap-2 bg-[var(--accent)] text-white px-5 py-2.5 rounded-xl font-bold hover:bg-black transition-all shadow-lg shadow-[var(--accent)]/20 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <UserPlus size={20} /> Invite Staff
                    </button>
                )}
            </div>

            <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-white p-2 rounded-xl border border-gray-100 shadow-sm">
                <div className="flex bg-gray-100 p-1 rounded-lg w-full md:w-auto">
                    <button
                        onClick={() => setActiveTab('verified')}
                        className={`flex-1 md:flex-none px-4 py-2 text-sm font-bold rounded-md transition-all ${activeTab === 'verified'
                            ? 'bg-white text-gray-900 shadow-sm'
                            : 'text-gray-500 hover:text-gray-700'
                            }`}
                    >
                        Verified Staff ({verifiedStaff.length})
                    </button>
                    <button
                        onClick={() => setActiveTab('pending-verification')}
                        className={`flex-1 md:flex-none px-4 py-2 text-sm font-bold rounded-md transition-all ${activeTab === 'pending-verification'
                            ? 'bg-white text-gray-900 shadow-sm'
                            : 'text-gray-500 hover:text-gray-700'
                            }`}
                    >
                        Pending Verification ({pendingVerificationStaff.length})
                    </button>
                    <button
                        onClick={() => setActiveTab('invitations')}
                        className={`flex-1 md:flex-none px-4 py-2 text-sm font-bold rounded-md transition-all ${activeTab === 'invitations'
                            ? 'bg-white text-gray-900 shadow-sm'
                            : 'text-gray-500 hover:text-gray-700'
                            }`}
                    >
                        Pending Invites ({pendingInvitations.length})
                    </button>
                </div>

                <div className="relative group w-full md:w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[var(--accent)] transition-colors" size={18} />
                    <input
                        type="text"
                        placeholder="Search staff..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-[var(--accent)] outline-none transition-all text-base min-h-[48px]"
                    />
                </div>
            </div>
        </div>
    );

    const activeTable = (
        <div className="overflow-x-auto border border-gray-100 rounded-xl bg-white shadow-sm custom-scrollbar">
            <table className="w-full text-left border-collapse min-w-[700px]">
                <thead>
                    <tr className="bg-gray-50/50 text-gray-500 text-xs font-bold uppercase tracking-wider border-b border-gray-100">
                        <th className="px-6 py-4">Staff Name</th>
                        <th className="px-6 py-4">Contact</th>
                        <th className="px-6 py-4">Role</th>
                        <th className="px-6 py-4">Status</th>
                        <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                    {filteredList.length > 0 ? (filteredList as Staff[]).map((staff) => {
                        const isEditing = editingStaffId === staff.profile?.id;
                        return (
                            <tr key={staff.profile?.id} className="hover:bg-gray-50 transition-colors">
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-3">
                                        <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold">
                                            {staff.profile?.full_name?.charAt(0) || <Users size={18} />}
                                        </div>
                                        <span className="font-semibold text-gray-900">{staff.profile?.full_name}</span>
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-sm text-gray-600">
                                    <div className="flex flex-col gap-1">
                                        <span className="flex items-center gap-2">
                                            <Phone size={12} className="text-gray-400" />
                                            {staff.profile?.phone || 'N/A'}
                                        </span>
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    {isEditing ? (
                                        <CustomSelect
                                            value={editingRole}
                                            onChange={setEditingRole}
                                            options={availableRoles.map(role => ({ value: role, label: role }))}
                                            className="min-w-[140px]"
                                        />
                                    ) : (
                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-100">
                                            <Shield size={12} className="mr-1" />
                                            {staff.profile?.role}
                                        </span>
                                    )}
                                </td>
                                <td className="px-6 py-4">
                                    {staff.is_verified ? (
                                        <span className="inline-flex items-center gap-1 text-xs font-bold text-green-600 bg-green-50 px-2 py-1 rounded-lg border border-green-100">
                                            <div className="w-1.5 h-1.5 rounded-full bg-green-600 animate-pulse"></div>
                                            Verified
                                        </span>
                                    ) : (
                                        <span className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 bg-orange-50 px-2 py-1 rounded-lg border border-orange-100">
                                            <div className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse"></div>
                                            Pending Verification
                                        </span>
                                    )}
                                </td>
                                <td className="px-6 py-4 text-right">
                                    {isEditing ? (
                                        <div className="flex justify-end gap-2">
                                            <button
                                                onClick={() => handleSaveRole(staff)}
                                                disabled={isSavingRole}
                                                className="p-2 text-white bg-[var(--accent)] hover:bg-black rounded-lg transition-colors disabled:opacity-50"
                                                title="Save Role"
                                            >
                                                <Check size={16} />
                                            </button>
                                            <button
                                                onClick={handleCancelEditRole}
                                                disabled={isSavingRole}
                                                className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                                                title="Cancel"
                                            >
                                                <X size={16} />
                                            </button>
                                        </div>
                                    ) : hasEditPermission ? (
                                        <button
                                            onClick={() => handleStartEditRole(staff)}
                                            className="p-2 text-gray-400 hover:text-[var(--accent)] hover:bg-blue-50 rounded-lg transition-colors"
                                            title="Edit Role"
                                        >
                                            <Pencil size={16} />
                                        </button>
                                    ) : null}
                                </td>
                            </tr>
                        );
                    }) : (
                        <tr>
                            <td colSpan={5} className="px-6 py-12 text-center text-gray-400 italic">
                                No active staff found.
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
    );

    const pendingTable = (
        <div className="overflow-x-auto border border-gray-100 rounded-xl bg-white shadow-sm custom-scrollbar">
            <table className="w-full text-left border-collapse min-w-[700px]">
                <thead>
                    <tr className="bg-gray-50/50 text-gray-500 text-xs font-bold uppercase tracking-wider border-b border-gray-100">
                        <th className="px-6 py-4">Invitee</th>
                        <th className="px-6 py-4">Sent To</th>
                        <th className="px-6 py-4">Invited On</th>
                        <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                    {filteredList.length > 0 ? (filteredList as PendingInvitation[]).map((invitation) => (
                        <tr key={invitation.id} className="hover:bg-gray-50 transition-colors">
                            <td className="px-6 py-4">
                                <div className="flex items-center gap-3">
                                    <div className="h-10 w-10 rounded-full bg-orange-100 flex items-center justify-center text-orange-600 font-bold">
                                        {invitation.full_name?.charAt(0)}
                                    </div>
                                    <span className="font-semibold text-gray-900">{invitation.full_name}</span>
                                </div>
                            </td>
                            <td className="px-6 py-4 text-sm text-gray-600">
                                <div className="flex flex-col gap-1">
                                    <span className="flex items-center gap-2"><Mail size={12} className="text-gray-400" /> {invitation.email}</span>
                                    {invitation.phone && <span className="flex items-center gap-2"><Phone size={12} className="text-gray-400" /> {invitation.phone}</span>}
                                </div>
                            </td>
                            <td className="px-6 py-4 text-sm text-gray-500">
                                <div className="flex items-center gap-2">
                                    <Clock size={14} className="text-gray-400" />
                                    {new Date(invitation.created_at).toLocaleDateString()}
                                </div>
                            </td>
                            <td className="px-6 py-4 text-right">
                                <div className="flex justify-end gap-2">
                                    {hasEditPermission && (
                                        <button
                                            onClick={() => handleSendInvitationEmail({
                                                id: invitation.id,
                                                email: invitation.email,
                                                fullName: invitation.full_name,
                                                invitationLink: `${window.location.origin}/signup/${invitation.id}`,
                                                invitationStoreId: invitation.store_id,
                                            })}
                                            disabled={sendingEmailForId === invitation.id}
                                            className="p-2 text-gray-400 hover:text-[var(--accent)] hover:bg-[var(--accent)]/10 rounded-lg transition-colors"
                                            title="Send via Email"
                                        >
                                            <Send size={18} />
                                        </button>
                                    )}
                                    <button
                                        onClick={() => handleCopyInvitationUrl(invitation.id)}
                                        className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors relative group"
                                        title="Copy Link"
                                    >
                                        {copiedId === invitation.id ? <Check size={18} className="text-green-600" /> : <Copy size={18} />}
                                    </button>
                                    {hasEditPermission && (
                                        <button
                                            onClick={() => handleCancelInvitation(invitation.id)}
                                            className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                            title="Revoke Invitation"
                                        >
                                            <Trash2 size={18} />
                                        </button>
                                    )}
                                </div>
                            </td>
                        </tr>
                    )) : (
                        <tr>
                            <td colSpan={4} className="px-6 py-12 text-center text-gray-400 italic">
                                No pending invitations found.
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
    );

    const inviteModal = showInviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl w-full max-w-md shadow-xl animate-in fade-in zoom-in duration-200">
                <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50 rounded-t-2xl">
                    <h3 className="font-bold text-gray-900">Invite New Staff</h3>
                    <button onClick={() => setShowInviteModal(false)} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
                </div>
                <form onSubmit={handleInviteStaff}>
                    <div className="p-6 space-y-4">
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Full Name</label>
                            <div className="relative">
                                <Users className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                                <input
                                    type="text"
                                    required
                                    value={inviteForm.full_name}
                                    onChange={(e) => setInviteForm({ ...inviteForm, full_name: e.target.value })}
                                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--accent)] outline-none"
                                    placeholder="Jane Doe"
                                />
                            </div>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Email Address</label>
                            <div className="relative">
                                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                                <input
                                    type="email"
                                    required
                                    value={inviteForm.email}
                                    onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--accent)] outline-none"
                                    placeholder="jane@example.com"
                                />
                            </div>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Phone Number (Optional)</label>
                            <div className="relative">
                                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                                <input
                                    type="tel"
                                    value={inviteForm.phone}
                                    onChange={(e) => setInviteForm({ ...inviteForm, phone: e.target.value })}
                                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[var(--accent)] outline-none"
                                    placeholder="+63 9XX..."
                                />
                            </div>
                        </div>
                        <div className="relative z-10">
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Role</label>
                            <CustomSelect
                                value={inviteForm.role}
                                onChange={(val) => setInviteForm({ ...inviteForm, role: val })}
                                options={
                                    availableRoles.length > 0
                                        ? availableRoles.map(role => ({ value: role, label: role }))
                                        : [{ value: '', label: 'Loading roles...' }]
                                }
                                disabled={availableRoles.length === 0}
                            />
                        </div>
                    </div>
                    <div className="p-6 pt-0 flex gap-3">
                        <button type="button" onClick={() => setShowInviteModal(false)} className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-gray-600 font-bold hover:bg-gray-50 transition-all">Cancel</button>
                        <button type="submit" disabled={isSubmitting || availableRoles.length === 0} className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--accent)] text-white font-bold hover:bg-black transition-all shadow-lg shadow-[var(--accent)]/20 disabled:opacity-50">
                            {isSubmitting ? 'Sending...' : 'Send Invite'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );

    const successModal = showSuccessModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl w-full max-w-md shadow-xl overflow-hidden animate-in fade-in zoom-in duration-200 text-center p-8">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <CheckCircle className="text-green-600" size={32} />
                </div>
                <h3 className="text-2xl font-bold text-gray-900 mb-2">
                    {invitationEmailSent ? 'Invitation Sent!' : 'Invitation Created'}
                </h3>
                <p className="text-gray-600 mb-6">
                    {invitationEmailSent
                        ? 'The invitation was sent by email successfully. You can copy the link as backup.'
                        : `Invitation was created, but email sending failed${invitationEmailError ? `: ${invitationEmailError}` : '.'}`}
                </p>

                {invitedEmail && (
                    <button
                        onClick={() => handleSendInvitationEmail({
                            id: 'success-modal',
                            email: invitedEmail,
                            invitationLink: invitationUrl,
                            invitationStoreId: storeId,
                        })}
                        disabled={sendingEmailForId === 'success-modal'}
                        className="w-full mb-4 inline-flex items-center justify-center gap-2 py-3 bg-[var(--accent)] text-white font-bold rounded-xl hover:bg-black transition-all"
                    >
                        <Send size={18} /> {sendingEmailForId === 'success-modal' ? 'Sending...' : `Resend to ${invitedEmail}`}
                    </button>
                )}

                <div className="flex items-center gap-2 p-3 bg-gray-50 border border-gray-200 rounded-xl mb-6">
                    <input
                        type="text"
                        readOnly
                        value={invitationUrl}
                        className="bg-transparent flex-1 text-sm text-gray-600 outline-none w-full"
                    />
                    <button
                        onClick={() => {
                            navigator.clipboard.writeText(invitationUrl);
                            setCopiedId('modal-copy');
                            setTimeout(() => setCopiedId(null), 2000);
                        }}
                        className="p-2 text-[var(--accent)] hover:bg-[var(--accent)]/10 rounded-lg transition-colors"
                    >
                        {copiedId === 'modal-copy' ? <CheckCircle size={20} /> : <Copy size={20} />}
                    </button>
                </div>

                <button
                    onClick={() => {
                        setShowSuccessModal(false);
                        setInvitationUrl('');
                        setInvitedEmail('');
                        setInvitationEmailSent(true);
                        setInvitationEmailError('');
                    }}
                    className="w-full py-3 bg-gray-900 text-white font-bold rounded-xl hover:bg-black transition-all"
                >
                    Done
                </button>
            </div>
        </div>
    );

    return (
        <div className="p-6 max-w-7xl mx-auto">
            {loading ? (
                <div className="flex flex-col items-center justify-center py-24 bg-white border border-gray-100 rounded-2xl shadow-sm">
                    <div className="flex items-center gap-3 text-gray-500">
                        <Users className="text-gray-300 animate-pulse" size={24} />
                        <span className="text-sm font-medium tracking-wide uppercase">Loading Data...</span>
                    </div>
                </div>
            ) : (
                <>
                    {header}
                    {activeTab === 'invitations' ? pendingTable : activeTable}
                    {inviteModal}
                    {successModal}
                </>
            )}
        </div>
    );
}