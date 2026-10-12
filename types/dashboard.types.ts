import type { LucideIcon } from "lucide-react";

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
  icon?: LucideIcon;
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
}

/**
 * Navigation links for System Administrators.
 * Excludes Vehicle Management, Trip Tickets, and Insurance Registration (handled in respective role modules).
 */
export const DEFAULT_ADMIN_NAV_LINKS: NavLinkItem[] = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "User Management", href: "/users" },
  { label: "Requester Office Management", href: "/offices" },
  { label: "Audit Reports", href: "/audit-reports" },
];

/**
 * Navigation links for Registration & Insurance module.
 */
export const IRP_NAV_LINKS: NavLinkItem[] = [
  { label: "Vehicle Management", href: "/vehicles" },
  { label: "Insurance & Registration", href: "/insurance-registration" },
];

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
    currentHref.startsWith(link.href + "/")
  ) {
    return true;
  }
  return false;
}
