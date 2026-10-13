import { useSyncExternalStore, useCallback } from "react";

/**
 * High-performance, SSR-safe browser storage helper for user preferences.
 * Utilizes React 19's useSyncExternalStore for hydration safety, zero-cascading renders,
 * and handles storage quotas, incognito/private modes, and disabled storage gracefully.
 */

export const PREFERENCE_KEYS = {
  REMEMBER_ME: "vtirms_pref_remember_me",
  REMEMBERED_USERNAME: "vtirms_pref_saved_username",
  DGV_DEFAULT_PAGE_SIZE: "vtirms_pref_dgv_default_pagesize",
  DGV_PAGE_SIZE_PREFIX: "vtirms_pref_dgv_pagesize_",
} as const;

const preferenceListeners = new Set<() => void>();

export function subscribePreferences(callback: () => void): () => void {
  preferenceListeners.add(callback);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key.startsWith("vtirms_pref_")) {
      callback();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }
  return () => {
    preferenceListeners.delete(callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

export function notifyPreferences(): void {
  preferenceListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // ignore listener failures
    }
  });
}

export function getStorageItem<T>(key: string, defaultValue: T): T {
  if (typeof window === "undefined") {
    return defaultValue;
  }
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return defaultValue;
    return JSON.parse(raw) as T;
  } catch {
    return defaultValue;
  }
}

export function setStorageItem<T>(key: string, value: T): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    notifyPreferences();
    return true;
  } catch {
    return false;
  }
}

export function removeStorageItem(key: string): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    window.localStorage.removeItem(key);
    notifyPreferences();
    return true;
  } catch {
    return false;
  }
}

/**
 * Checks whether the user has an explicit page size preference stored.
 */
export function hasStoredPageSize(gridKey?: string): boolean {
  if (typeof window === "undefined") return false;
  if (gridKey) {
    const specific = getStorageItem<number | null>(
      `${PREFERENCE_KEYS.DGV_PAGE_SIZE_PREFIX}${gridKey}`,
      null
    );
    if (typeof specific === "number" && specific > 0) return true;
  }
  const globalDefault = getStorageItem<number | null>(
    PREFERENCE_KEYS.DGV_DEFAULT_PAGE_SIZE,
    null
  );
  return typeof globalDefault === "number" && globalDefault > 0;
}

/**
 * Retrieves the user's preferred page size for a specific DataGrid (or global fallback).
 */
export function getStoredPageSize(gridKey?: string, fallback: number = 10): number {
  if (typeof window === "undefined") return fallback;
  if (gridKey) {
    const specific = getStorageItem<number | null>(
      `${PREFERENCE_KEYS.DGV_PAGE_SIZE_PREFIX}${gridKey}`,
      null
    );
    if (typeof specific === "number" && specific > 0) return specific;
  }
  const globalDefault = getStorageItem<number | null>(
    PREFERENCE_KEYS.DGV_DEFAULT_PAGE_SIZE,
    null
  );
  if (typeof globalDefault === "number" && globalDefault > 0) return globalDefault;
  return fallback;
}

/**
 * Stores the user's preferred page size for a specific DataGrid and updates global default.
 */
export function setStoredPageSize(pageSize: number, gridKey?: string): void {
  if (pageSize <= 0) return;
  if (gridKey) {
    setStorageItem(`${PREFERENCE_KEYS.DGV_PAGE_SIZE_PREFIX}${gridKey}`, pageSize);
  }
  setStorageItem(PREFERENCE_KEYS.DGV_DEFAULT_PAGE_SIZE, pageSize);
}

/**
 * React 19 hook providing reactive, cached page size synced via useSyncExternalStore.
 * Avoids cascading renders, avoids useEffect setState warnings, and guarantees SSR safety.
 */
export function useStoredPageSize(
  gridKey: string | undefined,
  fallback: number = 10,
  allowedOptions: number[] = [5, 10, 25, 50]
): [number, (newSize: number) => void] {
  const pageSize = useSyncExternalStore(
    subscribePreferences,
    () => {
      const stored = getStoredPageSize(gridKey, fallback);
      return allowedOptions.includes(stored) ? stored : fallback;
    },
    () => fallback
  );

  const setPageSize = useCallback(
    (newSize: number) => {
      setStoredPageSize(newSize, gridKey);
    },
    [gridKey]
  );

  return [pageSize, setPageSize];
}

interface RememberedCreds {
  username: string;
  rememberMe: boolean;
}

let cachedCreds: RememberedCreds = { username: "", rememberMe: false };
let lastRawCredsSignature = "";

export function getRememberedCredentials(): RememberedCreds {
  if (typeof window === "undefined") {
    return { username: "", rememberMe: false };
  }
  try {
    const rawUser = window.localStorage.getItem(PREFERENCE_KEYS.REMEMBERED_USERNAME) || "";
    const rawRemember = window.localStorage.getItem(PREFERENCE_KEYS.REMEMBER_ME) || "";
    const signature = `${rawUser}::${rawRemember}`;
    if (signature !== lastRawCredsSignature) {
      lastRawCredsSignature = signature;
      const rememberMe = getStorageItem<boolean>(PREFERENCE_KEYS.REMEMBER_ME, false);
      const username = rememberMe
        ? getStorageItem<string>(PREFERENCE_KEYS.REMEMBERED_USERNAME, "")
        : "";
      cachedCreds = { username, rememberMe };
    }
    return cachedCreds;
  } catch {
    return { username: "", rememberMe: false };
  }
}

const SERVER_DEFAULT_CREDS: RememberedCreds = { username: "", rememberMe: false };

export function getServerRememberedCredentials(): RememberedCreds {
  return SERVER_DEFAULT_CREDS;
}

/**
 * React 19 hook providing reactive credentials via useSyncExternalStore.
 */
export function useRememberedCredentials(): RememberedCreds {
  return useSyncExternalStore(
    subscribePreferences,
    getRememberedCredentials,
    getServerRememberedCredentials
  );
}

/**
 * Saves or clears remembered login credentials.
 */
export function saveRememberedCredentials(username: string, rememberMe: boolean): void {
  if (rememberMe && username.trim().length > 0) {
    setStorageItem(PREFERENCE_KEYS.REMEMBER_ME, true);
    setStorageItem(PREFERENCE_KEYS.REMEMBERED_USERNAME, username.trim());
  } else {
    removeStorageItem(PREFERENCE_KEYS.REMEMBER_ME);
    removeStorageItem(PREFERENCE_KEYS.REMEMBERED_USERNAME);
  }
}
