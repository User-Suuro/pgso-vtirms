import type { ReadinessTone } from "@/lib/fleet-readiness";

const TONE_BADGE_CLASSES: Record<ReadinessTone, string> = {
  emerald:
    "bg-emerald-500/10 text-emerald-700 border-emerald-500/25 dark:text-emerald-300",
  amber: "bg-amber-500/10 text-amber-700 border-amber-500/25 dark:text-amber-300",
  destructive:
    "bg-rose-500/10 text-rose-700 border-rose-500/25 dark:text-rose-300",
  muted: "bg-muted text-muted-foreground border-border",
};

const TONE_DOT_CLASSES: Record<ReadinessTone, string> = {
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  destructive: "bg-rose-500",
  muted: "bg-muted-foreground",
};

interface ReadinessPillsProps {
  vehicleValidityLabel: string;
  vehicleValidityTone: ReadinessTone;
  driverValidityLabel: string;
  driverValidityTone: ReadinessTone;
}

/**
 * Renders Vehicle and Chauffeur readiness status pills side-by-side.
 */
export function ReadinessPills({
  vehicleValidityLabel,
  vehicleValidityTone,
  driverValidityLabel,
  driverValidityTone,
}: ReadinessPillsProps) {
  const pills: { prefix: string; label: string; tone: ReadinessTone }[] = [
    { prefix: "Vehicle", label: vehicleValidityLabel, tone: vehicleValidityTone },
    { prefix: "Driver", label: driverValidityLabel, tone: driverValidityTone },
  ];

  return (
    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
      {pills.map((pill) => (
        <span
          key={pill.prefix}
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${TONE_BADGE_CLASSES[pill.tone]}`}
        >
          <span
            className={`size-1.5 rounded-full shrink-0 ${TONE_DOT_CLASSES[pill.tone]}`}
          />
          <span>
            {pill.prefix}: {pill.label}
          </span>
        </span>
      ))}
    </div>
  );
}
