import Link from "next/link";
import { CaretRight } from "@phosphor-icons/react/dist/ssr";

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
        className="font-medium text-primary hover:underline transition-colors"
      >
        Dashboard
      </Link>
      <CaretRight className="size-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
      <span className="font-semibold text-foreground">
        Requester Office Management
      </span>
    </nav>
  );
}
