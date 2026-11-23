"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Buildings,
  Car,
  Check,
  Clock,
  FileText,
  MagnifyingGlass,
  ShieldCheck,
  SlidersHorizontal,
  User,
  X,
} from "@phosphor-icons/react/dist/ssr";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { globalSearchAction } from "@/actions/search.actions";
import { useHiddenSearchCategories } from "@/lib/user-preferences";
import type { AppUserRole } from "@/types/dashboard.types";
import type {
  GlobalSearchCategory,
  GlobalSearchItem,
  GlobalSearchResponse,
} from "@/types/search.types";

interface GlobalSearchModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  query: string;
  onQueryChange: (nextQuery: string) => void;
  userKey?: string;
  roleKey?: AppUserRole;
  recentSearches: string[];
  onSelectRecent: (term: string) => void;
  onRemoveRecent: (term: string) => void;
  onCommitSearch: (term: string) => void;
  searchPlaceholder?: string;
}

const CATEGORY_ICONS: Record<GlobalSearchCategory, typeof FileText> = {
  trips: FileText,
  vehicles: Car,
  drivers: User,
  compliance: ShieldCheck,
  users: User,
  offices: Buildings,
};

const CATEGORY_LABELS: Record<GlobalSearchCategory, string> = {
  trips: "Trips & RIS",
  vehicles: "Vehicles",
  compliance: "LTO & GSIS",
  drivers: "Drivers",
  users: "Users",
  offices: "Offices",
};

function getAvailableCategoriesForRole(roleKey?: AppUserRole): GlobalSearchCategory[] {
  if (roleKey === "admin") {
    return ["trips", "vehicles", "compliance", "drivers", "users", "offices"];
  }
  if (roleKey === "irp") {
    return ["vehicles", "compliance"];
  }
  if (roleKey === "driver") {
    return ["trips"];
  }
  return ["trips", "vehicles", "drivers"];
}

function getStatusPillClass(tone: GlobalSearchItem["statusTone"]): string {
  if (tone === "emerald") {
    return "bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-300";
  }
  if (tone === "amber") {
    return "bg-amber-500/10 text-amber-700 border-amber-500/20 dark:text-amber-300";
  }
  if (tone === "destructive") {
    return "bg-rose-500/10 text-rose-700 border-rose-500/20 dark:text-rose-300";
  }
  if (tone === "primary") {
    return "bg-primary/10 text-primary border-primary/20";
  }
  return "bg-muted text-muted-foreground border-border";
}

/**
 * Wide global search overlay with full-width header bar, category visibility toggles,
 * minimal recent pills, and spaced flat categorized rows.
 */
export function GlobalSearchModal({
  open,
  onOpenChange,
  query,
  onQueryChange,
  userKey = "",
  roleKey,
  recentSearches,
  onSelectRecent,
  onRemoveRecent,
  onCommitSearch,
  searchPlaceholder = "Search Trip Tickets, RIS, Travel Orders, vehicles, drivers...",
}: GlobalSearchModalProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [results, setResults] = useState<GlobalSearchResponse>({
    query: "",
    groups: [],
    totalCount: 0,
  });
  const [isSearching, setIsSearching] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const availableCategories = useMemo(
    () => getAvailableCategoriesForRole(roleKey),
    [roleKey]
  );
  const { hiddenCategories, toggleCategory, resetCategories } =
    useHiddenSearchCategories(userKey);
  const hiddenSet = useMemo(() => new Set(hiddenCategories), [hiddenCategories]);

  const visibleGroups = useMemo(
    () => results.groups.filter((g) => !hiddenSet.has(g.category)),
    [results.groups, hiddenSet]
  );

  const hiddenMatchCount = useMemo(
    () =>
      results.groups
        .filter((g) => hiddenSet.has(g.category))
        .reduce((acc, g) => acc + g.items.length, 0),
    [results.groups, hiddenSet]
  );

  const activeHiddenInRoleCount = availableCategories.filter((cat) =>
    hiddenSet.has(cat)
  ).length;

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(focusTimer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      const clearTimer = window.setTimeout(() => {
        setResults({ query: "", groups: [], totalCount: 0 });
        setIsSearching(false);
      }, 0);
      return () => window.clearTimeout(clearTimer);
    }

    let cancelled = false;
    const debounce = window.setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await globalSearchAction(trimmed);
        if (!cancelled) {
          setResults(res);
        }
      } finally {
        if (!cancelled) {
          setIsSearching(false);
        }
      }
    }, 200);

    return () => {
      cancelled = true;
      window.clearTimeout(debounce);
    };
  }, [open, query]);

  const handleNavigate = (item: GlobalSearchItem) => {
    const clean = query.trim();
    if (clean.length >= 2) {
      onCommitSearch(clean);
    }
    onOpenChange(false);
    router.push(item.href);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="w-[calc(100%-2rem)] max-w-none sm:max-w-6xl p-0 gap-0 rounded-2xl overflow-hidden border border-border bg-card shadow-2xl top-14 sm:top-16 translate-y-0"
      >
        <DialogTitle className="sr-only">Global Search</DialogTitle>
        <DialogDescription className="sr-only">
          Search across trips, RIS, travel orders, vehicles, drivers, and linked records.
        </DialogDescription>

        {/* Full-Width Search Input Header */}
        <div className="w-full border-b border-border bg-card px-4 sm:px-8 py-3 flex items-center gap-2 sm:gap-3">
          <MagnifyingGlass className="size-5 text-muted-foreground shrink-0" />
          <Input
            ref={inputRef}
            type="text"
            autoComplete="off"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="h-10 flex-1 border-0 bg-transparent px-0 text-sm text-foreground placeholder:text-muted-foreground shadow-none focus-visible:ring-0"
          />
          {query.trim().length > 0 && (
            <button
              type="button"
              onClick={() => {
                onQueryChange("");
                inputRef.current?.focus();
              }}
              className="h-8 px-2.5 rounded-lg text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer shrink-0"
            >
              Clear
            </button>
          )}
          {availableCategories.length > 1 && (
            <button
              type="button"
              onClick={() => setShowFilters((prev) => !prev)}
              aria-expanded={showFilters}
              aria-label="Customize visible search categories"
              className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                showFilters || activeHiddenInRoleCount > 0
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              <SlidersHorizontal className="size-3.5 shrink-0" />
              <span className="hidden sm:inline">Categories</span>
              {activeHiddenInRoleCount > 0 && (
                <span className="font-mono text-[11px]">
                  {availableCategories.length - activeHiddenInRoleCount}/
                  {availableCategories.length}
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            aria-label="Close search"
            onClick={() => onOpenChange(false)}
            className="size-9 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer shrink-0"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Optional Category Toggle Strip */}
        {showFilters && availableCategories.length > 1 && (
          <div className="w-full border-b border-border bg-muted/30 px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-muted-foreground mr-1">
                Show in results:
              </span>
              {availableCategories.map((cat) => {
                const isVisible = !hiddenSet.has(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    className={`h-7 px-2.5 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      isVisible
                        ? "border-primary/30 bg-primary/10 text-primary"
                        : "border-border bg-card text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {isVisible && <Check className="size-3 shrink-0" weight="bold" />}
                    <span>{CATEGORY_LABELS[cat]}</span>
                  </button>
                );
              })}
            </div>
            {activeHiddenInRoleCount > 0 && (
              <button
                type="button"
                onClick={resetCategories}
                className="text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                Show all
              </button>
            )}
          </div>
        )}

        {/* Minimal Side-by-Side Recent Searches Pills */}
        {recentSearches.length > 0 && (
          <div className="w-full border-b border-border bg-muted/20 px-4 sm:px-8 py-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground shrink-0">
              <Clock className="size-3.5" />
              <span>Recent</span>
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {recentSearches.map((term) => (
                <div
                  key={term}
                  className="inline-flex items-center rounded-full border border-border bg-card hover:border-primary/40 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectRecent(term)}
                    className="h-7 pl-3 pr-1.5 text-xs font-medium text-foreground hover:text-primary cursor-pointer whitespace-nowrap"
                  >
                    {term}
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${term}`}
                    onClick={() => onRemoveRecent(term)}
                    className="h-7 pr-2 pl-0.5 text-muted-foreground hover:text-foreground cursor-pointer flex items-center"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Categorized Flat Results List (Centered Content with Empty White Space & Generous Category Spacing) */}
        <div className="max-h-[60vh] overflow-y-auto px-4 sm:px-10 py-6 bg-card">
          <div className="max-w-3xl mx-auto space-y-10">
            {!query.trim() ? (
              <div className="py-10 text-center space-y-2">
                <p className="text-sm font-semibold text-foreground">
                  Search anything across your workspace
                </p>
                <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
                  Enter a plate number, Trip Ticket #, RIS #, Travel Order, destination, or driver name. Searching a vehicle reveals all related trips, drivers, and compliance records.
                </p>
              </div>
            ) : isSearching && results.groups.length === 0 ? (
              <div className="py-10 text-center text-xs text-muted-foreground">
                Searching records for &ldquo;{query.trim()}&rdquo;...
              </div>
            ) : visibleGroups.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <p className="text-sm font-semibold text-foreground">
                  {hiddenMatchCount > 0
                    ? `${hiddenMatchCount} matching record(s) hidden by category filter`
                    : "No matching records found"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {hiddenMatchCount > 0 ? (
                    <button
                      type="button"
                      onClick={resetCategories}
                      className="text-primary font-semibold hover:underline cursor-pointer"
                    >
                      Show all categories
                    </button>
                  ) : (
                    "Try another plate number, ticket number, Travel Order, destination, or driver name."
                  )}
                </p>
              </div>
            ) : (
              <>
                {visibleGroups.map((group) => {
                  const CategoryIcon = CATEGORY_ICONS[group.category];
                  return (
                    <section key={group.category} className="space-y-2">
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-border">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                          <CategoryIcon className="size-4 text-primary shrink-0" />
                          <span>{group.label}</span>
                        </h3>
                        <span className="text-[11px] font-mono text-muted-foreground">
                          {group.items.length}
                        </span>
                      </div>

                      <div className="divide-y divide-border/60">
                        {group.items.map((item) => (
                          <Link
                            key={item.id}
                            href={item.href}
                            onClick={(e) => {
                              e.preventDefault();
                              handleNavigate(item);
                            }}
                            className="group py-2.5 px-2 -mx-2 rounded-lg hover:bg-muted/50 flex items-center justify-between gap-3 transition-colors"
                          >
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs sm:text-sm font-semibold text-foreground group-hover:text-primary truncate">
                                  {item.title}
                                </span>
                                {item.relationNote && (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-primary/10 text-primary shrink-0">
                                    {item.relationNote}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground truncate">
                                {item.subtitle}
                              </p>
                            </div>

                            {item.statusLabel && (
                              <span
                                className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold shrink-0 ${getStatusPillClass(item.statusTone)}`}
                              >
                                {item.statusLabel}
                              </span>
                            )}
                          </Link>
                        ))}
                      </div>
                    </section>
                  );
                })}

                {hiddenMatchCount > 0 && (
                  <div className="pt-2 text-center text-xs text-muted-foreground">
                    {hiddenMatchCount} additional match(es) in hidden categories &bull;{" "}
                    <button
                      type="button"
                      onClick={resetCategories}
                      className="text-primary font-semibold hover:underline cursor-pointer"
                    >
                      Show all
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
