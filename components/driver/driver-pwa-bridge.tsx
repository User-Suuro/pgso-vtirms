"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowsClockwise,
  CheckCircle,
  CloudArrowUp,
  WifiSlash,
} from "@phosphor-icons/react/dist/ssr";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import {
  saveDriverPortalSnapshot,
  syncOfflineDriverQueue,
  useNetworkOnlineStatus,
  useOfflineDriverQueue,
} from "@/lib/driver-offline";
import type { DriverPortalData } from "@/types/driver-portal.types";

interface DriverPwaBridgeProps {
  userId: number;
  portalData?: DriverPortalData;
}

/**
 * Registers the Driver PWA Service Worker, persists offline snapshots,
 * and automatically flushes queued offline logs whenever connectivity returns.
 */
export function DriverPwaBridge({ userId, portalData }: DriverPwaBridgeProps) {
  const router = useRouter();
  const isOnline = useNetworkOnlineStatus();
  const queue = useOfflineDriverQueue(userId);
  const [isSyncing, setIsSyncing] = useState(false);
  const warmedTripsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (typeof window === "undefined") return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => reg.update().catch(() => {}))
        .catch(() => {
          // Ignore registration errors in restricted browsers
        });
    }
  }, []);

  useEffect(() => {
    if (!portalData || !userId || !isOnline) return;
    saveDriverPortalSnapshot(userId, portalData);

    const routesToWarm = [
      "/driver",
      "/driver/history",
      "/driver/profile",
      ...([portalData.activeTrip, ...portalData.upcomingTrips]
        .filter((t): t is NonNullable<typeof t> => Boolean(t))
        .flatMap((t) => [
          `/driver/trips/${encodeURIComponent(t.tripTicketNumber)}`,
          `/driver/trips/${encodeURIComponent(t.tripTicketNumber)}/log`,
        ])),
    ];

    const warmSignature = JSON.stringify(routesToWarm);
    const sessionKey = `pgso_sw_warmed_v8_${userId}`;
    try {
      if (window.sessionStorage.getItem(sessionKey) === warmSignature) {
        return;
      }
    } catch {
      // Ignore sessionStorage read restriction
    }

    const unwarmed = routesToWarm.filter((r) => !warmedTripsRef.current.has(r));
    if (unwarmed.length === 0) return;

    let cancelled = false;
    const warm = async () => {
      unwarmed.forEach((route) => {
        warmedTripsRef.current.add(route);
        router.prefetch(route);
      });

      if (!("serviceWorker" in navigator)) return;
      try {
        const reg = await navigator.serviceWorker.ready;
        if (cancelled) return;
        const worker = reg.active || navigator.serviceWorker.controller;
        if (worker) {
          worker.postMessage({
            type: "WARM_DRIVER_ROUTES",
            urls: unwarmed,
          });
          try {
            window.sessionStorage.setItem(sessionKey, warmSignature);
          } catch {
            // Ignore sessionStorage write restriction
          }
        }
      } catch {
        unwarmed.forEach((route) => warmedTripsRef.current.delete(route));
      }
    };

    const timer = window.setTimeout(() => {
      void warm();
    }, 500);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [portalData, userId, isOnline, router]);

  const handleSyncNow = useCallback(async () => {
    if (!isOnline || queue.length === 0 || isSyncing) return;
    const hadCompletedLog = queue.some(
      (item) => item.type === "submit_field_log" && item.payload.markCompleted
    );
    setIsSyncing(true);
    try {
      const result = await syncOfflineDriverQueue(userId);
      if (result.syncedCount > 0) {
        toast.success("Offline Data Synced", {
          description: `Uploaded ${result.syncedCount} queued trip update(s) to PGSO.`,
        });
        if (
          hadCompletedLog &&
          typeof window !== "undefined" &&
          window.location.pathname.includes("/driver/trips/") &&
          window.location.pathname.endsWith("/log")
        ) {
          router.push("/driver");
        }
        router.refresh();
      }
      if (result.failedCount > 0) {
        toast.error("Partial Sync", {
          description: `${result.failedCount} item(s) could not sync yet and stay queued locally.`,
        });
      }
    } finally {
      setIsSyncing(false);
    }
  }, [isOnline, queue, isSyncing, userId, router]);

  useEffect(() => {
    if (!isOnline || queue.length === 0 || isSyncing) return;
    const timer = window.setTimeout(() => {
      void handleSyncNow();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [isOnline, queue.length, isSyncing, handleSyncNow]);

  if (!isOnline) {
    return (
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 flex items-center justify-between gap-3 text-xs">
        <div className="flex items-start gap-2 text-amber-800 dark:text-amber-300 min-w-0">
          <WifiSlash className="size-4 shrink-0 mt-0.5" />
          <span className="font-semibold leading-snug">
            Offline Mode &bull; Entries save on this device and sync automatically later
          </span>
        </div>
        {queue.length > 0 && (
          <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-900 dark:text-amber-200 font-mono font-bold text-[11px] shrink-0">
            {queue.length} queued
          </span>
        )}
      </div>
    );
  }

  if (queue.length > 0) {
    return (
      <div className="rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5 text-primary min-w-0">
          <CloudArrowUp className="size-4 shrink-0" />
          <span className="font-semibold truncate">
            {queue.length} offline trip update(s) ready to sync
          </span>
        </div>
        <Button
          type="button"
          size="sm"
          disabled={isSyncing}
          onClick={() => void handleSyncNow()}
          className="h-8 px-3 text-xs font-semibold gap-1.5 cursor-pointer shrink-0"
        >
          <ArrowsClockwise className={`size-3.5 ${isSyncing ? "animate-spin" : ""}`} />
          <span>{isSyncing ? "Syncing..." : "Sync Now"}</span>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-2 px-1 text-[11px] text-muted-foreground">
      <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-medium whitespace-nowrap">
        <CheckCircle className="size-3.5 shrink-0" />
        <span>Online</span>
      </span>
      <span className="whitespace-nowrap text-right">Camarines Norte Motorpool</span>
    </div>
  );
}
