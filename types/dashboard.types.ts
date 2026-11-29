import type { ComponentType } from "react";
import type { Icon } from "@phosphor-icons/react";

export interface NavLinkItem {
  label: string;
  href: string;
  active?: boolean;
  badge?: string | number;
}

export type AppUserRole = "admin" | "ro" | "ttp" | "irp" | "driver" | "go";

export interface TopHeaderUser {
  name: string;
  role: string;
  avatarText?: string;
  avatarUrl?: string | null;
  signatureImageUrl?: string | null;
  roleKey?: AppUserRole;
  employeeId?: string;
  email?: string;
  contactNumber?: string | null;
  capitolOffice?: string;
  position?: string | null;
  isOfficeHead?: boolean;
  isActingOic?: boolean;
  isDriver?: boolean;
  isUsingDefaultPassword?: boolean;
}

export interface KpiItem {
  label: string;
  value: string;
  description: string;
  icon?: Icon | ComponentType<{ className?: string; size?: number | string }>;
  isAlert?: boolean;
  hasIconBox?: boolean;
}

export interface DispatchRecord {
  tripTicketNumber: string;
  requestingOffice: string;
  assignedUnit: string;
  driverAndShift: string;
  destination: string;
  status: string;
  isWarning?: boolean;
  createdAt?: string;
}

/**
 * Navigation links for System Administrators matching Admin HTML specification.
 */
export const DEFAULT_ADMIN_NAV_LINKS: NavLinkItem[] = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Trip Tickets", href: "/trip-tickets" },
  { label: "Dispatch", href: "/dispatch" },
  { label: "User Management", href: "/users" },
  { label: "Vehicle Management", href: "/vehicles" },
  { label: "Driver Management", href: "/drivers" },
  { label: "Audit Reports", href: "/audit-reports" },
  { label: "Settings", href: "/settings" },
];

/**
 * Navigation links for Registration & Insurance module.
 * Note: Incident Report is retained in the codebase as a limited feature, but hidden from the primary navigation tabs.
 */
export const IRP_NAV_LINKS: NavLinkItem[] = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Vehicle Management", href: "/vehicles" },
  { label: "Registration & Insurance", href: "/event-calendar" },
  { label: "Reports", href: "/reports" },
];

/**
 * Limited feature navigation items (preserved in codebase for direct access or future enablement).
 */
export const LIMITED_FEATURE_NAV_LINKS: NavLinkItem[] = [
  { label: "Incident Report", href: "/incident-reports" },
];

/**
 * Navigation links for Trip Ticket Officer (TTP) module.
 * Fully equips the officer with Trip Tickets, Dispatch, Fleet Vehicles (view-only),
 * and Driver Management.
 */
export const TTP_NAV_LINKS: NavLinkItem[] = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Trip Tickets", href: "/trip-tickets" },
  { label: "Dispatch", href: "/dispatch" },
  { label: "Fleet Vehicles", href: "/vehicles" },
  { label: "Driver Management", href: "/drivers" },
];

export const RO_NAV_LINKS: NavLinkItem[] = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "New Request", href: "/ro/requests/new" },
  { label: "My Requests", href: "/ro/requests" },
  { label: "My Fleet", href: "/ro/fleet" },
];

export const GO_NAV_LINKS: NavLinkItem[] = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Executive Sign-Off", href: "/go/approvals" },
  { label: "Civilian Memos", href: "/go/approvals?filter=civilian" },
];

export const DRIVER_NAV_LINKS: NavLinkItem[] = [
  { label: "My Trips", href: "/driver" },
  { label: "Trip History", href: "/driver/history" },
];

/**
 * Returns the navigation links for a signed-in role.
 * Supports Office Head / Active OIC expanded menu and GO executive menu.
 */
export function getNavLinksForRole(
  role: string,
  options?: {
    isOfficeHead?: boolean;
    isPermanentHead?: boolean;
    pendingBadgeCount?: number;
  }
): NavLinkItem[] {
  if (role === "admin") return DEFAULT_ADMIN_NAV_LINKS;
  if (role === "ttp") return TTP_NAV_LINKS;
  if (role === "driver") return DRIVER_NAV_LINKS;
  if (role === "go") {
    return GO_NAV_LINKS.map((link) =>
      link.href === "/go/approvals" && (options?.pendingBadgeCount ?? 0) > 0
        ? { ...link, badge: options?.pendingBadgeCount }
        : link
    );
  }
  if (role === "ro") {
    if (options?.isOfficeHead) {
      const links: NavLinkItem[] = [
        { label: "Dashboard", href: "/dashboard" },
        {
          label: "For My Approval",
          href: "/ro/approvals",
          badge:
            (options?.pendingBadgeCount ?? 0) > 0
              ? options?.pendingBadgeCount
              : undefined,
        },
      ];
      if (options?.isPermanentHead) {
        links.push({ label: "Acting OIC", href: "/ro/oic" });
      }
      links.push(
        { label: "My Requests", href: "/ro/requests" },
        { label: "My Fleet", href: "/ro/fleet" }
      );
      return links;
    }
    return RO_NAV_LINKS;
  }
  return IRP_NAV_LINKS;
}

export function getRoleLabel(role: string): string {
  if (role === "admin") return "Administrator";
  if (role === "ttp") return "Trip Ticket Officer";
  if (role === "ro") return "Requesting Office";
  if (role === "go") return "Executive Approver (GO / PA)";
  if (role === "driver") return "Motorpool Driver";
  return "Insurance & Registration";
}

/**
 * Determines whether a given navigation item is currently active,
 * including nested paths (e.g. /vehicles/new activates /vehicles) and query parameters.
 */
export function isLinkActive(link: NavLinkItem, currentHref?: string): boolean {
  if (link.active !== undefined) {
    return link.active;
  }
  if (!currentHref) return false;
  if (currentHref === link.href) return true;

  // Exact match for links with query parameters
  if (link.href.includes("?")) {
    return currentHref === link.href;
  }

  // Prevent /go/approvals from staying active when viewing ?filter=civilian
  if (link.href === "/go/approvals" && currentHref.includes("filter=civilian")) {
    return false;
  }

  // If currentHref has query parameters, extract base path for comparison
  const currentBase = currentHref.split("?")[0];
  if (currentBase === link.href) {
    return true;
  }

  if (link.href === "/ro/requests" && currentBase.startsWith("/ro/requests/new")) {
    return false;
  }

  if (
    link.href === "/ro/requests" &&
    (currentBase.startsWith("/ro/print/") || currentBase.startsWith("/ro/liquidate/"))
  ) {
    return true;
  }

  if (
    link.href === "/go/approvals" &&
    currentBase.startsWith("/go/print/")
  ) {
    return true;
  }

  if (
    link.href === "/driver" &&
    currentBase.startsWith("/driver/trips/")
  ) {
    return true;
  }

  if (
    link.href !== "/" &&
    link.href !== "/dashboard" &&
    link.href !== "/insurance-dashboard" &&
    link.href !== "/driver" &&
    currentBase.startsWith(link.href + "/")
  ) {
    return true;
  }
  return false;
}
