import type { ComponentType } from "react";
import type { Icon } from "@phosphor-icons/react";

export interface NavLinkItem {
  label: string;
  href: string;
  active?: boolean;
  badge?: string | number;
}

export interface TopHeaderUser {
  name: string;
  role: string;
  avatarText?: string;
}

export interface KpiItem {
  label: string;
  value: string;
  description: string;
  icon?: Icon | ComponentType<{ className?: string; size?: number | string }>;
  isAlert?: boolean;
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
 * Navigation links for System Administrators.
 * Exactly: Dashboard, User Management, Driver Management, Requester Office Management, Audit Reports, Settings.
 * Vehicle Management and Registration & Insurance belong to the Insurance Officer (irp) side only.
 */
export const DEFAULT_ADMIN_NAV_LINKS: NavLinkItem[] = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "User Management", href: "/users" },
  { label: "Driver Management", href: "/drivers" },
  { label: "Requester Office Management", href: "/offices" },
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
  { label: "Trip Tickets", href: "/trip-tickets" },
  { label: "Dispatch", href: "/dispatch" },
  { label: "Fleet Vehicles", href: "/vehicles" },
  { label: "Driver Management", href: "/drivers" },
];

/**
 * Returns the navigation links for a signed-in role.
 * Admin, Insurance Officer, and Trip Ticket Officer menus are separated.
 */
export function getNavLinksForRole(role: string): NavLinkItem[] {
  if (role === "admin") return DEFAULT_ADMIN_NAV_LINKS;
  if (role === "ttp") return TTP_NAV_LINKS;
  return IRP_NAV_LINKS;
}

export function getRoleLabel(role: string): string {
  if (role === "admin") return "Administrator";
  if (role === "ttp") return "Trip Ticket Officer";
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

  // If currentHref has query parameters, extract base path for comparison
  const currentBase = currentHref.split("?")[0];
  if (currentBase === link.href) {
    return true;
  }

  if (
    link.href !== "/" &&
    link.href !== "/dashboard" &&
    link.href !== "/insurance-dashboard" &&
    currentBase.startsWith(link.href + "/")
  ) {
    return true;
  }
  return false;
}
