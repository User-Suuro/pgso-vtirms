"use client";

import { useEffect, useState } from "react";

export interface DriverAccessibilityPrefs {
  largeText: boolean;
  highContrast: boolean;
}

const STORAGE_KEY = "vtirms_driver_accessibility_v1";
const CHANGE_EVENT = "vtirms-driver-a11y-changed";

const DEFAULT_PREFS: DriverAccessibilityPrefs = {
  largeText: false,
  highContrast: false,
};

export function readDriverAccessibilityPrefs(): DriverAccessibilityPrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<DriverAccessibilityPrefs>;
    return {
      largeText: Boolean(parsed.largeText),
      highContrast: Boolean(parsed.highContrast),
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveDriverAccessibilityPrefs(
  next: DriverAccessibilityPrefs
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: next }));
  } catch {
    // Ignore storage quota errors
  }
}

export function useDriverAccessibilityPrefs(): [
  DriverAccessibilityPrefs,
  (patch: Partial<DriverAccessibilityPrefs>) => void,
] {
  const [prefs, setPrefs] = useState<DriverAccessibilityPrefs>(DEFAULT_PREFS);

  useEffect(() => {
    const sync = () => setPrefs(readDriverAccessibilityPrefs());
    sync();
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const updatePrefs = (patch: Partial<DriverAccessibilityPrefs>) => {
    const merged: DriverAccessibilityPrefs = {
      ...readDriverAccessibilityPrefs(),
      ...patch,
    };
    setPrefs(merged);
    saveDriverAccessibilityPrefs(merged);
  };

  return [prefs, updatePrefs];
}
