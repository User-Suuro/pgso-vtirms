"use client";

import { useLayoutEffect, useRef } from "react";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";

/** Collects dotted paths of every field-level error (skips the form-level `root` bucket). */
function collectErrorPaths(node: unknown, prefix = ""): string[] {
  if (!node || typeof node !== "object") return [];
  const record = node as Record<string, unknown>;
  if (prefix && typeof record.type === "string") return [prefix];
  return Object.entries(record).flatMap(([key, child]) => {
    if (key === "ref" || (!prefix && key === "root")) return [];
    return collectErrorPaths(child, prefix ? `${prefix}.${key}` : key);
  });
}

/** Ranks a path by field registration order, which follows the rendered (visual) order. */
function getFieldRank(path: string, mountedNames: string[]): number {
  const index = mountedNames.findIndex(
    (name) => name === path || name.startsWith(`${path}.`) || path.startsWith(`${name}.`)
  );
  return index === -1 ? Number.MAX_SAFE_INTEGER : index;
}

/**
 * Keeps a React Hook Form instance to a single visible error: the first invalid field
 * in visual order. Hidden errors are re-validated once the visible one is fixed, so the
 * next problem surfaces one at a time.
 */
export function useSingleFormError<TFieldValues extends FieldValues>(
  form: UseFormReturn<TFieldValues>
) {
  const errorKey = collectErrorPaths(form.formState.errors).join("|");
  const hiddenPathsRef = useRef<string[]>([]);

  useLayoutEffect(() => {
    const errorPaths = errorKey ? errorKey.split("|") : [];

    if (errorPaths.length > 1) {
      const mountedNames = Array.from(form.control._names.mount);
      const [visiblePath, ...hiddenPaths] = [...errorPaths].sort(
        (a, b) => getFieldRank(a, mountedNames) - getFieldRank(b, mountedNames)
      );
      hiddenPathsRef.current = Array.from(
        new Set([...hiddenPathsRef.current, ...hiddenPaths])
      ).filter((path) => path !== visiblePath);
      form.clearErrors(hiddenPaths as Path<TFieldValues>[]);
      return;
    }

    if (errorPaths.length === 0 && hiddenPathsRef.current.length > 0) {
      const pendingPaths = hiddenPathsRef.current;
      hiddenPathsRef.current = [];
      void form.trigger(pendingPaths as Path<TFieldValues>[]);
    }
  }, [errorKey, form]);
}
