export type GlobalSearchCategory =
  | "trips"
  | "vehicles"
  | "drivers"
  | "compliance"
  | "users"
  | "offices";

export interface GlobalSearchItem {
  id: string;
  category: GlobalSearchCategory;
  title: string;
  subtitle: string;
  badge?: string;
  statusLabel?: string;
  statusTone?: "emerald" | "amber" | "destructive" | "primary" | "muted";
  relationNote?: string;
  href: string;
}

export interface GlobalSearchGroup {
  category: GlobalSearchCategory;
  label: string;
  items: GlobalSearchItem[];
}

export interface GlobalSearchResponse {
  query: string;
  groups: GlobalSearchGroup[];
  totalCount: number;
}
