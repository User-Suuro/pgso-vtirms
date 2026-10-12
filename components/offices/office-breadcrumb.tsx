import Link from "next/link";
import { ChevronRight } from "lucide-react";

export function OfficeBreadcrumb({
  className = "",
}: {
  className?: string;
}) {
  return (
    <nav
      aria-label="Breadcrumb"
      className={`flex items-center gap-2 text-xs sm:text-sm ${className}`}
    >
      <Link
        href="/dashboard"
        className="font-bold text-muted-foreground hover:text-foreground transition-colors"
      >
        Dashboard
      </Link>
      <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
      <span className="font-bold text-foreground">
        Requester Office Management
      </span>
    </nav>
  );
}
