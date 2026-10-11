"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { Search, Bell, LogOut } from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "@/lib/toast";
import { logoutAction } from "@/actions/auth.actions";
import type { TopHeaderUser } from "@/types/dashboard.types";

export type { TopHeaderUser };

interface TopHeaderProps {
  user?: TopHeaderUser;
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

const DEFAULT_NOTIFICATION_COUNT = 0;
const DEFAULT_SEARCH_PLACEHOLDER = "Search tickets, vehicles, drivers...";

export function TopHeader({
  user = DEFAULT_ADMIN_USER,
  notificationCount = DEFAULT_NOTIFICATION_COUNT,
  searchPlaceholder = DEFAULT_SEARCH_PLACEHOLDER,
  onSearchChange,
  className = "",
}: TopHeaderProps) {
  const router = useRouter();
  const avatarInitials = user.avatarText || user.name.slice(0, 2).toUpperCase();

  async function handleLogout() {
    await logoutAction();
    toast.info("Signed out", {
      description: "You have securely signed out of PGSO-VTIRMS.",
    });
    router.push("/");
    router.refresh();
  }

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

      <div className="flex-1 max-w-xs sm:max-w-xl mx-1 sm:mx-4 md:mx-8">
        <div className="relative flex items-center">
          <Search className="absolute left-3 size-4 text-muted-foreground pointer-events-none z-10" />
          <Input
            type="search"
            placeholder={searchPlaceholder}
            onChange={(e) => onSearchChange?.(e.target.value)}
            className="h-10 pl-9 pr-3 sm:pr-4 rounded-full bg-card text-foreground placeholder:text-muted-foreground text-xs sm:text-sm border-transparent focus-visible:ring-primary/40 shadow-xs w-full"
          />
        </div>
      </div>

      <div className="flex items-center gap-1 sm:gap-3 shrink-0">
        <button
          type="button"
          aria-label="Notifications"
          className="relative size-10 flex items-center justify-center text-primary-foreground/90 hover:text-primary-foreground transition-all duration-150 ease-out cursor-pointer shrink-0 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground rounded-lg"
        >
          <Bell className="size-5" />
          {notificationCount > 0 && (
            <span className="absolute top-1 right-1 size-4 bg-primary-foreground text-primary text-xs font-bold font-mono tabular-nums rounded-full flex items-center justify-center shadow-xs">
              {notificationCount}
            </span>
          )}
        </button>

        <div className="flex items-center gap-2 pl-2 border-l border-primary-foreground/20">
          <div className="size-8 rounded-full bg-primary-foreground text-primary font-bold text-xs flex items-center justify-center shadow-xs">
            {avatarInitials}
          </div>
          <div className="text-left hidden sm:block">
            <p className="text-xs font-bold text-primary-foreground leading-tight">
              {user.name}
            </p>
            <p className="text-xs text-primary-foreground/80 leading-tight">
              {user.role}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          aria-label="Sign out"
          title="Sign out of PGSO-VTIRMS"
          className="relative size-10 flex items-center justify-center text-primary-foreground/80 hover:text-primary-foreground hover:bg-primary-foreground/10 transition-all duration-150 ease-out cursor-pointer shrink-0 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground rounded-lg"
        >
          <LogOut className="size-4" />
        </button>
      </div>
    </header>
  );
}
