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
 */
export const IRP_NAV_LINKS: NavLinkItem[] = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Vehicle Management", href: "/vehicles" },
  { label: "Registration & Insurance", href: "/event-calendar" },
  { label: "Incident Report", href: "/incident-reports" },
];

/**
 * Returns the navigation links for a signed-in role.
 * Admin and Insurance Officer menus are fully separate; neither role sees the other's modules.
 */
export function getNavLinksForRole(role: string): NavLinkItem[] {
  return role === "admin" ? DEFAULT_ADMIN_NAV_LINKS : IRP_NAV_LINKS;
}

export function getRoleLabel(role: string): string {
  return role === "admin" ? "Administrator" : "Insurance & Registration";
}

/**
 * Determines whether a given navigation item is currently active,
 * including nested paths (e.g. /vehicles/new activates /vehicles).
 */
export function isLinkActive(link: NavLinkItem, currentHref?: string): boolean {
  if (link.active !== undefined) {
    return link.active;
  }
  if (!currentHref) return false;
  if (currentHref === link.href) return true;
  if (
    link.href !== "/" &&
    link.href !== "/dashboard" &&
    link.href !== "/insurance-dashboard" &&
    currentHref.startsWith(link.href + "/")
  ) {
    return true;
  }
  return false;
}
