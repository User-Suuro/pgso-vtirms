"use client";

import { Clock } from "@phosphor-icons/react/dist/ssr";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface TimePresetOption {
  time: string;
  label: string;
}

interface TimeInputFieldProps {
  value: string;
  onChange: (nextTime: string) => void;
  presets?: TimePresetOption[];
  disabled?: boolean;
  error?: boolean;
  ariaLabel?: string;
  className?: string;
}

export function formatTime12HourLabel(time24: string): string {
  if (!time24 || !time24.includes(":")) return "—";
  const [rawH, rawM] = time24.split(":");
  const h = parseInt(rawH, 10);
  const m = parseInt(rawM, 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return time24;
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${period}`;
}

export function TimeInputField({
  value,
  onChange,
  presets,
  disabled = false,
  error = false,
  ariaLabel = "Select or type time",
  className,
}: TimeInputFieldProps) {
  return (
    <div className={cn("space-y-2", className)}>
      <div className="relative flex items-center">
        <Clock className="size-4 text-muted-foreground absolute left-3 pointer-events-none" />
        <Input
          type="time"
          step={60}
          value={value || ""}
          disabled={disabled}
          aria-label={ariaLabel}
          aria-invalid={error}
          onChange={(e) => onChange(e.target.value)}
          className={cn(
            "h-10 pl-9 pr-20 text-xs font-mono bg-card",
            error && "border-destructive focus-visible:ring-destructive"
          )}
        />
        {value && (
          <span className="absolute right-3 text-[11px] font-mono font-semibold text-muted-foreground pointer-events-none hidden sm:inline">
            {formatTime12HourLabel(value)}
          </span>
        )}
      </div>

      {presets && presets.length > 0 && !disabled && (
        <div className="flex flex-wrap gap-1">
          {presets.map((preset) => {
            const isSelected = value === preset.time;
            return (
              <button
                key={preset.time}
                type="button"
                onClick={() => onChange(preset.time)}
                className={cn(
                  "h-7 px-2 rounded-md border text-[11px] font-medium transition-colors cursor-pointer",
                  isSelected
                    ? "bg-primary text-primary-foreground border-primary font-bold"
                    : "bg-card border-border text-muted-foreground hover:text-foreground hover:bg-muted"
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
