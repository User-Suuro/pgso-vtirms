export interface DeficiencyIssueOption {
  label: string;
  step: number;
}

export const DEFICIENCY_ISSUE_OPTIONS: readonly DeficiencyIssueOption[] = [
  { label: "Travel Order (TO)", step: 1 },
  { label: "Passenger Manifest", step: 1 },
  { label: "Destination / Schedule", step: 1 },
  { label: "Trip Ticket (TT)", step: 2 },
  { label: "Borrowed Unit Docs", step: 2 },
  { label: "Fuel Requisition (RIS)", step: 3 },
  { label: "Other Details", step: 4 },
] as const;

export function mapSingleIssueToStep(label: string | null | undefined): number {
  const lower = (label || "").toLowerCase();
  if (lower.includes("fuel") || lower.includes("ris")) return 3;
  if (
    lower.includes("trip ticket") ||
    lower.includes("borrowed") ||
    lower.includes("or & cr") ||
    lower.includes("vehicle") ||
    lower.includes("driver")
  ) {
    return 2;
  }
  if (lower.includes("other")) return 4;
  return 1;
}

export function parseDeficiencyIssues(reason: string | null | undefined): {
  items: { label: string; step: number }[];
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

  const steps = Array.from(new Set(items.map((i) => i.step))).sort((a, b) => a - b);
  return {
    items,
    steps,
    firstStep: steps[0] ?? 1,
  };
}
