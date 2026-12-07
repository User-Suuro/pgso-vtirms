"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { DriverDashboardView } from "@/components/driver/driver-dashboard-view";
import { DriverHistoryView } from "@/components/driver/driver-history-view";
import { DriverProfileView } from "@/components/driver/driver-profile-view";
import { DriverTripDetailsView } from "@/components/driver/driver-trip-details-view";
import { DriverTripLogView } from "@/components/driver/driver-trip-log-view";
import {
  loadDriverPortalSnapshot,
  useNetworkOnlineStatus,
} from "@/lib/driver-offline";
import { useDriverAccessibilityPrefs } from "@/lib/driver-accessibility";

interface DriverOfflineRouteProviderProps {
  userId: number;
  children: React.ReactNode;
}

/**
 * Intercepts internal /driver tab & sub-route navigation while offline so drivers
 * can switch between My Trips, History, Profile, Details, and Field Log in a plain
 * browser (even over hotspot HTTP without Service Worker support).
 */
export function DriverOfflineRouteProvider({
  userId,
  children,
}: DriverOfflineRouteProviderProps) {
  const router = useRouter();
  const serverPathname = usePathname();
  const isOnline = useNetworkOnlineStatus();
  const [offlinePath, setOfflinePath] = useState<string | null>(null);
  const [a11y] = useDriverAccessibilityPrefs();
  const a11yClassName = [
    a11y.largeText ? "driver-large-text" : "",
    a11y.highContrast ? "driver-high-contrast" : "",
  ]
    .filter(Boolean)
    .join(" ");

  // When connectivity returns, clear offline override & hand control back to Next.js
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleOnlineRestore = () => {
      setOfflinePath((prev) => {
        if (prev !== null) {
          if (prev !== serverPathname) {
            router.replace(prev);
          } else {
            router.refresh();
          }
        }
        return null;
      });
    };
    window.addEventListener("online", handleOnlineRestore);
    return () => window.removeEventListener("online", handleOnlineRestore);
  }, [serverPathname, router]);

  // Capture /driver* link clicks & browser Back/Forward while offline
  useEffect(() => {
    if (isOnline || typeof window === "undefined") return;

    const handleClickCapture = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      let parsed: URL;
      try {
        parsed = new URL(anchor.href, window.location.origin);
      } catch {
        return;
      }

      if (parsed.origin !== window.location.origin) return;
      if (
        parsed.pathname !== "/driver" &&
        !parsed.pathname.startsWith("/driver/")
      ) {
        return;
      }

      const snapshot = loadDriverPortalSnapshot(userId);
      if (!snapshot) return;

      event.preventDefault();
      event.stopPropagation();

      const nextUrl = `${parsed.pathname}${parsed.search}`;
      if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
        window.history.pushState(null, "", nextUrl);
      }
      setOfflinePath(parsed.pathname);
    };

    const handlePopState = () => {
      const current = window.location.pathname;
      if (current === "/driver" || current.startsWith("/driver/")) {
        setOfflinePath(current);
      }
    };

    document.addEventListener("click", handleClickCapture, true);
    window.addEventListener("popstate", handlePopState);
    return () => {
      document.removeEventListener("click", handleClickCapture, true);
      window.removeEventListener("popstate", handlePopState);
    };
  }, [isOnline, userId]);

  if (!isOnline && offlinePath) {
    const snapshot = loadDriverPortalSnapshot(userId);
    if (snapshot) {
      if (offlinePath === "/driver") {
        return (
          <div className={a11yClassName}>
            <DriverDashboardView initialData={snapshot} userId={userId} />
          </div>
        );
      }
      if (offlinePath === "/driver/history") {
        return (
          <div className={a11yClassName}>
            <DriverHistoryView initialData={snapshot} userId={userId} />
          </div>
        );
      }
      if (offlinePath === "/driver/profile") {
        return (
          <div className={a11yClassName}>
            <DriverProfileView initialData={snapshot} userId={userId} />
          </div>
        );
      }

      const [offlinePathname, offlineQuery = ""] = offlinePath.split("?");
      const logMatch = offlinePathname.match(/^\/driver\/trips\/([^/]+)\/log$/);
      if (logMatch) {
        const ticketKey = decodeURIComponent(logMatch[1]).trim().toLowerCase();
        const trip = snapshot.allTrips.find(
          (t) =>
            t.tripTicketNumber.toLowerCase() === ticketKey ||
            t.requestNumber.toLowerCase() === ticketKey
        );
        if (trip) {
          const fromParam = new URLSearchParams(offlineQuery).get("from");
          return (
            <div className={a11yClassName}>
              <DriverTripLogView
                trip={trip}
                portalData={snapshot}
                userId={userId}
                backTo={fromParam === "details" ? "details" : "dashboard"}
              />
            </div>
          );
        }
      }

      const detailMatch = offlinePathname.match(/^\/driver\/trips\/([^/]+)$/);
      if (detailMatch) {
        const ticketKey = decodeURIComponent(detailMatch[1]).trim().toLowerCase();
        const trip = snapshot.allTrips.find(
          (t) =>
            t.tripTicketNumber.toLowerCase() === ticketKey ||
            t.requestNumber.toLowerCase() === ticketKey
        );
        if (trip) {
          return (
            <div className={a11yClassName}>
              <DriverTripDetailsView
                trip={trip}
                portalData={snapshot}
                userId={userId}
              />
            </div>
          );
        }
      }
    }
  }

  return <div className={a11yClassName}>{children}</div>;
}
