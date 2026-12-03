"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { MagnifyingGlass, Bell } from "@phosphor-icons/react/dist/ssr";
import {
  useNotificationSoundEnabled,
  useReadNotificationIds,
  useRecentSearches,
} from "@/lib/user-preferences";
import {
  playNotificationChime,
  primeNotificationAudio,
} from "@/lib/notification-sound";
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
  const [isSoundEnabled, setSoundEnabled] = useNotificationSoundEnabled();
  const [polledNotifications, setPolledNotifications] =
    useState<AppNotificationItem[] | null>(null);
  const [prevPropNotifications, setPrevPropNotifications] =
    useState<AppNotificationItem[]>(notifications);

  if (prevPropNotifications !== notifications) {
    setPrevPropNotifications(notifications);
    setPolledNotifications(null);
  }

  const liveNotifications = polledNotifications ?? notifications;

  const { recentSearches, addRecentSearch, removeRecentSearch } =
    useRecentSearches(userStorageKey);

  // Track notification IDs already seen in this session so we only chime on brand-new arrivals
  const knownNotifIdsRef = useRef<Set<string> | null>(null);
  const readIdsRef = useRef<string[]>(readIds);
  const soundEnabledRef = useRef<boolean>(isSoundEnabled);

  useEffect(() => {
    readIdsRef.current = readIds;
  }, [readIds]);

  useEffect(() => {
    soundEnabledRef.current = isSoundEnabled;
  }, [isSoundEnabled]);

  // Prime Web Audio on first user interaction
  useEffect(() => {
    return primeNotificationAudio();
  }, []);

  // Detect brand-new unread notifications arriving on navigation/refresh or polling
  useEffect(() => {
    if (knownNotifIdsRef.current === null) {
      knownNotifIdsRef.current = new Set(liveNotifications.map((n) => n.id));
      return;
    }
    const readSet = new Set(readIdsRef.current);
    const hasBrandNew = liveNotifications.some(
      (n) => !knownNotifIdsRef.current!.has(n.id) && !readSet.has(n.id)
    );
    for (const n of liveNotifications) {
      knownNotifIdsRef.current.add(n.id);
    }
    if (hasBrandNew && soundEnabledRef.current) {
      playNotificationChime();
    }
  }, [liveNotifications]);

  // Background polling (every 25s while visible + on tab focus) for real-time bell updates & sound
  useEffect(() => {
    let active = true;

    const pollNotifications = async () => {
      if (typeof document !== "undefined" && document.hidden) return;
      try {
        const res = await fetch("/api/notifications", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });
        if (!res.ok || !active) return;
        const payload = (await res.json()) as {
          notifications?: AppNotificationItem[];
        };
        if (!Array.isArray(payload.notifications) || !active) return;
        setPolledNotifications(payload.notifications);
      } catch {
        // Ignore transient offline/polling failures
      }
    };

    const intervalId = window.setInterval(pollNotifications, 25000);
    const handleFocus = () => {
      void pollNotifications();
    };
    window.addEventListener("focus", handleFocus);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleFocus);
    };
  }, []);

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
    if (liveNotifications.length === 0 && typeof notificationCount === "number") {
      return notificationCount;
    }
    const readSet = new Set(readIds);
    return liveNotifications.filter((item) => !readSet.has(item.id)).length;
  }, [liveNotifications, readIds, notificationCount]);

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
        notifications={liveNotifications}
        readIds={readIds}
        onMarkRead={markAsRead}
        isSoundEnabled={isSoundEnabled}
        onToggleSound={(next) => {
          setSoundEnabled(next);
          if (next) playNotificationChime();
        }}
      />

      <LogoutConfirmationModal
        open={isLogoutModalOpen}
        onOpenChange={setIsLogoutModalOpen}
      />
    </header>
  );
}
