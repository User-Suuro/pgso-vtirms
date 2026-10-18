"use client"

import * as React from "react"
import { Clock, CaretDown, X } from "@phosphor-icons/react/dist/ssr"

import { cn } from "cn"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

export interface TimePickerProps {
  value?: string | null
  onChange?: (timeString: string) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  align?: "start" | "center" | "end"
  clearable?: boolean
  id?: string
  name?: string
  onBlur?: () => void
  use12Hours?: boolean
}

// Convert 24h ("14:30") or loose time to 12h display string ("02:30 PM")
function formatToDisplayTime(time?: string | null, use12Hours: boolean = true): string {
  if (!time) return ""
  const trimmed = time.trim()
  if (!trimmed) return ""

  // Already 12h with AM/PM?
  if (/am|pm/i.test(trimmed)) return trimmed

  const parts = trimmed.split(":")
  if (parts.length >= 2) {
    const hours = parseInt(parts[0], 10)
    const minutes = parseInt(parts[1], 10)
    if (!isNaN(hours) && !isNaN(minutes)) {
      if (!use12Hours) {
        return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`
      }
      const period = hours >= 12 ? "PM" : "AM"
      const hour12 = hours % 12 === 0 ? 12 : hours % 12
      return `${String(hour12).padStart(2, "0")}:${String(minutes).padStart(2, "0")} ${period}`
    }
  }
  return trimmed
}

// Convert any time string to normalized 24-hour "HH:mm" for internal forms
function to24HourString(time?: string | null): string {
  if (!time) return ""
  const trimmed = time.trim()
  if (!trimmed) return ""

  const match12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(am|pm)?$/i)
  if (match12) {
    let hours = parseInt(match12[1], 10)
    const minutes = parseInt(match12[2], 10)
    const period = match12[3]?.toUpperCase()

    if (period === "PM" && hours < 12) hours += 12
    if (period === "AM" && hours === 12) hours = 0

    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`
  }

  return trimmed
}

const COMMON_PRESETS = [
  { label: "08:00 AM", value: "08:00" },
  { label: "09:00 AM", value: "09:00" },
  { label: "10:30 AM", value: "10:30" },
  { label: "12:00 PM (Noon)", value: "12:00" },
  { label: "01:00 PM", value: "13:00" },
  { label: "03:00 PM", value: "15:00" },
  { label: "05:00 PM", value: "17:00" },
  { label: "08:00 PM", value: "20:00" },
]

export const TimePicker = React.forwardRef<HTMLButtonElement, TimePickerProps>(
  (
    {
      value,
      onChange,
      placeholder = "Pick time",
      disabled = false,
      className,
      align = "start",
      clearable = true,
      id,
      name,
      onBlur,
      use12Hours = true,
    },
    ref
  ) => {
    const [open, setOpen] = React.useState(false)

    // Parse current 24-hour hour & minute
    const normalized24 = React.useMemo(() => to24HourString(value), [value])
    const { hour, minute, period } = React.useMemo(() => {
      if (!normalized24) return { hour: "08", minute: "00", period: "AM" }
      const [hStr, mStr] = normalized24.split(":")
      const hNum = parseInt(hStr || "8", 10)
      const isPm = hNum >= 12
      const h12 = hNum % 12 === 0 ? 12 : hNum % 12
      return {
        hour: String(h12).padStart(2, "0"),
        minute: (mStr || "00").slice(0, 2),
        period: isPm ? "PM" : "AM",
      }
    }, [normalized24])

    const [selectedHour, setSelectedHour] = React.useState(hour)
    const [selectedMinute, setSelectedMinute] = React.useState(minute)
    const [selectedPeriod, setSelectedPeriod] = React.useState(period)

    React.useEffect(() => {
      setSelectedHour(hour)
      setSelectedMinute(minute)
      setSelectedPeriod(period)
    }, [hour, minute, period])

    const applyTime = (h: string, m: string, p: string) => {
      let hNum = parseInt(h, 10)
      if (p === "PM" && hNum < 12) hNum += 12
      if (p === "AM" && hNum === 12) hNum = 0
      const final24 = `${String(hNum).padStart(2, "0")}:${m}`
      onChange?.(final24)
    }

    const handlePreset = (presetVal: string) => {
      onChange?.(presetVal)
      setOpen(false)
    }

    const handleClear = (e: React.MouseEvent) => {
      e.stopPropagation()
      onChange?.("")
    }

    const hours12 = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"))
    const minuteSteps = ["00", "05", "10", "15", "20", "25", "30", "35", "40", "45", "50", "55"]

    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          ref={ref}
          id={id}
          name={name}
          disabled={disabled}
          onBlur={onBlur}
          className={cn(
            "group/time-picker flex h-10 w-full items-center justify-between rounded-lg border border-input bg-background px-3.5 py-2 text-xs sm:text-sm font-normal shadow-xs transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
            !value && "text-muted-foreground",
            className
          )}
        >
          <span className="flex items-center gap-2.5 truncate">
            <Clock className="size-4 shrink-0 text-muted-foreground group-hover/time-picker:text-foreground transition-colors" />
            <span className="truncate font-mono">
              {value ? formatToDisplayTime(value, use12Hours) : placeholder}
            </span>
          </span>

          <span className="flex items-center gap-1.5 shrink-0 ml-2">
            {clearable && value && !disabled && (
              <span
                role="button"
                tabIndex={0}
                onClick={handleClear}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault()
                    handleClear(e as unknown as React.MouseEvent)
                  }
                }}
                className="rounded-full p-0.5 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                title="Clear time"
              >
                <X className="size-3" />
                <span className="sr-only">Clear time</span>
              </span>
            )}
            <CaretDown className="size-3 text-muted-foreground/70" />
          </span>
        </PopoverTrigger>

        <PopoverContent
          align={align}
          sideOffset={6}
          className="w-80 p-3.5 z-50 rounded-xl border border-border bg-popover shadow-xl space-y-3.5"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border/70 pb-2">
            <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <Clock className="size-3.5 text-primary" />
              <span>Select Time</span>
            </span>
            <span className="text-xs font-mono font-bold text-primary bg-primary/10 px-2 py-0.5 rounded">
              {selectedHour}:{selectedMinute} {selectedPeriod}
            </span>
          </div>

          {/* Time Picker Columns */}
          <div className="grid grid-cols-3 gap-2">
            {/* Hour List */}
            <div className="flex flex-col gap-1">
              <span className="text-[10px] uppercase font-bold text-muted-foreground text-center">
                Hour
              </span>
              <div className="h-32 overflow-y-auto rounded-md border border-border/60 bg-muted/20 p-1 space-y-0.5">
                {hours12.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => {
                      setSelectedHour(h)
                      applyTime(h, selectedMinute, selectedPeriod)
                    }}
                    className={cn(
                      "w-full py-1 text-center text-xs rounded transition-colors font-mono cursor-pointer",
                      selectedHour === h
                        ? "bg-primary text-primary-foreground font-bold shadow-2xs"
                        : "hover:bg-accent text-foreground"
                    )}
                  >
                    {h}
                  </button>
                ))}
              </div>
            </div>

            {/* Minute List */}
            <div className="flex flex-col gap-1">
              <span className="text-[10px] uppercase font-bold text-muted-foreground text-center">
                Minute
              </span>
              <div className="h-32 overflow-y-auto rounded-md border border-border/60 bg-muted/20 p-1 space-y-0.5">
                {minuteSteps.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setSelectedMinute(m)
                      applyTime(selectedHour, m, selectedPeriod)
                    }}
                    className={cn(
                      "w-full py-1 text-center text-xs rounded transition-colors font-mono cursor-pointer",
                      selectedMinute === m
                        ? "bg-primary text-primary-foreground font-bold shadow-2xs"
                        : "hover:bg-accent text-foreground"
                    )}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {/* Period (AM/PM) */}
            <div className="flex flex-col gap-1">
              <span className="text-[10px] uppercase font-bold text-muted-foreground text-center">
                Period
              </span>
              <div className="flex flex-col gap-1.5 p-1 rounded-md border border-border/60 bg-muted/20">
                {(["AM", "PM"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      setSelectedPeriod(p)
                      applyTime(selectedHour, selectedMinute, p)
                    }}
                    className={cn(
                      "w-full py-2 text-center text-xs font-bold rounded transition-colors cursor-pointer",
                      selectedPeriod === p
                        ? "bg-primary text-primary-foreground shadow-2xs"
                        : "hover:bg-accent text-foreground"
                    )}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Quick Presets */}
          <div className="space-y-1.5 pt-1 border-t border-border/70">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
              Quick Presets
            </span>
            <div className="grid grid-cols-2 gap-1 max-h-20 overflow-y-auto">
              {COMMON_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => handlePreset(preset.value)}
                  className="px-2 py-1 text-left text-[11px] font-mono rounded border border-border/50 bg-background hover:bg-muted/60 transition-colors text-foreground cursor-pointer truncate"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Done Button */}
          <div className="flex items-center justify-end gap-2 pt-1 border-t border-border/60">
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={() => setOpen(false)}
              className="h-7 px-3 text-xs w-full cursor-pointer"
            >
              Done
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    )
  }
)

TimePicker.displayName = "TimePicker"
