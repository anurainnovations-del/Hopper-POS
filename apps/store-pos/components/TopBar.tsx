"use client";

import { useState, useEffect } from "react";
import MenuBurger from "@/components/icons/MenuBurger";
import UserIcon from "@/components/icons/UserIcon";
import CalendarIcon from "@/components/icons/CalendarIcon";
import ClockIcon from "@/components/icons/ClockIcon";
import { useDrawer } from "@/components/Drawer";
import { useAuth } from "@/contexts/AuthContext";
import NotificationBell from "@/components/NotificationBell";
import PersistentStockAlerts from "@/components/PersistentStockAlerts";
import OfflineSyncManager from "@/components/OfflineSyncManager";
import { PagePermissions, usePermission } from "@/contexts/PermissionContext";

interface TopBarProps {
    title?: string;
    icon?: React.ReactNode;
}

export default function TopBar({ title, icon }: TopBarProps) {
    const { toggle: toggleDrawer } = useDrawer();
    const { profile } = useAuth();
    const { hasPermission, loading: permissionLoading } = usePermission();
    const [currentDate, setCurrentDate] = useState("");
    const [currentTime, setCurrentTime] = useState("");

    const canSeeStockNotifications = !permissionLoading && (
        hasPermission('view', PagePermissions.INVENTORY)
        || hasPermission('edit', PagePermissions.INVENTORY)
    );

    // Update time every second
    useEffect(() => {
        const updateDateTime = () => {
            const now = new Date();

            // Format date: e.g., "Feb 2, 2026"
            const dateOptions: Intl.DateTimeFormatOptions = {
                month: "short",
                day: "numeric",
                year: "numeric",
            };
            setCurrentDate(now.toLocaleDateString("en-US", dateOptions));

            // Format time: e.g., "10:50 AM"
            const timeOptions: Intl.DateTimeFormatOptions = {
                hour: "numeric",
                minute: "2-digit",
                hour12: true,
            };
            setCurrentTime(now.toLocaleTimeString("en-US", timeOptions));
        };

        updateDateTime();
        const interval = setInterval(updateDateTime, 1000);

        return () => clearInterval(interval);
    }, []);

    // Extract user display name from profile
    const userDisplayName = profile?.full_name || "User";

    return (
        <div className="flex-shrink-0">
            <div className="flex items-center justify-between h-[90px] w-full">
                <div className="flex items-center gap-2 sm:gap-4 flex-1 overflow-x-auto">
                    {/* Menu Button */}
                    <button
                        onClick={toggleDrawer}
                        className="ml-6 my-[17px] h-14 w-14 min-w-14 bg-[var(--primary)] rounded-xl flex justify-center items-center hover:scale-110 hover:shadow-lg transition-all cursor-pointer flex-shrink-0"
                    >
                        <MenuBurger className="text-[var(--secondary)]" />
                    </button>

                    {/* User Info */}
                    <div className="relative group">
                        <div className="flex-shrink-0 min-w-[30px] h-[56px] px-3 py-3 text-center flex bg-[var(--primary)] rounded-xl text-[var(--secondary)] gap-3 items-center font-medium text-sm border border-[var(--border-color)]">
                            <span className="w-9 h-9 bg-[var(--light-accent)] rounded-full flex items-center justify-center text-[var(--accent)]">
                                <UserIcon />
                            </span>
                            <span className="hidden sm:inline-block">{userDisplayName}</span>
                        </div>
                    </div>

                    {/* Date Display */}
                    <div className="hidden md:flex flex-shrink-0 min-w-[30px] h-[56px] px-3 py-3 text-center bg-[var(--primary)] rounded-xl text-[var(--secondary)] gap-3 items-center font-medium text-sm border border-[var(--border-color)]">
                        <span className="w-9 h-9 bg-[var(--light-accent)] rounded-full flex items-center justify-center text-[var(--accent)]">
                            <CalendarIcon />
                        </span>
                        <span>{currentDate}</span>
                    </div>

                    <span className="hidden sm:inline text-[var(--secondary)]">-</span>

                    {/* Time Display */}
                    <div className="flex-shrink-0 min-w-[8rem] h-[56px] px-3 py-3 text-center flex bg-[var(--primary)] rounded-xl text-[var(--secondary)] gap-3 items-center font-medium text-sm border border-[var(--border-color)]">
                        <span className="w-9 h-9 pl-[2px] bg-[var(--light-accent)] rounded-full flex items-center justify-center text-[var(--accent)] font-bold text-sm">
                            <ClockIcon />
                        </span>
                        <div className="flex flex-row items-center gap-2">
                            <span className="bg-[var(--success)]/20 size-3 border-2 border-[var(--success)] border-dashed rounded-full shadow-sm animate-spin" />
                            <span className="animate-pulse">{currentTime}</span>
                        </div>
                    </div>

                    {/* Notification Bell */}
                    {canSeeStockNotifications && <NotificationBell />}
                </div>
            </div>

            {/* Global Stock Alerts injected here so they overlay all screens */}
            {canSeeStockNotifications && <PersistentStockAlerts />}

            {/* Global Background Worker for resyncing POS orders after internet loss */}
            <OfflineSyncManager />

            {/* Page Title */}
            {title && (
                <div className="flex items-center justify-start ml-6 mt-[8px] py-[4px]">
                    {icon}
                    <h1 className="text-[var(--secondary)] text-2xl font-bold">
                        {title}
                    </h1>
                </div>
            )}
        </div>
    );
}
