"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { MobileNav } from "@/components/layout/mobile-nav";
import { isLinkActive, type NavLinkItem } from "@/types/dashboard.types";
import { startRouteProgress } from "@/components/layout/progressive-loading-bar";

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
  const searchParams = useSearchParams();
  const query = searchParams?.toString();
  const currentActiveHref = activeHref || (query ? `${pathname}?${query}` : pathname);

  return (
    <>
      <MobileNav
        links={links}
        activeHref={currentActiveHref}
        onLinkClick={onLinkClick}
        className={className}
      />

      <nav
        className={`hidden md:flex bg-card border-b border-border px-6 items-center gap-8 text-sm font-semibold overflow-x-auto overflow-y-hidden no-scrollbar [scrollbar-width:none] [&::-webkit-scrollbar]:hidden shadow-2xs ${className}`}
        aria-label="Desktop Module Navigation"
      >
        {links.map((link) => {
          const isActive = isLinkActive(link, currentActiveHref);
          return (
            <Link
              key={link.href + link.label}
              href={link.href}
              prefetch={link.href === "/ro/requests/new" ? false : undefined}
              onClick={() => {
                if (!isActive) startRouteProgress();
                onLinkClick?.(link);
              }}
              className={`py-4 whitespace-nowrap transition-colors relative flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 rounded-sm ${
                isActive
                  ? "text-primary font-bold"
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
    </>
  );
}
