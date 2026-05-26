'use client';

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useState, useMemo, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
	LayoutDashboard,
	Package,
	ClipboardList,
	Settings,
	LogOut,
	Store,
	ChevronDown,
	ShoppingBag,
	Users,
	Loader2,
	Beaker,
	ScrollText,
	SlidersHorizontal,
	BarChart3,
	ChefHat,
	Tag,
	Wallet,
} from "lucide-react";
import { PagePermissions } from "@/contexts/PermissionContext";
import { isAdminRole } from '@hopper/types';
import { usePermission } from "@/contexts/PermissionContext";
import { toggleStoreOpen } from "@/services/storeService";

export interface NavItem {
	href: string;
	label: string;
	icon: React.ElementType;
	permission: string;
}

interface NavGroup {
	label: string;
	items: NavItem[];
}

// ── Store nav groups ──
const storeNavGroups: NavGroup[] = [
	{
		label: 'Main',
		items: [
			{ href: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: PagePermissions.DASHBOARD },
			{ href: 'store', label: 'Store POS', icon: Store, permission: PagePermissions.STORE_POS },
			{ href: 'inventory', label: 'Inventory', icon: Package, permission: PagePermissions.INVENTORY },
			{ href: 'ingredients', label: 'Kitchen', icon: ChefHat, permission: PagePermissions.INVENTORY },
			{ href: 'orders', label: 'Orders', icon: ClipboardList, permission: PagePermissions.ORDERS },
		],
	},
	{
		label: 'Management',
		items: [
			{ href: 'management', label: 'Staff', icon: Users, permission: PagePermissions.STORE_STAFF }, { href: 'audit-logs', label: 'Audit Logs', icon: ScrollText, permission: PagePermissions.AUDIT_LOGS }, { href: 'settings', label: 'Settings', icon: Settings, permission: PagePermissions.SETTINGS },
		],
	},
];

const adminNavGroups: NavGroup[] = [
	{
		label: 'Overview',
		items: [
			{ href: '/admin/analytics', label: 'Platform Analytics', icon: LayoutDashboard, permission: PagePermissions.DASHBOARD },
		]
	},
	{
		label: 'Catalog & Stores',
		items: [
			{ href: '/admin/stores', label: 'Manage Stores', icon: Store, permission: PagePermissions.STORES },
			{ href: '/admin/products', label: 'Product Catalog', icon: Package, permission: PagePermissions.PRODUCTS },
			{ href: '/admin/ingredients', label: 'Ingredients', icon: Beaker, permission: PagePermissions.PRODUCTS },
			{ href: '/admin/modifiers', label: 'Modifiers', icon: SlidersHorizontal, permission: PagePermissions.MODIFIERS },
			{ href: '/admin/inventory-monitoring', label: 'Inventory Monitor', icon: BarChart3, permission: PagePermissions.INVENTORY },
			{ href: '/admin/usage-reports', label: 'Global Usage', icon: ClipboardList, permission: PagePermissions.INVENTORY },
		],
	},
	{
		label: 'System',
		items: [
			{ href: '/admin/remittances', label: 'Remittances', icon: Wallet, permission: PagePermissions.MANAGEMENT },
			{ href: '/admin/management', label: 'User Management', icon: Users, permission: PagePermissions.MANAGEMENT },
			{ href: '/admin/roles', label: 'Role Management', icon: Users, permission: PagePermissions.ROLE_MANAGEMENT }, { href: '/admin/audit-logs', label: 'Audit Logs', icon: ScrollText, permission: PagePermissions.AUDIT_LOGS },],
	},
];

export default function SidebarNav() {
	const { logout, currentStore, stores, setCurrentStore, updateCurrentStore, profile } = useAuth();
	const { hasPermission } = usePermission();
	const canEditStore = hasPermission('edit', PagePermissions.SETTINGS);
	const [isLoggingOut, setIsLoggingOut] = useState(false);
	const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
	const [isTogglingOpen, setIsTogglingOpen] = useState(false);
	const [showToggleConfirm, setShowToggleConfirm] = useState(false);
	const [isStoreDropdownOpen, setIsStoreDropdownOpen] = useState(false);
	const storeDropdownRef = useRef<HTMLDivElement>(null);
	const router = useRouter();
	const pathname = usePathname();

	const isAdminRoute = pathname?.startsWith('/admin') ?? false;
	const isOnStoreRoute = !isAdminRoute && pathname !== '/';

	useEffect(() => {
		const handleClickOutside = (event: MouseEvent) => {
			if (storeDropdownRef.current && !storeDropdownRef.current.contains(event.target as Node)) {
				setIsStoreDropdownOpen(false);
			}
		};
		if (isStoreDropdownOpen) {
			document.addEventListener("mousedown", handleClickOutside);
		}
		return () => document.removeEventListener("mousedown", handleClickOutside);
	}, [isStoreDropdownOpen]);

	const handleLogout = async () => {
		if (isLoggingOut) return;
		setShowLogoutConfirm(false);
		setIsLoggingOut(true);
		try {
			await logout();
			router.push("/login");
		} catch (error) {
			console.error("Logout error:", error);
		} finally {
			setIsLoggingOut(false);
		}
	};

	const handleToggleStoreOpen = async () => {
		if (!currentStore || isTogglingOpen) return;
		setShowToggleConfirm(false);
		setIsTogglingOpen(true);
		try {
			const result = await toggleStoreOpen(
				currentStore.id,
				!currentStore.is_open,
				profile?.id
			);
			if (result.success && result.data) {
				updateCurrentStore(result.data);
			}
		} catch (error) {
			console.error("Toggle store error:", error);
		} finally {
			setIsTogglingOpen(false);
		}
	};

	const getStoreAwareHref = (page: string) => {
		if (page.startsWith('/')) return page;
		if (!currentStore) return `/${page}`;
		return `/${currentStore.id}/${page}`;
	};

	const isRouteActive = (itemHref: string) => {
		if (!pathname) return false;
		if (itemHref.startsWith('/')) return pathname.startsWith(itemHref);
		const pathSegments = pathname.split('/');
		return pathSegments.includes(itemHref);
	};

	// Build grouped, permission-filtered nav
	const visibleGroups = useMemo(() => {
		if (!profile?.role) return [];

		const isAdmin = isAdminRole(profile.role);
		const sourceGroups = isAdmin
			? (isAdminRoute ? adminNavGroups : storeNavGroups)
			: storeNavGroups;

		const filtered = sourceGroups
			.map(group => ({
				...group,
				items: group.items.filter(item => {
					const perm = item.permission;
					if (!perm) return true;
					return hasPermission('view', perm) || hasPermission('edit', perm);
				}),
			}))
			.filter(group => group.items.length > 0);

		return filtered;
	}, [profile, isAdminRoute, hasPermission]);

	// "Back to Admin" link for admin users on store routes
	const showBackToAdmin = useMemo(() => {
		if (!profile?.role) return false;
		return isAdminRole(profile.role) && isOnStoreRoute;
	}, [profile, isOnStoreRoute]);

	// Portal container for modals to escape sidebar overflow-hidden
	const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(null);
	useEffect(() => {
		setPortalContainer(document.body);
	}, []);

	return (
		<>
			<div className="h-full w-[280px] bg-[var(--primary)] border-r border-[var(--border-color)] shadow-xl xl:shadow-none flex flex-col transition-all duration-300">

				{/* ─── Brand Header ─── */}
				<div className="flex items-center gap-3 bg-accent px-6 py-5 text-white shrink-0">
					<div className="flex-none w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-sm">
						<Image src="/logo_placeholder.svg" width={24} height={24} alt="Hopper Logo" className="object-contain" />
					</div>
					<div>
						<h1 className="font-bold text-lg leading-none tracking-tight">Hopper POS</h1>
						<p className="text-xs font-medium opacity-80 mt-1 uppercase tracking-wider">
							{isAdminRoute ? 'Admin Panel' : 'Store POS'}
						</p>
					</div>
				</div>

				{/* ─── Store Selector (hidden on admin pages) ─── */}
				{!isAdminRoute && (
					<div className="p-4 border-b border-gray-100 shrink-0 space-y-3">
						<label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block px-1">
							Current Branch
						</label>

						{stores && stores.length > 1 ? (
							<div className="relative" ref={storeDropdownRef}>
								<button
									onClick={() => setIsStoreDropdownOpen(!isStoreDropdownOpen)}
									className="w-full flex items-center justify-between bg-gray-50 hover:bg-gray-100 border border-gray-200 text-base font-medium text-gray-700 px-3 py-3 rounded-xl transition-all focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30 focus:border-[var(--accent)] cursor-pointer min-h-[48px]"
								>
									<div className="flex items-center gap-2 overflow-hidden">
										<Store size={15} className="text-gray-400 shrink-0" />
										<span className="truncate">{currentStore?.name || 'Select Store'}</span>
									</div>
									<ChevronDown size={14} className={`text-gray-400 transition-transform ${isStoreDropdownOpen ? 'rotate-180' : ''}`} />
								</button>
								{isStoreDropdownOpen && (
									<div className="absolute z-50 left-0 right-0 top-full mt-2 bg-white border border-gray-100 rounded-xl shadow-xl overflow-hidden py-1">
										{stores.map((store) => (
											<button
												key={store.id}
												onClick={() => {
													setCurrentStore(store);
													setIsStoreDropdownOpen(false);
													router.push(`/${store.id}/dashboard`);
												}}
												className={`w-full text-left px-4 py-3 text-base min-h-[48px] font-medium transition-colors cursor-pointer ${currentStore?.id === store.id ? 'bg-[var(--accent)]/10 text-[var(--accent)]' : 'text-gray-700 hover:bg-gray-50'}`}
											>
												{store.name}
											</button>
										))}
									</div>
								)}
							</div>
						) : stores && stores.length === 1 ? (
							<div className="flex items-center gap-3 bg-gray-50 text-gray-700 px-3 py-2.5 rounded-xl border border-gray-100">
								<Store size={15} className="text-gray-400 shrink-0" />
								<span className="text-sm font-medium truncate">{currentStore?.name || stores[0]?.name}</span>
							</div>
						) : (
							<div className="flex items-center gap-3 bg-(--light-accent) text-secondary px-3 py-2.5 rounded-xl">
								<Store size={15} className="text-accent" />
								<span className="text-sm font-medium truncate">{currentStore?.name || 'No Stores'}</span>
							</div>
						)}

						{/* Store Open/Close Toggle */}
						{isOnStoreRoute && currentStore && (
							<button
								onClick={() => canEditStore && setShowToggleConfirm(true)}
								disabled={isTogglingOpen || !canEditStore}
								className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-gray-100 bg-white transition-all duration-200 ${!canEditStore ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-50'}`}
							>
								<div className="flex items-center gap-2">
									<div className={`w-2 h-2 rounded-full transition-colors duration-300 ${currentStore.is_open ? 'bg-green-500' : 'bg-red-400'}`} />
									<span className="text-xs font-semibold text-gray-600 uppercase tracking-wider">
										{currentStore.is_open ? 'Open' : 'Closed'}
									</span>
								</div>
								{isTogglingOpen ? (
									<Loader2 size={14} className="animate-spin text-gray-400" />
								) : (
									<div className={`relative w-8 h-4.5 rounded-full transition-colors duration-300 ${currentStore.is_open ? 'bg-green-500' : 'bg-gray-300'}`}>
										<div className={`absolute top-0.5 w-3.5 h-3.5 bg-white rounded-full shadow-sm transition-transform duration-300 ${currentStore.is_open ? 'translate-x-3.5' : 'translate-x-0.5'}`} />
									</div>
								)}
							</button>
						)}
					</div>
				)}

				{/* ─── Navigation Links (grouped) ─── */}
				<nav className="flex-1 overflow-y-auto custom-scrollbar py-4 px-3">
					{visibleGroups.map((group, groupIdx) => (
						<div key={group.label} className={groupIdx > 0 ? 'mt-5' : ''}>
							{/* Section label */}
							<p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest px-4 mb-2">
								{group.label}
							</p>
							{/* Separator line above (except first group) */}
							{groupIdx > 0 && <div className="border-t border-gray-100 mx-3 -mt-2 mb-2" />}
							<div className="space-y-0.5">
								{group.items.map((item) => {
									const isActive = isRouteActive(item.href);
									const Icon = item.icon;

									return (
										<Link
											key={item.href}
											href={getStoreAwareHref(item.href)}
											className={`flex items-center gap-3 px-4 py-2.5 text-sm font-medium rounded-xl transition-all duration-200 group relative ${isActive
												? 'bg-accent text-white shadow-md shadow-emerald-950/20'
												: 'text-gray-500 hover:bg-gray-50 hover:text-gray-900 hover:translate-x-0.5'
												}`}
										>
											<Icon
												size={18}
												strokeWidth={isActive ? 2.5 : 2}
												className={`transition-all duration-200 ${isActive ? 'opacity-100' : 'opacity-60 group-hover:opacity-100'}`}
											/>
											<span>{item.label}</span>
										</Link>
									);
								})}
							</div>
						</div>
					))}

					{/* Back to Admin — separated at bottom */}
					{showBackToAdmin && (
						<div className="mt-5 pt-3 border-t border-gray-100 mx-1">
							<Link
								href="/admin/stores"
								className="flex items-center gap-3 px-4 py-2.5 text-sm font-medium rounded-xl transition-all duration-200 group text-gray-500 hover:bg-gray-50 hover:text-gray-900 hover:translate-x-0.5"
							>
								<Store
									size={18}
									strokeWidth={2}
									className="opacity-60 group-hover:opacity-100 transition-all duration-200"
								/>
								<span>Back to Admin</span>
							</Link>
						</div>
					)}
				</nav>

				{/* ─── User Footer ─── */}
				<div className="p-4 border-t border-gray-100 bg-gray-50/50 shrink-0">
					<Link
						href={'profile'}
						className="flex items-center gap-3 mb-3 px-1"
					>
						<div className="w-9 h-9 rounded-full bg-linear-to-br from-gray-200 to-gray-300 flex items-center justify-center text-gray-600 text-sm font-bold shadow-sm shrink-0">
							{profile?.full_name?.charAt(0)?.toUpperCase() || 'U'}
						</div>
						<div className="flex-1 min-w-0">
							<p className="text-sm font-bold text-gray-900 truncate leading-tight">
								{profile?.full_name || 'Store Owner'}
							</p>
							<p className="text-[11px] text-gray-500 truncate capitalize leading-tight mt-0.5">
								{profile?.role?.replace('_', ' ').toLowerCase()}
							</p>
						</div>
					</Link>

					<button
						onClick={() => setShowLogoutConfirm(true)}
						disabled={isLoggingOut}
						className="w-full flex items-center justify-center gap-2 h-9 text-sm font-medium text-red-600 hover:bg-red-50 hover:text-red-700 bg-white border border-gray-200 hover:border-red-200 rounded-xl transition-all duration-200 active:scale-[0.97]"
					>
						<LogOut size={15} />
						{isLoggingOut ? 'Signing out...' : 'Sign Out'}
					</button>
				</div>
			</div>

			{/* Logout Confirmation Modal — portal */}
			{showLogoutConfirm && portalContainer && createPortal(
				<div className="fixed inset-0 z-100 flex items-center justify-center pos-overlay-in">
					<div className="absolute inset-0 bg-black/50" onClick={() => setShowLogoutConfirm(false)} />
					<div className="relative bg-white rounded-2xl shadow-2xl w-90 max-w-[90vw] overflow-hidden pos-modal-in">
						<div className="px-6 pt-6 pb-4 text-center">
							<div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-3">
								<LogOut size={24} className="text-red-500" />
							</div>
							<h3 className="text-lg font-bold text-gray-900">Sign Out?</h3>
							<p className="text-sm text-gray-500 mt-1">You&apos;ll need to sign in again to access the dashboard.</p>
						</div>
						<div className="flex gap-3 p-6 pt-2">
							<button
								onClick={() => setShowLogoutConfirm(false)}
								className="flex-1 py-2.5 px-4 border-2 border-gray-200 text-gray-700 rounded-xl font-semibold text-sm hover:bg-gray-50 transition-all cursor-pointer"
							>
								Cancel
							</button>
							<button
								onClick={handleLogout}
								disabled={isLoggingOut}
								className="flex-1 py-2.5 px-4 bg-red-500 text-white rounded-xl font-semibold text-sm hover:bg-red-600 transition-all flex items-center justify-center gap-2 cursor-pointer"
							>
								{isLoggingOut ? (
									<><Loader2 size={16} className="animate-spin" /> Signing out...</>
								) : 'Sign Out'}
							</button>
						</div>
					</div>
				</div>,
				portalContainer
			)}

			{/* Store Toggle Confirmation Modal — portal */}
			{showToggleConfirm && currentStore && portalContainer && createPortal(
				<div className="fixed inset-0 z-100 flex items-center justify-center pos-overlay-in">
					<div className="absolute inset-0 bg-black/50" onClick={() => setShowToggleConfirm(false)} />
					<div className="relative bg-white rounded-2xl shadow-2xl w-100 max-w-[90vw] overflow-hidden pos-modal-in">
						<div className="px-6 pt-6 pb-4 text-center">
							<div className={`w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-3 ${currentStore.is_open ? 'bg-red-50' : 'bg-green-50'}`}>
								<Store size={24} className={currentStore.is_open ? 'text-red-500' : 'text-green-500'} />
							</div>
							<h3 className="text-lg font-bold text-gray-900">
								{currentStore.is_open ? 'Close Store?' : 'Open Store?'}
							</h3>
							<p className="text-sm text-gray-500 mt-1">
								{currentStore.is_open
									? 'Customers will not be able to place new orders while the store is closed.'
									: 'Customers will be able to see your store and place orders.'}
							</p>
						</div>
						<div className="flex gap-3 p-6 pt-2">
							<button
								onClick={() => setShowToggleConfirm(false)}
								className="flex-1 py-2.5 px-4 border-2 border-gray-200 text-gray-700 rounded-xl font-semibold text-sm hover:bg-gray-50 transition-all cursor-pointer"
							>
								Cancel
							</button>
							<button
								onClick={handleToggleStoreOpen}
								disabled={isTogglingOpen}
								className={`flex-1 py-2.5 px-4 text-white rounded-xl font-semibold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer ${currentStore.is_open
									? 'bg-red-500 hover:bg-red-600'
									: 'bg-green-500 hover:bg-green-600'
									}`}
							>
								{isTogglingOpen ? (
									<><Loader2 size={16} className="animate-spin" /> Updating...</>
								) : currentStore.is_open ? 'Close Store' : 'Open Store'}
							</button>
						</div>
					</div>
				</div>,
				portalContainer
			)}
		</>
	);
}
