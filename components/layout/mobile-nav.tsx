"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Menu,
  LayoutDashboard,
  Users,
  UserCheck,
  Car,
  FileText,
  ShieldAlert,
  ClipboardList,
  type LucideIcon,
} from "lucide-react";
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

interface MobileNavProps {
  links: NavLinkItem[];
  activeHref?: string;
  onLinkClick?: (item: NavLinkItem) => void;
  className?: string;
}

const NAV_ICONS: Record<string, LucideIcon> = {
  "Dashboard": LayoutDashboard,
  "User Management": Users,
  "Driver Management": UserCheck,
  "Vehicle Management": Car,
  "Trip Tickets": FileText,
  "Insurance & Registration": ShieldAlert,
  "Audit Reports": ClipboardList,
};

export function MobileNav({
  links,
  activeHref,
  onLinkClick,
  className = "",
}: MobileNavProps) {
  const [open, setOpen] = useState(false);

  return (
    <div
      className={`md:hidden bg-card border-b border-border px-4 h-14 flex items-center justify-between gap-3 shadow-2xs ${className}`}
    >
      <Sheet open={open} onOpenChange={setOpen}>
        <MobileMenuTrigger />

        <MobileModuleTabsStrip
          links={links}
          activeHref={activeHref}
          onLinkClick={onLinkClick}
        />

        <MobileDrawerSheet
          links={links}
          activeHref={activeHref}
          onLinkClick={(link) => {
            onLinkClick?.(link);
            setOpen(false);
          }}
        />
      </Sheet>
    </div>
  );
}

function MobileMenuTrigger() {
  return (
    <SheetTrigger className="h-10 px-3 gap-2 inline-flex items-center justify-center rounded-lg border border-input bg-card text-foreground hover:bg-muted text-xs font-bold transition-colors cursor-pointer shadow-2xs shrink-0">
      <Menu className="size-5 text-primary" />
      <span>Menu</span>
    </SheetTrigger>
  );
}

function MobileModuleTabsStrip({
  links,
  activeHref,
  onLinkClick,
}: {
  links: NavLinkItem[];
  activeHref?: string;
  onLinkClick?: (item: NavLinkItem) => void;
}) {
  return (
    <div className="flex-1 overflow-x-auto flex items-center gap-2 py-1">
      {links.map((link) => (
        <MobileNavTab
          key={link.href + link.label}
          link={link}
          isActive={isLinkActive(link, activeHref)}
          onClick={() => onLinkClick?.(link)}
        />
      ))}
    </div>
  );
}

function MobileNavTab({
  link,
  isActive,
  onClick,
}: {
  link: NavLinkItem;
  isActive: boolean;
  onClick: () => void;
}) {
  return (
    <Link
      href={link.href}
      onClick={onClick}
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
}

function MobileDrawerSheet({
  links,
  activeHref,
  onLinkClick,
}: {
  links: NavLinkItem[];
  activeHref?: string;
  onLinkClick: (item: NavLinkItem) => void;
}) {
  return (
    <SheetContent side="left" className="w-80 max-w-[85vw] p-0 flex flex-col bg-card">
      <MobileDrawerHeader />
      <MobileDrawerNavList
        links={links}
        activeHref={activeHref}
        onLinkClick={onLinkClick}
      />
    </SheetContent>
  );
}

function MobileDrawerHeader() {
  return (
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
  );
}

function MobileDrawerNavList({
  links,
  activeHref,
  onLinkClick,
}: {
  links: NavLinkItem[];
  activeHref?: string;
  onLinkClick: (item: NavLinkItem) => void;
}) {
  return (
    <nav
      className="flex-1 overflow-y-auto p-3 space-y-1"
      aria-label="Mobile Module Navigation"
    >
      {links.map((link) => (
        <MobileDrawerItem
          key={link.href + link.label}
          link={link}
          isActive={isLinkActive(link, activeHref)}
          onClick={() => onLinkClick(link)}
        />
      ))}
    </nav>
  );
}

function MobileDrawerItem({
  link,
  isActive,
  onClick,
}: {
  link: NavLinkItem;
  isActive: boolean;
  onClick: () => void;
}) {
  const Icon = NAV_ICONS[link.label] || LayoutDashboard;

  return (
    <Link
      href={link.href}
      onClick={onClick}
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
}
