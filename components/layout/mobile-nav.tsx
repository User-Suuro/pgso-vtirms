"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { List, SquaresFour, Users, Buildings, UserCheck, Car, FileText, ShieldWarning, ClipboardText, Gear } from "@phosphor-icons/react/dist/ssr";
import type { Icon } from "@phosphor-icons/react";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { isLinkActive, type NavLinkItem } from "@/types/dashboard.types";
import { startRouteProgress } from "@/components/layout/progressive-loading-bar";

interface MobileNavProps {
  links: NavLinkItem[];
  activeHref?: string;
  onLinkClick?: (item: NavLinkItem) => void;
  className?: string;
}

const NAV_ICONS: Record<string, Icon> = {
  "Dashboard": SquaresFour,
  "Users": Users,
  "User Management": Users,
  "Requester Office Management": Buildings,
  "Drivers": UserCheck,
  "Driver Management": UserCheck,
  "Vehicles": Car,
  "Vehicle Management": Car,
  "Trips": FileText,
  "Trip Tickets": FileText,
  "Insurance & Registration": ShieldWarning,
  "Registration & Insurance": ShieldWarning,
  "Borrowed Clearances": FileText,
  "Audit Reports": ClipboardText,
  "Settings": Gear,
};

export function MobileNav({
  links,
  activeHref,
  onLinkClick,
  className = "",
}: MobileNavProps) {
  const [open, setOpen] = useState(false);
  const showMenuDrawer = links.length > 2;

  return (
    <div
      className={`md:hidden bg-card border-b border-border shadow-2xs ${
        showMenuDrawer
          ? "px-4 h-14 flex items-center justify-between gap-3"
          : "px-4 h-12 flex items-stretch"
      } ${className}`}
    >
      {showMenuDrawer ? (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger className="h-10 px-3 gap-2 inline-flex items-center justify-center rounded-lg border border-input bg-card text-foreground hover:bg-muted text-xs font-bold transition-colors cursor-pointer shadow-2xs shrink-0">
            <List className="size-5 text-primary" />
            <span>Menu</span>
          </SheetTrigger>

          <div className="flex-1 overflow-x-auto overflow-y-hidden no-scrollbar [scrollbar-width:none] [&::-webkit-scrollbar]:hidden flex items-center gap-2 py-1">
            {links.map((link) => {
              const isActive = isLinkActive(link, activeHref);
              return (
                <Link
                  key={link.href + link.label}
                  href={link.href}
                  prefetch={link.href === "/ro/requests/new" ? false : undefined}
                  onClick={() => {
                    if (!isActive) startRouteProgress();
                    onLinkClick?.(link);
                  }}
                  className={`h-10 px-3 rounded-lg whitespace-nowrap text-xs font-bold flex items-center gap-2 transition-colors shrink-0 ${
                    isActive
                      ? "bg-primary text-primary-foreground shadow-2xs"
                      : "bg-muted text-muted-foreground hover:text-foreground hover:bg-muted/80"
                  }`}
                >
                  <span>{link.label}</span>
                  {link.badge !== undefined && (
                    <Badge
                      variant={isActive ? "secondary" : "outline"}
                      className="text-xs px-2 py-0 font-bold"
                    >
                      {link.badge}
                    </Badge>
                  )}
                </Link>
              );
            })}
          </div>

          <SheetContent side="left" className="w-80 max-w-[85vw] p-0 flex flex-col bg-card">
          <SheetHeader className="p-4 border-b border-border bg-muted/30">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-full bg-white border border-border p-1 flex items-center justify-center shadow-xs overflow-hidden shrink-0">
                <Image
                  src="/logo.svg"
                  alt="PGSO Seal"
                  width={40}
                  height={40}
                  className="size-full object-contain"
                />
              </div>
              <div className="text-left">
                <SheetTitle className="text-base font-extrabold text-foreground leading-tight">
                  PGSO-VTIRMS
                </SheetTitle>
                <SheetDescription className="text-xs text-muted-foreground">
                  Module Navigation
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>

          <nav
            className="flex-1 overflow-y-auto p-3 space-y-1"
            aria-label="Mobile Module Navigation"
          >
            {links.map((link) => {
              const isActive = isLinkActive(link, activeHref);
              const Icon = NAV_ICONS[link.label] || SquaresFour;
              return (
                <Link
                  key={link.href + link.label}
                  href={link.href}
                  prefetch={link.href === "/ro/requests/new" ? false : undefined}
                  onClick={() => {
                    if (!isActive) startRouteProgress();
                    onLinkClick?.(link);
                    setOpen(false);
                  }}
                  className={`h-12 px-3 rounded-lg flex items-center justify-between text-sm transition-colors cursor-pointer ${
                    isActive
                      ? "bg-primary text-primary-foreground font-bold shadow-xs"
                      : "text-foreground hover:bg-muted font-medium hover:text-foreground"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon
                      className={`size-5 ${
                        isActive ? "text-primary-foreground" : "text-muted-foreground"
                      }`}
                    />
                    <span>{link.label}</span>
                  </div>

                  {link.badge !== undefined && (
                    <Badge
                      variant={isActive ? "secondary" : "outline"}
                      className="text-xs px-2 py-0 font-bold"
                    >
                      {link.badge}
                    </Badge>
                  )}
                </Link>
              );
            })}
          </nav>
        </SheetContent>
      </Sheet>
      ) : (
        <nav
          className="flex-1 grid grid-cols-2 items-stretch"
          aria-label="Mobile Driver Navigation"
        >
          {links.map((link) => {
            const isActive = isLinkActive(link, activeHref);
            return (
              <Link
                key={link.href + link.label}
                href={link.href}
                onClick={() => {
                  if (!isActive) startRouteProgress();
                  onLinkClick?.(link);
                }}
                className={`relative h-full px-3 whitespace-nowrap text-xs flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset ${
                  isActive
                    ? "text-primary font-bold"
                    : "text-muted-foreground font-semibold hover:text-foreground"
                }`}
              >
                <span>{link.label}</span>
                {link.badge !== undefined && (
                  <Badge
                    variant={isActive ? "default" : "secondary"}
                    className="text-xs px-2 py-0 font-bold"
                  >
                    {link.badge}
                  </Badge>
                )}
                {isActive && (
                  <span
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                    aria-hidden="true"
                  />
                )}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
