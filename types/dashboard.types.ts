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
 * Determines whether a given navigation item is currently active.
 */
export function isLinkActive(link: NavLinkItem, currentHref?: string): boolean {
  if (link.active !== undefined) {
    return link.active;
  }
  return currentHref ? currentHref === link.href : false;
}

export const DEFAULT_ADMIN_NAV_LINKS: NavLinkItem[] = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "User Management", href: "/users" },
  { label: "Office Management", href: "/offices" },
  { label: "Driver Management", href: "/drivers" },
  { label: "Vehicle Management", href: "/vehicles" },
  { label: "Trip Tickets", href: "/trip-tickets" },
  { label: "Insurance & Registration", href: "/insurance-registration" },
  { label: "Audit Reports", href: "/audit-reports" },
];
