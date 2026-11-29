"use client";

import { useSyncExternalStore } from "react";
import {
  startDriverTripAction,
  submitDriverFieldLogAction,
} from "@/actions/driver-portal.actions";
import { uploadTripTicketSupportingFileAction } from "@/actions/trip-ticket.actions";
import type { SubmitDriverFieldLogInput } from "@/schemas/driver-portal.schema";
import type { DriverPortalData } from "@/types/driver-portal.types";

const DRIVER_CACHE_PREFIX = "vtirms_driver_portal_cache_";
const DRIVER_QUEUE_PREFIX = "vtirms_driver_sync_queue_";
const DRIVER_DRAFT_PREFIX = "vtirms_driver_draft_";

export interface OfflineQueuedFieldLog {
  id: string;
  type: "submit_field_log";
  tripTicketId: number;
  tripTicketNumber: string;
  payload: SubmitDriverFieldLogInput;
  offlineOdometerDataUrl?: string | null;
  offlineOdometerFilename?: string | null;
  offlineFuelReceiptDataUrl?: string | null;
  offlineFuelReceiptFilename?: string | null;
  createdAt: string;
}

export interface OfflineQueuedTripStart {
  id: string;
  type: "start_trip";
  tripTicketId: number;
  tripTicketNumber: string;
  createdAt: string;
}

export type OfflineDriverQueueItem = OfflineQueuedTripStart | OfflineQueuedFieldLog;

const syncListeners = new Set<() => void>();

function notifySyncListeners() {
  syncListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore
    }
  });
}

function subscribeOnlineAndQueue(callback: () => void): () => void {
  syncListeners.add(callback);
  const handleStorage = (e: StorageEvent) => {
    if (!e.key || e.key.startsWith("vtirms_driver_")) callback();
  };
  if (typeof window !== "undefined") {
    window.addEventListener("online", callback);
    window.addEventListener("offline", callback);
    window.addEventListener("storage", handleStorage);
  }
  return () => {
    syncListeners.delete(callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("online", callback);
      window.removeEventListener("offline", callback);
      window.removeEventListener("storage", handleStorage);
    }
  };
}

export function useNetworkOnlineStatus(): boolean {
  return useSyncExternalStore(
    subscribeOnlineAndQueue,
    () => (typeof navigator === "undefined" ? true : navigator.onLine),
    () => true
  );
}

const EMPTY_QUEUE: OfflineDriverQueueItem[] = [];
const queueCache = new Map<string, { raw: string; items: OfflineDriverQueueItem[] }>();

export function getOfflineDriverQueue(userId: number): OfflineDriverQueueItem[] {
  if (typeof window === "undefined" || !userId) return EMPTY_QUEUE;
  try {
    const key = `${DRIVER_QUEUE_PREFIX}${userId}`;
    const raw = window.localStorage.getItem(key) || "";
    const cached = queueCache.get(key);
    if (cached && cached.raw === raw) return cached.items;
    if (!raw) {
      queueCache.set(key, { raw: "", items: EMPTY_QUEUE });
      return EMPTY_QUEUE;
    }
    const parsed = JSON.parse(raw);
    const items = Array.isArray(parsed) ? (parsed as OfflineDriverQueueItem[]) : EMPTY_QUEUE;
    queueCache.set(key, { raw, items });
    return items;
  } catch {
    return EMPTY_QUEUE;
  }
}

export function useOfflineDriverQueue(userId: number): OfflineDriverQueueItem[] {
  return useSyncExternalStore(
    subscribeOnlineAndQueue,
    () => getOfflineDriverQueue(userId),
    () => EMPTY_QUEUE
  );
}

export function saveDriverPortalSnapshot(userId: number, data: DriverPortalData): void {
  if (typeof window === "undefined" || !userId) return;
  try {
    window.localStorage.setItem(`${DRIVER_CACHE_PREFIX}${userId}`, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function loadDriverPortalSnapshot(userId: number): DriverPortalData | null {
  if (typeof window === "undefined" || !userId) return null;
  try {
    const raw = window.localStorage.getItem(`${DRIVER_CACHE_PREFIX}${userId}`);
    return raw ? (JSON.parse(raw) as DriverPortalData) : null;
  } catch {
    return null;
  }
}

export function enqueueOfflineDriverAction(
  userId: number,
  item: OfflineDriverQueueItem
): void {
  if (typeof window === "undefined" || !userId) return;
  const existing = getOfflineDriverQueue(userId);
  // Deduplicate same tripTicketId + type so latest edit wins cleanly
  const filtered = existing.filter(
    (entry) => !(entry.tripTicketId === item.tripTicketId && entry.type === item.type)
  );
  const next = [...filtered, item];
  try {
    window.localStorage.setItem(`${DRIVER_QUEUE_PREFIX}${userId}`, JSON.stringify(next));
    notifySyncListeners();
  } catch {
    // ignore storage errors
  }
}

export function saveTripDraftLocally(
  userId: number,
  tripTicketId: number,
  draft: unknown
): void {
  if (typeof window === "undefined" || !userId) return;
  try {
    window.localStorage.setItem(
      `${DRIVER_DRAFT_PREFIX}${userId}_${tripTicketId}`,
      JSON.stringify(draft)
    );
  } catch {
    // ignore
  }
}

export function loadTripDraftLocally<T>(userId: number, tripTicketId: number): T | null {
  if (typeof window === "undefined" || !userId) return null;
  try {
    const raw = window.localStorage.getItem(
      `${DRIVER_DRAFT_PREFIX}${userId}_${tripTicketId}`
    );
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function clearTripDraftLocally(userId: number, tripTicketId: number): void {
  if (typeof window === "undefined" || !userId) return;
  try {
    window.localStorage.removeItem(`${DRIVER_DRAFT_PREFIX}${userId}_${tripTicketId}`);
  } catch {
    // ignore
  }
}

/**
 * Compresses an uploaded image file cleanly to a lightweight data URL for offline queuing.
 */
export async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Unable to read selected image."));
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (!file.type.startsWith("image/")) {
        resolve(result);
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(result);
      img.onload = () => {
        const maxW = 1200;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

async function uploadDataUrlToServer(
  dataUrl: string,
  filename: string
): Promise<number | null> {
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  const file = new File([blob], filename || "offline-capture.jpg", {
    type: blob.type || "image/jpeg",
  });
  const fd = new FormData();
  fd.append("file", file);
  const uploaded = await uploadTripTicketSupportingFileAction(fd);
  return uploaded.success && uploaded.fileId ? uploaded.fileId : null;
}

/**
 * Flushes queued offline driver updates cleanly when connectivity returns.
 */
export async function syncOfflineDriverQueue(
  userId: number
): Promise<{ syncedCount: number; failedCount: number }> {
  const queue = getOfflineDriverQueue(userId);
  if (queue.length === 0) return { syncedCount: 0, failedCount: 0 };

  const orderedQueue = [...queue].sort((a, b) =>
    a.type === b.type ? 0 : a.type === "start_trip" ? -1 : 1
  );

  const remaining: OfflineDriverQueueItem[] = [];
  let syncedCount = 0;
  let failedCount = 0;

  for (const item of orderedQueue) {
    try {
      if (item.type === "start_trip") {
        const res = await startDriverTripAction({ tripTicketId: item.tripTicketId });
        if (res.success) {
          syncedCount += 1;
        } else {
          remaining.push(item);
          failedCount += 1;
        }
      } else {
        const nextPayload = { ...item.payload };
        if (!nextPayload.odometerPhotoFileId && item.offlineOdometerDataUrl) {
          nextPayload.odometerPhotoFileId = await uploadDataUrlToServer(
            item.offlineOdometerDataUrl,
            item.offlineOdometerFilename || "odometer.jpg"
          );
        }
        if (!nextPayload.fuelReceiptFileId && item.offlineFuelReceiptDataUrl) {
          nextPayload.fuelReceiptFileId = await uploadDataUrlToServer(
            item.offlineFuelReceiptDataUrl,
            item.offlineFuelReceiptFilename || "fuel-receipt.jpg"
          );
        }
        const res = await submitDriverFieldLogAction(nextPayload);
        if (res.success) {
          syncedCount += 1;
          clearTripDraftLocally(userId, item.tripTicketId);
        } else {
          remaining.push(item);
          failedCount += 1;
        }
      }
    } catch {
      remaining.push(item);
      failedCount += 1;
    }
  }

  try {
    window.localStorage.setItem(
      `${DRIVER_QUEUE_PREFIX}${userId}`,
      JSON.stringify(remaining)
    );
    notifySyncListeners();
  } catch {
    // ignore
  }

  return { syncedCount, failedCount };
}
