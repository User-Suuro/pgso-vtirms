"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Car,
  Gear,
  Key,
  SignOut,
  SlidersHorizontal,
  UserCircle,
} from "@phosphor-icons/react/dist/ssr";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  ProfileContactModal,
  type ProfileModalTab,
} from "@/components/layout/profile-contact-modal";
import { UserPreferencesModal } from "@/components/layout/user-preferences-modal";
import { startRouteProgress } from "@/components/layout/progressive-loading-bar";
import { UserAvatar } from "@/components/shared/user-avatar";
import type { TopHeaderUser } from "@/types/dashboard.types";

interface UserProfileMenuProps {
  user: TopHeaderUser;
  onRequestLogout: () => void;
}

function getShortRoleBadge(user: TopHeaderUser): string {
  if (user.roleKey === "admin") return "Super Admin";
  if (user.roleKey === "ttp") return "Trip Ticket Officer";
  if (user.roleKey === "irp") return "Insurance & GSIS";
  if (user.roleKey === "go") return "GO / PA Approver";
  if (user.roleKey === "driver") return "Motorpool Driver";
  if (user.isActingOic) return "Acting OIC";
  if (user.isOfficeHead) return "Office Head";
  return "Requesting Office";
}

/**
 * Interactive profile dropdown triggered from the TopHeader user pill.
 */
export function UserProfileMenu({
  user,
  onRequestLogout,
}: UserProfileMenuProps) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileModalTab, setProfileModalTab] =
    useState<ProfileModalTab>("contact");
  const [preferencesModalOpen, setPreferencesModalOpen] = useState(false);

  const avatarInitials = user.avatarText || user.name.slice(0, 2).toUpperCase();
  const shortRoleBadge = getShortRoleBadge(user);
  const subtitle = user.position || user.capitolOffice || user.role;
  const secondaryPill = user.isActingOic
    ? "Acting OIC"
    : user.isOfficeHead
      ? "Office Head"
      : "Active Session";

  if (user.roleKey === "driver") {
    return (
      <>
        <div
          className="h-6 w-px bg-primary-foreground/20 mx-1 hidden sm:block shrink-0"
          aria-hidden="true"
        />
        <Link
          href="/driver/profile"
          onClick={() => startRouteProgress()}
          aria-label="Open driver profile"
          className="flex items-center gap-2 px-1.5 sm:px-2 py-1 rounded-lg hover:bg-primary-foreground/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground min-h-10 shrink-0"
        >
          <UserAvatar
            name={user.name}
            avatarText={avatarInitials}
            avatarUrl={user.avatarUrl}
            syncKey={user.employeeId || user.email}
            className="size-8 text-xs shadow-xs border border-primary-foreground/20"
            fallbackClassName="bg-primary-foreground text-primary"
          />
          <div className="text-left hidden sm:block max-w-44">
            <p className="text-xs font-bold text-primary-foreground leading-tight truncate">
              {user.name}
            </p>
            <p className="text-xs text-primary-foreground/80 leading-tight truncate">
              {user.role}
            </p>
          </div>
        </Link>
      </>
    );
  }

  return (
    <>
      <div
        className="h-6 w-px bg-primary-foreground/20 mx-1 hidden sm:block shrink-0"
        aria-hidden="true"
      />

      <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            suppressHydrationWarning
            aria-label="Open profile menu"
            className="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-primary-foreground/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground min-h-10"
          >
            <UserAvatar
              name={user.name}
              avatarText={avatarInitials}
              avatarUrl={user.avatarUrl}
              syncKey={user.employeeId || user.email}
              className="size-8 text-xs shadow-xs border border-primary-foreground/20"
              fallbackClassName="bg-primary-foreground text-primary"
            />
            <div className="text-left hidden sm:block max-w-44">
              <p className="text-xs font-bold text-primary-foreground leading-tight truncate">
                {user.name}
              </p>
              <p className="text-xs text-primary-foreground/80 leading-tight truncate">
                {user.role}
              </p>
            </div>
          </button>
        </PopoverTrigger>

        <PopoverContent
          align="end"
          sideOffset={16}
          className="w-72 sm:w-80 p-0 rounded-xl border border-border bg-card shadow-lg overflow-hidden gap-0"
        >
          {/* User Identity Summary */}
          <div className="p-4 space-y-3 bg-card">
            <div className="flex items-center gap-3 min-w-0">
              <UserAvatar
                name={user.name}
                avatarText={avatarInitials}
                avatarUrl={user.avatarUrl}
                syncKey={user.employeeId || user.email}
                className="size-10 text-sm shadow-xs border border-border"
                fallbackClassName="bg-primary text-primary-foreground"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-foreground truncate">
                  {user.name}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {subtitle}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
                {shortRoleBadge}
              </span>
              <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-semibold bg-emerald-500/10 text-emerald-700 border border-emerald-500/20 dark:text-emerald-300">
                {secondaryPill}
              </span>
            </div>

            {user.employeeId && (
              <div className="pt-2 border-t border-border flex items-center justify-between gap-2 text-xs">
                <span className="text-muted-foreground font-medium">
                  Employee ID
                </span>
                <span className="font-mono font-bold text-foreground">
                  {user.employeeId}
                </span>
              </div>
            )}
          </div>

          {/* Account Actions */}
          <div className="border-t border-border py-1 bg-muted/20">
            <button
              type="button"
              onClick={() => {
                setPopoverOpen(false);
                setProfileModalTab("contact");
                setProfileModalOpen(true);
              }}
              className="w-full h-10 px-4 flex items-center gap-3 text-xs font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer text-left"
            >
              <UserCircle className="size-4 text-muted-foreground shrink-0" />
              <span>Profile &amp; Contact</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPopoverOpen(false);
                setProfileModalTab("password");
                setProfileModalOpen(true);
              }}
              className="w-full h-10 px-4 flex items-center justify-between gap-3 text-xs font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer text-left"
            >
              <span className="flex items-center gap-3">
                <Key className="size-4 text-muted-foreground shrink-0" />
                <span>Change Password</span>
              </span>
              {user.isUsingDefaultPassword && (
                <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                  Default
                </span>
              )}
            </button>

            {user.isDriver && (
              <Link
                href="/driver"
                onClick={() => setPopoverOpen(false)}
                className="w-full h-10 px-4 flex items-center gap-3 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
              >
                <Car className="size-4 text-muted-foreground shrink-0" />
                <span>Driver Portal</span>
              </Link>
            )}

            {user.roleKey === "admin" ? (
              <Link
                href="/settings"
                onClick={() => setPopoverOpen(false)}
                className="w-full h-10 px-4 flex items-center gap-3 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
              >
                <Gear className="size-4 text-muted-foreground shrink-0" />
                <span>System Settings</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setPopoverOpen(false);
                  setPreferencesModalOpen(true);
                }}
                className="w-full h-10 px-4 flex items-center gap-3 text-xs font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer text-left"
              >
                <SlidersHorizontal className="size-4 text-muted-foreground shrink-0" />
                <span>Settings &amp; Preferences</span>
              </button>
            )}
          </div>

          {/* Sign Out */}
          <div className="border-t border-border py-1 bg-card">
            <button
              type="button"
              onClick={() => {
                setPopoverOpen(false);
                onRequestLogout();
              }}
              className="w-full h-10 px-4 flex items-center gap-3 text-xs font-semibold text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer text-left"
            >
              <SignOut className="size-4 shrink-0" />
              <span>Log out</span>
            </button>
          </div>
        </PopoverContent>
      </Popover>

      <ProfileContactModal
        user={user}
        open={profileModalOpen}
        onOpenChange={setProfileModalOpen}
        defaultTab={profileModalTab}
      />

      <UserPreferencesModal
        user={user}
        open={preferencesModalOpen}
        onOpenChange={setPreferencesModalOpen}
      />
    </>
  );
}
