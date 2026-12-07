export interface DeficiencyIssueOption {
  label: string;
  step: number | null;
  requiresBorrowed?: boolean;
  requiresFuelRis?: boolean;
}

export const DEFICIENCY_ISSUE_OPTIONS: readonly DeficiencyIssueOption[] = [
  { label: "Travel Order (TO)", step: 1 },
  { label: "Destination / Schedule", step: 1 },
  { label: "Borrowed Unit Docs", step: 1, requiresBorrowed: true },
  { label: "Passenger Manifest", step: 2 },
  { label: "Trip Ticket (TT)", step: 2 },
  { label: "Fuel Requisition (RIS)", step: 3, requiresFuelRis: true },
  { label: "Other Details", step: null },
] as const;

export function mapSingleIssueToStep(label: string | null | undefined): number | null {
  const lower = (label || "").toLowerCase();
  if (lower.includes("fuel") || lower.includes("ris")) return 3;
  if (lower.includes("passenger") || lower.includes("trip ticket")) return 2;
  if (lower.includes("other")) return null;
  return 1;
}

export const LIQUIDATION_REVISION_PREFIX = "Liquidation Revision:";

export interface LiquidationRevisionOption {
  label: string;
  requiresFuelRis?: boolean;
}

export const LIQUIDATION_REVISION_OPTIONS: readonly LiquidationRevisionOption[] = [
  { label: "Itinerary / Waypoints" },
  { label: "Odometer Reading" },
  { label: "Fuel Consumed / Receipt", requiresFuelRis: true },
  { label: "Signed Trip Ticket Scan" },
  { label: "Signed RIS Scan", requiresFuelRis: true },
  { label: "Other Details" },
] as const;

export function isLiquidationRevisionReason(reason: string | null | undefined): boolean {
  return Boolean((reason || "").trim().startsWith(LIQUIDATION_REVISION_PREFIX));
}

export function parseLiquidationRevisionIssues(reason: string | null | undefined): string[] {
  const raw = (reason || "").trim();
  if (!raw.startsWith(LIQUIDATION_REVISION_PREFIX)) return [];
  return raw
    .slice(LIQUIDATION_REVISION_PREFIX.length)
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseDeficiencyIssues(reason: string | null | undefined): {
  items: { label: string; step: number | null }[];
  steps: number[];
  firstStep: number;
} {
  const cleaned = (reason || "").replace(
    /^returned by (?:office head|go\s*\/\s*pa)\s*:\s*/i,
    ""
  );
  const rawParts = cleaned
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);

  const items = rawParts.map((label) => ({
    label,
    step: mapSingleIssueToStep(label),
  }));

  const steps = Array.from(
    new Set(items.map((i) => i.step).filter((s): s is number => s !== null))
  ).sort((a, b) => a - b);
  return {
    items,
    steps,
    firstStep: steps[0] ?? 1,
  };
}
