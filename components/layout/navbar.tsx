"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { MobileNav } from "@/components/layout/mobile-nav";
import { isLinkActive, type NavLinkItem } from "@/types/dashboard.types";

export type { NavLinkItem };

interface NavbarProps {
  links: NavLinkItem[];
  activeHref?: string;
  onLinkClick?: (item: NavLinkItem) => void;
  className?: string;
}

export function Navbar({
  links,
  activeHref,
  onLinkClick,
  className = "",
}: NavbarProps) {
  const pathname = usePathname();
  const currentActiveHref = activeHref || pathname;

  return (
    <>
      <MobileNav
        links={links}
        activeHref={currentActiveHref}
        onLinkClick={onLinkClick}
        className={className}
      />

      <nav
        className={`hidden md:flex bg-card border-b border-border px-6 items-center gap-8 text-sm font-semibold overflow-x-auto shadow-2xs ${className}`}
        aria-label="Desktop Module Navigation"
      >
        {links.map((link) => (
          <DesktopNavLink
            key={link.href + link.label}
            link={link}
            isActive={isLinkActive(link, currentActiveHref)}
            onClick={() => onLinkClick?.(link)}
          />
        ))}
      </nav>
    </>
  );
}

function DesktopNavLink({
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
      className={`py-4 whitespace-nowrap transition-colors relative flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 rounded-sm ${
        isActive
          ? "text-primary border-b-2 border-primary font-bold"
          : "text-muted-foreground hover:text-foreground"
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
    </Link>
  );
}
