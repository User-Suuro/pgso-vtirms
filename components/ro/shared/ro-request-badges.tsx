"use client";

interface CategoryBadgesProps {
  requestType: "pgso_pool" | "own_vehicle" | "borrowed_unit" | "convoy" | "emergency";
  approvalMode?: "digital" | "paper";
}

const REQUEST_TYPE_MAP: Record<
  CategoryBadgesProps["requestType"],
  { label: string; className: string }
> = {
  pgso_pool: {
    label: "Pool",
    className: "border-primary/30 bg-primary/10 text-primary",
  },
  borrowed_unit: {
    label: "Borrowed",
    className:
      "border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300",
  },
  own_vehicle: {
    label: "Own",
    className:
      "border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-400",
  },
  convoy: {
    label: "Convoy",
    className:
      "border-purple-500/30 bg-purple-500/10 text-purple-700 dark:text-purple-400",
  },
  emergency: {
    label: "Emergency",
    className:
      "border-destructive/30 bg-destructive/10 text-destructive font-semibold",
  },
};

export function RoRequestCategoryBadges({
  requestType,
  approvalMode,
}: CategoryBadgesProps) {
  const badge = REQUEST_TYPE_MAP[requestType] || REQUEST_TYPE_MAP.pgso_pool;

  return (
    <div className="flex items-center gap-1 flex-wrap">
      <span
        className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border whitespace-nowrap ${badge.className}`}
      >
        {badge.label}
      </span>
      {approvalMode && (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase border border-border bg-muted text-muted-foreground whitespace-nowrap">
          {approvalMode === "paper" ? "Paper" : "Digital"}
        </span>
      )}
    </div>
  );
}

interface StatusPillProps {
  label: string;
  tone: "primary" | "amber" | "emerald" | "destructive" | "muted";
  subtext?: string | null;
  alignRight?: boolean;
}

export function RoRequestStatusPill({
  label,
  tone,
  subtext,
  alignRight = false,
}: StatusPillProps) {
  const pillCls = {
    primary: "bg-primary/10 text-primary border-primary/20",
    amber: "bg-amber-500/10 text-amber-800 border-amber-500/25 dark:text-amber-300",
    emerald:
      "bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-400",
    destructive: "bg-destructive/10 text-destructive border-destructive/20",
    muted: "bg-muted text-muted-foreground border-border",
  }[tone];

  const dotCls = {
    primary: "bg-primary",
    amber: "bg-amber-500",
    emerald: "bg-emerald-500",
    destructive: "bg-destructive",
    muted: "bg-muted-foreground",
  }[tone];

  return (
    <div className={`space-y-0.5 min-w-0 ${alignRight ? "text-right" : ""}`}>
      <div className={alignRight ? "flex justify-end w-full" : "inline-flex max-w-full"}>
        <span
          title={label}
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap max-w-full ${pillCls}`}
        >
          <span className={`size-1.5 rounded-full shrink-0 ${dotCls}`} />
          <span className="truncate">{label}</span>
        </span>
      </div>
      {subtext && (
        <div className="text-[11px] text-muted-foreground truncate" title={subtext}>
          {subtext}
        </div>
      )}
    </div>
  );
}
