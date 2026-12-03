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
  READ_NOTIFICATIONS_PREFIX: "vtirms_pref_read_notif_",
  RECENT_SEARCHES_PREFIX: "vtirms_pref_recent_search_",
  HIDDEN_SEARCH_CATEGORIES_PREFIX: "vtirms_pref_hidden_search_cats_",
  VIEWED_QUEUE_PREFIX: "vtirms_pref_viewed_queue_",
  NOTIF_SOUND_ENABLED: "vtirms_pref_notif_sound_enabled",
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

const EMPTY_READ_IDS: string[] = [];
const readNotifCache = new Map<string, { raw: string; ids: string[] }>();

function getStoredReadNotificationIds(userKey: string): string[] {
  if (typeof window === "undefined" || !userKey) {
    return EMPTY_READ_IDS;
  }
  try {
    const storageKey = `${PREFERENCE_KEYS.READ_NOTIFICATIONS_PREFIX}${userKey}`;
    const raw = window.localStorage.getItem(storageKey) || "";
    const cached = readNotifCache.get(storageKey);
    if (cached && cached.raw === raw) {
      return cached.ids;
    }
    if (!raw) {
      readNotifCache.set(storageKey, { raw: "", ids: EMPTY_READ_IDS });
      return EMPTY_READ_IDS;
    }
    const parsed = JSON.parse(raw);
    const ids = Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : EMPTY_READ_IDS;
    readNotifCache.set(storageKey, { raw, ids });
    return ids;
  } catch {
    return EMPTY_READ_IDS;
  }
}

function getServerReadNotificationIds(): string[] {
  return EMPTY_READ_IDS;
}

/**
 * React 19 hook tracking read notification IDs per user cleanly without hydration flicker.
 */
export function useReadNotificationIds(userKey: string): [string[], (ids: string[]) => void] {
  const readIds = useSyncExternalStore(
    subscribePreferences,
    () => getStoredReadNotificationIds(userKey),
    getServerReadNotificationIds
  );

  const markAsRead = useCallback(
    (ids: string[]) => {
      if (!userKey || ids.length === 0) return;
      const existing = getStoredReadNotificationIds(userKey);
      const merged = Array.from(new Set([...existing, ...ids])).slice(-100);
      setStorageItem(
        `${PREFERENCE_KEYS.READ_NOTIFICATIONS_PREFIX}${userKey}`,
        merged
      );
    },
    [userKey]
  );

  return [readIds, markAsRead];
}

const EMPTY_RECENT_SEARCHES: string[] = [];
const recentSearchCache = new Map<string, { raw: string; terms: string[] }>();

function getStoredRecentSearches(userKey: string): string[] {
  if (typeof window === "undefined" || !userKey) {
    return EMPTY_RECENT_SEARCHES;
  }
  try {
    const storageKey = `${PREFERENCE_KEYS.RECENT_SEARCHES_PREFIX}${userKey}`;
    const raw = window.localStorage.getItem(storageKey) || "";
    const cached = recentSearchCache.get(storageKey);
    if (cached && cached.raw === raw) {
      return cached.terms;
    }
    if (!raw) {
      recentSearchCache.set(storageKey, { raw: "", terms: EMPTY_RECENT_SEARCHES });
      return EMPTY_RECENT_SEARCHES;
    }
    const parsed = JSON.parse(raw);
    const terms = Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
      : EMPTY_RECENT_SEARCHES;
    recentSearchCache.set(storageKey, { raw, terms });
    return terms;
  } catch {
    return EMPTY_RECENT_SEARCHES;
  }
}

function getServerRecentSearches(): string[] {
  return EMPTY_RECENT_SEARCHES;
}

/**
 * React 19 hook managing per-user recent search pills safely via useSyncExternalStore.
 */
export function useRecentSearches(userKey: string): {
  recentSearches: string[];
  addRecentSearch: (term: string) => void;
  removeRecentSearch: (term: string) => void;
  clearRecentSearches: () => void;
} {
  const recentSearches = useSyncExternalStore(
    subscribePreferences,
    () => getStoredRecentSearches(userKey),
    getServerRecentSearches
  );

  const addRecentSearch = useCallback(
    (term: string) => {
      const clean = term.trim();
      if (!userKey || clean.length < 2) return;
      const existing = getStoredRecentSearches(userKey);
      const next = [
        clean,
        ...existing.filter((item) => item.toLowerCase() !== clean.toLowerCase()),
      ].slice(0, 6);
      setStorageItem(`${PREFERENCE_KEYS.RECENT_SEARCHES_PREFIX}${userKey}`, next);
    },
    [userKey]
  );

  const removeRecentSearch = useCallback(
    (term: string) => {
      if (!userKey) return;
      const existing = getStoredRecentSearches(userKey);
      const next = existing.filter((item) => item !== term);
      setStorageItem(`${PREFERENCE_KEYS.RECENT_SEARCHES_PREFIX}${userKey}`, next);
    },
    [userKey]
  );

  const clearRecentSearches = useCallback(() => {
    if (!userKey) return;
    removeStorageItem(`${PREFERENCE_KEYS.RECENT_SEARCHES_PREFIX}${userKey}`);
  }, [userKey]);

  return {
    recentSearches,
    addRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
  };
}

const EMPTY_HIDDEN_CATEGORIES: string[] = [];
const hiddenCatCache = new Map<string, { raw: string; cats: string[] }>();

function getStoredHiddenSearchCategories(userKey: string): string[] {
  if (typeof window === "undefined" || !userKey) {
    return EMPTY_HIDDEN_CATEGORIES;
  }
  try {
    const storageKey = `${PREFERENCE_KEYS.HIDDEN_SEARCH_CATEGORIES_PREFIX}${userKey}`;
    const raw = window.localStorage.getItem(storageKey) || "";
    const cached = hiddenCatCache.get(storageKey);
    if (cached && cached.raw === raw) {
      return cached.cats;
    }
    if (!raw) {
      hiddenCatCache.set(storageKey, { raw: "", cats: EMPTY_HIDDEN_CATEGORIES });
      return EMPTY_HIDDEN_CATEGORIES;
    }
    const parsed = JSON.parse(raw);
    const cats = Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : EMPTY_HIDDEN_CATEGORIES;
    hiddenCatCache.set(storageKey, { raw, cats });
    return cats;
  } catch {
    return EMPTY_HIDDEN_CATEGORIES;
  }
}

function getServerHiddenSearchCategories(): string[] {
  return EMPTY_HIDDEN_CATEGORIES;
}

/**
 * React 19 hook persisting which global search categories a user chose to hide.
 */
export function useHiddenSearchCategories(userKey: string): {
  hiddenCategories: string[];
  toggleCategory: (category: string) => void;
  resetCategories: () => void;
} {
  const hiddenCategories = useSyncExternalStore(
    subscribePreferences,
    () => getStoredHiddenSearchCategories(userKey),
    getServerHiddenSearchCategories
  );

  const toggleCategory = useCallback(
    (category: string) => {
      if (!userKey) return;
      const existing = getStoredHiddenSearchCategories(userKey);
      const next = existing.includes(category)
        ? existing.filter((c) => c !== category)
        : [...existing, category];
      setStorageItem(
        `${PREFERENCE_KEYS.HIDDEN_SEARCH_CATEGORIES_PREFIX}${userKey}`,
        next
      );
    },
    [userKey]
  );

  const resetCategories = useCallback(() => {
    if (!userKey) return;
    removeStorageItem(`${PREFERENCE_KEYS.HIDDEN_SEARCH_CATEGORIES_PREFIX}${userKey}`);
  }, [userKey]);

  return {
    hiddenCategories,
    toggleCategory,
    resetCategories,
  };
}

const EMPTY_VIEWED_QUEUE: string[] = [];
const viewedQueueCache = new Map<string, { raw: string; ids: string[] }>();

function getStoredViewedQueueIds(scopeKey: string): string[] {
  if (typeof window === "undefined" || !scopeKey) {
    return EMPTY_VIEWED_QUEUE;
  }
  try {
    const storageKey = `${PREFERENCE_KEYS.VIEWED_QUEUE_PREFIX}${scopeKey}`;
    const raw = window.localStorage.getItem(storageKey) || "";
    const cached = viewedQueueCache.get(storageKey);
    if (cached && cached.raw === raw) {
      return cached.ids;
    }
    if (!raw) {
      viewedQueueCache.set(storageKey, { raw: "", ids: EMPTY_VIEWED_QUEUE });
      return EMPTY_VIEWED_QUEUE;
    }
    const parsed = JSON.parse(raw);
    const ids = Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : EMPTY_VIEWED_QUEUE;
    viewedQueueCache.set(storageKey, { raw, ids });
    return ids;
  } catch {
    return EMPTY_VIEWED_QUEUE;
  }
}

export function markQueueIdsViewed(ids: string[], scopeKey = "ttp"): void {
  if (typeof window === "undefined" || !scopeKey || ids.length === 0) return;
  const existing = getStoredViewedQueueIds(scopeKey);
  const merged = Array.from(new Set([...existing, ...ids])).slice(-300);
  setStorageItem(`${PREFERENCE_KEYS.VIEWED_QUEUE_PREFIX}${scopeKey}`, merged);
}

/**
 * React 19 hook tracking which incoming TTP queue requests have been opened/viewed.
 */
export function useViewedQueueIds(scopeKey = "ttp"): [string[], (ids: string[]) => void] {
  const viewedIds = useSyncExternalStore(
    subscribePreferences,
    () => getStoredViewedQueueIds(scopeKey),
    () => EMPTY_VIEWED_QUEUE
  );

  const markViewed = useCallback(
    (ids: string[]) => {
      markQueueIdsViewed(ids, scopeKey);
    },
    [scopeKey]
  );

  return [viewedIds, markViewed];
}

function getStoredNotifSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  return getStorageItem<boolean>(PREFERENCE_KEYS.NOTIF_SOUND_ENABLED, true);
}

/**
 * React 19 hook controlling whether live notification chimes are enabled.
 */
export function useNotificationSoundEnabled(): [boolean, (enabled: boolean) => void] {
  const enabled = useSyncExternalStore(
    subscribePreferences,
    getStoredNotifSoundEnabled,
    () => true
  );

  const setEnabled = useCallback((next: boolean) => {
    setStorageItem(PREFERENCE_KEYS.NOTIF_SOUND_ENABLED, next);
  }, []);

  return [enabled, setEnabled];
}
