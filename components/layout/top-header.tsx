"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { MagnifyingGlass, Bell } from "@phosphor-icons/react/dist/ssr";
import {
  useReadNotificationIds,
  useRecentSearches,
} from "@/lib/user-preferences";
import { LogoutConfirmationModal } from "@/components/shared/logout-confirmation-modal";
import { UserProfileMenu } from "@/components/layout/user-profile-menu";
import { NotificationDrawer } from "@/components/layout/notification-drawer";
import { GlobalSearchModal } from "@/components/layout/global-search-modal";
import type { TopHeaderUser } from "@/types/dashboard.types";
import type { AppNotificationItem } from "@/types/notification.types";

export type { TopHeaderUser };

interface TopHeaderProps {
  user?: TopHeaderUser;
  notifications?: AppNotificationItem[];
  notificationCount?: number;
  searchPlaceholder?: string;
  onSearchChange?: (query: string) => void;
  className?: string;
}

const DEFAULT_ADMIN_USER: TopHeaderUser = {
  name: "Admin",
  role: "Administrator",
  avatarText: "AD",
};

const EMPTY_NOTIFICATIONS: AppNotificationItem[] = [];
const DEFAULT_SEARCH_PLACEHOLDER = "Search tickets, RIS, vehicles, drivers...";

export function TopHeader({
  user = DEFAULT_ADMIN_USER,
  notifications = EMPTY_NOTIFICATIONS,
  notificationCount,
  searchPlaceholder = DEFAULT_SEARCH_PLACEHOLDER,
  onSearchChange,
  className = "",
}: TopHeaderProps) {
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const isDriverRole = user.roleKey === "driver";
  const userStorageKey = user.employeeId || user.email || user.name;
  const [readIds, markAsRead] = useReadNotificationIds(userStorageKey);
  const { recentSearches, addRecentSearch, removeRecentSearch } =
    useRecentSearches(userStorageKey);

  useEffect(() => {
    if (isDriverRole) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isDriverRole]);

  const unreadCount = useMemo(() => {
    if (notifications.length === 0 && typeof notificationCount === "number") {
      return notificationCount;
    }
    const readSet = new Set(readIds);
    return notifications.filter((item) => !readSet.has(item.id)).length;
  }, [notifications, readIds, notificationCount]);

  return (
    <header
      className={`h-14 bg-primary text-primary-foreground px-3 sm:px-6 flex items-center justify-between gap-2 shadow-xs shrink-0 ${className}`}
    >
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <div className="size-8 rounded-full bg-white flex items-center justify-center p-1 shadow-xs shrink-0 overflow-hidden">
          <Image
            src="/logo.svg"
            alt="PGSO Provincial Seal"
            width={32}
            height={32}
            className="size-full object-contain"
            priority
          />
        </div>
        <span className="font-bold text-xs sm:text-base tracking-wider text-primary-foreground">
          PGSO-VTIRMS
        </span>
      </div>

      {!isDriverRole && (
        <div className="flex-1 min-w-0 max-w-xs sm:max-w-xl mx-1 sm:mx-4 md:mx-8">
          <button
            type="button"
            suppressHydrationWarning
            onClick={() => setIsSearchOpen(true)}
            aria-label="Open global search"
            className="relative flex items-center h-10 pl-9 pr-3 sm:pr-4 rounded-full bg-card text-xs sm:text-sm shadow-xs w-full text-left cursor-pointer hover:bg-card/95 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground"
          >
            <MagnifyingGlass className="absolute left-3 size-4 text-muted-foreground pointer-events-none" />
            <span
              className={`truncate ${
                searchQuery ? "text-foreground font-medium" : "text-muted-foreground"
              }`}
            >
              {searchQuery || searchPlaceholder}
            </span>
          </button>
        </div>
      )}

      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        <button
          type="button"
          suppressHydrationWarning
          onClick={() => setIsNotifOpen(true)}
          aria-label="Open notifications"
          className="relative size-10 flex items-center justify-center text-primary-foreground/90 hover:text-primary-foreground hover:bg-primary-foreground/10 transition-all duration-150 ease-out cursor-pointer shrink-0 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground rounded-lg"
        >
          <Bell className="size-5" />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 min-w-4 h-4 px-1 bg-primary-foreground text-primary text-[11px] font-bold font-mono tabular-nums rounded-full flex items-center justify-center shadow-xs">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>

        <UserProfileMenu
          user={user}
          onRequestLogout={() => setIsLogoutModalOpen(true)}
        />
      </div>

      {!isDriverRole && (
        <GlobalSearchModal
          open={isSearchOpen}
          onOpenChange={setIsSearchOpen}
          query={searchQuery}
          onQueryChange={(next) => {
            setSearchQuery(next);
            onSearchChange?.(next);
          }}
          userKey={userStorageKey}
          roleKey={user.roleKey}
          recentSearches={recentSearches}
          onSelectRecent={(term) => {
            setSearchQuery(term);
            onSearchChange?.(term);
          }}
          onRemoveRecent={removeRecentSearch}
          onCommitSearch={addRecentSearch}
          searchPlaceholder={searchPlaceholder}
        />
      )}

      <NotificationDrawer
        open={isNotifOpen}
        onOpenChange={setIsNotifOpen}
        notifications={notifications}
        readIds={readIds}
        onMarkRead={markAsRead}
      />

      <LogoutConfirmationModal
        open={isLogoutModalOpen}
        onOpenChange={setIsLogoutModalOpen}
      />
    </header>
  );
}
