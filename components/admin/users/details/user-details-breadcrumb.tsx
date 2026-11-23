"use client";

import Link from "next/link";
import { CaretRight } from "@phosphor-icons/react/dist/ssr";

interface UserDetailsBreadcrumbProps {
  userName: string;
}

export function UserDetailsBreadcrumb({ userName }: UserDetailsBreadcrumbProps) {
  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs sm:text-sm">
      <Link
        href="/users"
        className="font-medium text-primary hover:underline transition-colors"
      >
        User Management
      </Link>
      <CaretRight className="size-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
      <span className="font-semibold text-foreground truncate max-w-[240px] sm:max-w-none">
        {userName}
      </span>
    </nav>
  );
}
