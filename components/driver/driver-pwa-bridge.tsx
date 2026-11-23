"use client";

import { useCallback, useEffect, useState } from "react";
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

  useEffect(() => {
    if (typeof window === "undefined") return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Ignore registration errors in restricted browsers
      });
    }
  }, []);

  useEffect(() => {
    if (portalData && userId) {
      saveDriverPortalSnapshot(userId, portalData);
    }
  }, [portalData, userId]);

  const handleSyncNow = useCallback(async () => {
    if (!isOnline || queue.length === 0 || isSyncing) return;
    setIsSyncing(true);
    try {
      const result = await syncOfflineDriverQueue(userId);
      if (result.syncedCount > 0) {
        toast.success("Offline Data Synced", {
          description: `Uploaded ${result.syncedCount} queued trip update(s) to PGSO.`,
        });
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
  }, [isOnline, queue.length, isSyncing, userId, router]);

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
        <div className="flex items-center gap-2.5 text-amber-800 dark:text-amber-300 min-w-0">
          <WifiSlash className="size-4 shrink-0" />
          <span className="font-semibold truncate">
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
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 text-[11px] text-muted-foreground">
      <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-medium whitespace-nowrap">
        <CheckCircle className="size-3.5 shrink-0" />
        <span>Online &bull; Ready for offline use</span>
      </span>
      <span className="whitespace-nowrap">Camarines Norte Motorpool</span>
    </div>
  );
}
