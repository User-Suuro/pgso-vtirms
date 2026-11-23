"use client"

import * as React from "react"
import { format, isValid } from "date-fns"
import {
  CalendarBlank,
  Clock,
  CaretDown,
  CaretDoubleLeft,
  CaretDoubleRight,
  X,
} from "@phosphor-icons/react/dist/ssr"

import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export interface DateTimePickerProps {
  value?: string | Date | null
  onChange?: (isoString: string, dateObj?: Date) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  align?: "start" | "center" | "end"
  clearable?: boolean
  id?: string
  name?: string
  onBlur?: () => void
  fromYear?: number
  toYear?: number
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

function parseDateTime(val?: string | Date | null): Date | undefined {
  if (!val) return undefined
  if (val instanceof Date) return isValid(val) ? val : undefined
  if (typeof val === "string") {
    const d = new Date(val)
    return isValid(d) ? d : undefined
  }
  return undefined
}

export const DateTimePicker = React.forwardRef<HTMLButtonElement, DateTimePickerProps>(
  (
    {
      value,
      onChange,
      placeholder = "Pick date & time",
      disabled = false,
      className,
      align = "start",
      clearable = true,
      id,
      name,
      onBlur,
      fromYear = 1970,
      toYear,
    },
    ref
  ) => {
    const [open, setOpen] = React.useState(false)

    const selectedDate = React.useMemo(() => parseDateTime(value), [value])
    const [visibleMonth, setVisibleMonth] = React.useState<Date>(
      () => selectedDate || new Date()
    )

    const [timeStr, setTimeStr] = React.useState<string>(
      selectedDate ? format(selectedDate, "HH:mm") : "08:00"
    )

    React.useEffect(() => {
      if (selectedDate && isValid(selectedDate)) {
        setVisibleMonth(selectedDate)
        setTimeStr(format(selectedDate, "HH:mm"))
      }
    }, [selectedDate])

    const currentYear = new Date().getFullYear()
    const maxYear = toYear ?? currentYear + 20
    const yearsList = React.useMemo(() => {
      const list: number[] = []
      for (let y = maxYear; y >= fromYear; y--) {
        list.push(y)
      }
      return list
    }, [fromYear, maxYear])

    const handleDateSelect = (date: Date | undefined) => {
      if (!date) {
        onChange?.("", undefined)
        return
      }
      const [hours, minutes] = timeStr.split(":").map(Number)
      date.setHours(hours || 0, minutes || 0, 0, 0)
      setVisibleMonth(date)
      onChange?.(date.toISOString(), date)
    }

    const handleTimeChange = (newTime: string) => {
      setTimeStr(newTime)
      if (selectedDate) {
        const [hours, minutes] = newTime.split(":").map(Number)
        const updated = new Date(selectedDate)
        updated.setHours(hours || 0, minutes || 0, 0, 0)
        onChange?.(updated.toISOString(), updated)
      }
    }

    const handleClear = (e: React.MouseEvent) => {
      e.stopPropagation()
      onChange?.("", undefined)
    }

    const handlePrevYear = (e: React.MouseEvent) => {
      e.stopPropagation()
      const updated = new Date(visibleMonth)
      updated.setFullYear(updated.getFullYear() - 1)
      setVisibleMonth(updated)
    }

    const handleNextYear = (e: React.MouseEvent) => {
      e.stopPropagation()
      const updated = new Date(visibleMonth)
      updated.setFullYear(updated.getFullYear() + 1)
      setVisibleMonth(updated)
    }

    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          ref={ref}
          id={id}
          name={name}
          disabled={disabled}
          onBlur={onBlur}
          className={cn(
            "group/dt-picker flex h-10 w-full items-center justify-between rounded-lg border border-input bg-background px-3.5 py-2 text-xs sm:text-sm font-normal shadow-xs transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
            !selectedDate && "text-muted-foreground",
            className
          )}
        >
          <span className="flex items-center gap-2.5 truncate">
            <CalendarBlank className="size-4 shrink-0 text-muted-foreground group-hover/dt-picker:text-foreground transition-colors" />
            <span className="truncate">
              {selectedDate && isValid(selectedDate)
                ? format(selectedDate, "PPP p")
                : placeholder}
            </span>
          </span>

          <span className="flex items-center gap-1.5 shrink-0 ml-2">
            {clearable && selectedDate && !disabled && (
              <span
                role="button"
                tabIndex={0}
                onClick={handleClear}
                className="rounded-full p-1 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                title="Clear"
              >
                <X className="size-3.5" />
              </span>
            )}
            <CaretDown className="size-3.5 text-muted-foreground/70" />
          </span>
        </PopoverTrigger>

        <PopoverContent
          align={align}
          sideOffset={6}
          className="w-auto min-w-[308px] sm:min-w-[344px] p-0 z-50 rounded-xl border border-border bg-popover shadow-xl overflow-hidden"
        >
          {/* Year and Month Header */}
          <div className="p-2.5 border-b border-border/60 bg-muted/20 flex items-center justify-between gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={handlePrevYear}
              className="size-8 text-muted-foreground hover:text-foreground hover:bg-background cursor-pointer shrink-0 rounded-md"
              title="Previous Year (-1 yr)"
            >
              <CaretDoubleLeft className="size-3.5" />
            </Button>

            <div className="flex items-center gap-1.5 flex-1 justify-center">
              <Select
                value={String(visibleMonth.getMonth())}
                items={Object.fromEntries(MONTH_NAMES.map((m, idx) => [String(idx), m]))}
                onValueChange={(val) => {
                  if (val === null) return
                  const updated = new Date(visibleMonth)
                  updated.setMonth(Number(val))
                  setVisibleMonth(updated)
                }}
              >
                <SelectTrigger size="sm" className="h-8 w-[112px] px-2 text-xs font-semibold" aria-label="Select month">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MONTH_NAMES.map((m, idx) => (
                    <SelectItem key={m} value={String(idx)} className="text-xs">
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={String(visibleMonth.getFullYear())}
                onValueChange={(val) => {
                  if (val === null) return
                  const updated = new Date(visibleMonth)
                  updated.setFullYear(Number(val))
                  setVisibleMonth(updated)
                }}
              >
                <SelectTrigger size="sm" className="h-8 w-[84px] px-2 text-xs font-bold font-mono" aria-label="Select year">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {yearsList.map((y) => (
                    <SelectItem key={y} value={String(y)} className="text-xs font-mono">
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={handleNextYear}
              className="size-8 text-muted-foreground hover:text-foreground hover:bg-background cursor-pointer shrink-0 rounded-md"
              title="Next Year (+1 yr)"
            >
              <CaretDoubleRight className="size-3.5" />
            </Button>
          </div>

          <div className="p-1">
            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={handleDateSelect}
              month={visibleMonth}
              onMonthChange={setVisibleMonth}
              autoFocus
            />
          </div>

          <div className="p-3 border-t border-border/70 flex items-center justify-between gap-3 bg-muted/20">
            <div className="flex items-center gap-2">
              <Clock className="size-4 text-muted-foreground" />
              <input
                type="time"
                value={timeStr}
                onChange={(e) => handleTimeChange(e.target.value)}
                className="h-8 rounded-md border border-input bg-background px-2.5 text-xs font-mono shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={() => setOpen(false)}
              className="h-8 px-3.5 text-xs font-medium cursor-pointer"
            >
              Done
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    )
  }
)

DateTimePicker.displayName = "DateTimePicker"
