import Link from "next/link";
import { CaretRight } from "@phosphor-icons/react/dist/ssr";

export function UserManagementBreadcrumb({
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
        href="/users"
        className="font-bold text-primary hover:underline transition-colors"
      >
        User Management
      </Link>
      <CaretRight className="size-4 text-muted-foreground" aria-hidden="true" />
      <span className="font-bold text-foreground">
        Create New User Account
      </span>
    </nav>
  );
}
