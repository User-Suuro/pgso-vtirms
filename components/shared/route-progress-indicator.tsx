"use client";

import { useEffect } from "react";
import {
  holdRouteProgress,
  releaseRouteProgress,
} from "@/components/layout/progressive-loading-bar";

/**
 * RouteProgressIndicator
 *
 * Mount this component inside any `loading.tsx` skeleton boundary.
 * When Next.js streams the skeleton, it signals `ProgressiveLoadingBar` to hold
 * the top loading progress bar active until the server component finishes streaming
 * and the actual page renders (unmounting this indicator).
 */
export function RouteProgressIndicator() {
  useEffect(() => {
    holdRouteProgress();
    return () => {
      releaseRouteProgress();
    };
  }, []);

  return null;
}
