"use client";

import Link from "next/link";
import { CaretRight, House, Users, User } from "@phosphor-icons/react/dist/ssr";

interface UserDetailsBreadcrumbProps {
  userName: string;
}

export function UserDetailsBreadcrumb({ userName }: UserDetailsBreadcrumbProps) {
  return (
    <nav className="flex items-center gap-2 text-xs text-muted-foreground">
      <Link
        href="/dashboard"
        className="flex items-center gap-1.5 hover:text-foreground transition-colors"
      >
        <House className="size-3.5" />
        <span>Dashboard</span>
      </Link>
      <CaretRight className="size-3 text-muted-foreground/60" />
      <Link
        href="/users"
        className="flex items-center gap-1.5 hover:text-foreground transition-colors"
      >
        <Users className="size-3.5" />
        <span>Personnel Directory</span>
      </Link>
      <CaretRight className="size-3 text-muted-foreground/60" />
      <span className="flex items-center gap-1 font-semibold text-foreground truncate max-w-[200px] sm:max-w-none">
        <User className="size-3.5 text-primary" />
        <span>{userName}</span>
      </span>
    </nav>
  );
}
