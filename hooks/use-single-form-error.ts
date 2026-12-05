"use client";

import { useLayoutEffect } from "react";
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

/** Smoothly scrolls the first invalid input into view and focuses it. */
export function scrollToInvalidField(path?: string) {
  if (typeof document === "undefined") return;
  const selector = path
    ? `[name="${CSS.escape(path)}"], [data-field-path="${CSS.escape(path)}"], [aria-invalid="true"]`
    : '[aria-invalid="true"]';
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  if (typeof el.focus === "function") {
    try {
      el.focus({ preventScroll: true });
    } catch {
      el.focus();
    }
  }
}

/**
 * Keeps a React Hook Form instance to a single visible error (the first invalid field
 * in visual order), never re-validates prematurely while typing, and auto-scrolls
 * directly to the invalid field when validation fails on submit/proceed.
 */
export function useSingleFormError<TFieldValues extends FieldValues>(
  form: UseFormReturn<TFieldValues>
) {
  const errorKey = collectErrorPaths(form.formState.errors).join("|");

  useLayoutEffect(() => {
    const errorPaths = errorKey ? errorKey.split("|") : [];
    if (errorPaths.length === 0) return;

    const mountedNames = Array.from(form.control._names.mount);
    const [visiblePath, ...hiddenPaths] = [...errorPaths].sort(
      (a, b) => getFieldRank(a, mountedNames) - getFieldRank(b, mountedNames)
    );

    if (hiddenPaths.length > 0) {
      form.clearErrors(hiddenPaths as Path<TFieldValues>[]);
    }

    const timer = window.setTimeout(() => {
      scrollToInvalidField(visiblePath);
    }, 30);
    return () => window.clearTimeout(timer);
  }, [errorKey, form]);
}
