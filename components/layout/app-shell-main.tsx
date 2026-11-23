"use client";

import { usePathname } from "next/navigation";

interface AppShellMainProps {
  children: React.ReactNode;
}

export function AppShellMain({ children }: AppShellMainProps) {
  const pathname = usePathname() || "";

  const isFullWidthDetails =
    /^\/trip-tickets\/dispatch\/[^/]+$/.test(pathname) ||
    (/^\/trip-tickets\/[^/]+$/.test(pathname) &&
      pathname !== "/trip-tickets/new" &&
      pathname !== "/trip-tickets/print");

  return (
    <main
      className={`flex-1 p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6 w-full mx-auto ${
        isFullWidthDetails ? "max-w-none" : "max-w-7xl"
      }`}
    >
      {children}
    </main>
  );
}
