"use client"

import * as React from "react"
import { format, isValid } from "date-fns"
import {
  CalendarBlank,
  CaretDoubleLeft,
  CaretDoubleRight,
  X,
} from "@phosphor-icons/react/dist/ssr"

import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

export interface DatePickerProps {
  value?: string | Date | null
  onChange?: (dateString: string, dateObj?: Date) => void
  onSelect?: (date: Date | undefined) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  align?: "start" | "center" | "end"
  minDate?: Date
  maxDate?: Date
  clearable?: boolean
  id?: string
  name?: string
  onBlur?: () => void
  dateFormat?: string // e.g. "MM/dd/yyyy"
  isExpiration?: boolean // Maintained for backward compatibility (no quick chips rendered)
  showYearNavigation?: boolean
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

// Flexible parser for dates typed by user or stored in database
function parseAnyDate(val?: string | Date | null): Date | undefined {
  if (!val) return undefined
  if (val instanceof Date) return isValid(val) ? val : undefined
  if (typeof val === "string") {
    const trimmed = val.trim()
    if (!trimmed) return undefined

    // MM/DD/YYYY or M/D/YYYY
    const m1 = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/)
    if (m1) {
      const month = parseInt(m1[1], 10) - 1
      const day = parseInt(m1[2], 10)
      const year = parseInt(m1[3], 10)
      const d = new Date(year, month, day)
      if (isValid(d) && d.getMonth() === month && d.getDate() === day) {
        return d
      }
    }

    // YYYY-MM-DD or YYYY/MM/DD
    const m2 = trimmed.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/)
    if (m2) {
      const year = parseInt(m2[1], 10)
      const month = parseInt(m2[2], 10) - 1
      const day = parseInt(m2[3], 10)
      const d = new Date(year, month, day)
      if (isValid(d) && d.getMonth() === month && d.getDate() === day) {
        return d
      }
    }

    const d = new Date(trimmed)
    return isValid(d) ? d : undefined
  }
  return undefined
}

// Format Date to standard local YYYY-MM-DD for form actions & databases
function formatLocalDate(date?: Date | null): string {
  if (!date || !isValid(date)) return ""
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export const DatePicker = React.forwardRef<HTMLInputElement, DatePickerProps>(
  (
    {
      value,
      onChange,
      onSelect,
      placeholder = "MM/DD/YYYY",
      disabled = false,
      className,
      align = "end",
      minDate,
      maxDate,
      clearable = true,
      id,
      name,
      onBlur,
      dateFormat = "MM/dd/yyyy",
      showYearNavigation = true,
      fromYear = 1950,
      toYear,
    },
    ref
  ) => {
    const [open, setOpen] = React.useState(false)

    // Current parsed date object
    const selectedDate = React.useMemo(() => parseAnyDate(value), [value])

    // Local text input value allowing direct typing (e.g. "07/03/2027")
    const [inputValue, setInputValue] = React.useState<string>(() =>
      selectedDate ? format(selectedDate, dateFormat) : ""
    )

    // Synchronize text input when external value prop changes
    React.useEffect(() => {
      if (selectedDate && isValid(selectedDate)) {
        setInputValue(format(selectedDate, dateFormat))
      } else if (!value) {
        setInputValue("")
      }
    }, [selectedDate, value, dateFormat])

    // Controls the currently visible calendar month & year
    const [visibleMonth, setVisibleMonth] = React.useState<Date>(
      () => selectedDate || new Date()
    )

    React.useEffect(() => {
      if (selectedDate && isValid(selectedDate)) {
        setVisibleMonth(selectedDate)
      }
    }, [selectedDate])

    // Year range for dropdown
    const currentYear = new Date().getFullYear()
    const maxDropdownYear = toYear ?? currentYear + 25
    const minDropdownYear = fromYear

    const yearsList = React.useMemo(() => {
      const list: number[] = []
      for (let y = maxDropdownYear; y >= minDropdownYear; y--) {
        list.push(y)
      }
      return list
    }, [minDropdownYear, maxDropdownYear])

    // When a date is selected from the calendar
    const handleCalendarSelect = (date: Date | undefined) => {
      if (date && isValid(date)) {
        const formattedDisplay = format(date, dateFormat)
        const dateString = formatLocalDate(date)
        setInputValue(formattedDisplay)
        setVisibleMonth(date)
        onChange?.(dateString, date)
        onSelect?.(date)
      } else {
        setInputValue("")
        onChange?.("", undefined)
        onSelect?.(undefined)
      }
      setOpen(false)
    }

    // Direct typing in the text input (e.g. 07/03/2027)
    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const rawText = e.target.value
      setInputValue(rawText)

      if (!rawText.trim()) {
        onChange?.("", undefined)
        onSelect?.(undefined)
        return
      }

      const parsed = parseAnyDate(rawText)
      if (parsed && isValid(parsed)) {
        const dateString = formatLocalDate(parsed)
        setVisibleMonth(parsed)
        onChange?.(dateString, parsed)
        onSelect?.(parsed)
      }
    }

    // On blur: reformat to clean MM/dd/yyyy if valid, or restore previous valid date
    const handleInputBlur = (e: React.FocusEvent<HTMLInputElement>) => {
      onBlur?.()

      const parsed = parseAnyDate(inputValue)
      if (parsed && isValid(parsed)) {
        setInputValue(format(parsed, dateFormat))
      } else if (!inputValue.trim()) {
        setInputValue("")
        onChange?.("", undefined)
      } else if (selectedDate && isValid(selectedDate)) {
        // Restore last valid selected date
        setInputValue(format(selectedDate, dateFormat))
      }
    }

    const handleClear = (e: React.MouseEvent) => {
      e.stopPropagation()
      setInputValue("")
      onChange?.("", undefined)
      onSelect?.(undefined)
    }

    const handleQuickToday = (e: React.MouseEvent) => {
      e.stopPropagation()
      const today = new Date()
      handleCalendarSelect(today)
    }

    const handleMonthChange = (monthIndex: number) => {
      const updated = new Date(visibleMonth)
      updated.setMonth(monthIndex)
      setVisibleMonth(updated)
    }

    const handleYearChange = (year: number) => {
      const updated = new Date(visibleMonth)
      updated.setFullYear(year)
      setVisibleMonth(updated)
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
        <div className={cn("relative flex items-center w-full", className)}>
          {/* Direct Text Input */}
          <Input
            ref={ref}
            id={id}
            name={name}
            type="text"
            value={inputValue}
            onChange={handleInputChange}
            onBlur={handleInputBlur}
            placeholder={placeholder}
            disabled={disabled}
            className={cn(
              "h-10 text-xs sm:text-sm bg-background font-normal",
              clearable && inputValue ? "pr-16" : "pr-10"
            )}
          />

          {/* Action icons on the right */}
          <div className="absolute right-1.5 flex items-center gap-0.5">
            {clearable && inputValue && !disabled && (
              <button
                type="button"
                onClick={handleClear}
                tabIndex={-1}
                className="size-7 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                title="Clear date"
              >
                <X className="size-3.5" />
                <span className="sr-only">Clear date</span>
              </button>
            )}

            {/* Calendar Icon Button Trigger */}
            <PopoverTrigger
              type="button"
              disabled={disabled}
              className="size-8 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
              title="Open calendar date picker"
              aria-label="Open calendar date picker"
            >
              <CalendarBlank className="size-4" />
            </PopoverTrigger>
          </div>
        </div>

        <PopoverContent
          align={align}
          sideOffset={6}
          className="w-auto min-w-[308px] sm:min-w-[344px] p-0 z-50 rounded-xl border border-border bg-popover shadow-xl overflow-hidden"
        >
          {/* Month & Year Navigation Toolbar */}
          {showYearNavigation && (
            <div className="p-2.5 border-b border-border/60 bg-muted/20 flex items-center justify-between gap-1.5">
              {/* Jump -1 Year */}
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

              {/* Month Dropdown */}
              <div className="flex items-center gap-1.5 flex-1 justify-center">
                <select
                  value={visibleMonth.getMonth()}
                  onChange={(e) => handleMonthChange(Number(e.target.value))}
                  className="h-8 text-xs font-semibold bg-background border border-border rounded-md px-2 py-0 text-foreground cursor-pointer focus:outline-none focus:ring-1 focus:ring-ring shadow-2xs"
                  aria-label="Select month"
                >
                  {MONTH_NAMES.map((m, idx) => (
                    <option key={m} value={idx}>
                      {m}
                    </option>
                  ))}
                </select>

                {/* Year Dropdown */}
                <select
                  value={visibleMonth.getFullYear()}
                  onChange={(e) => handleYearChange(Number(e.target.value))}
                  className="h-8 text-xs font-bold font-mono bg-background border border-border rounded-md px-2 py-0 text-foreground cursor-pointer focus:outline-none focus:ring-1 focus:ring-ring shadow-2xs"
                  aria-label="Select year"
                >
                  {yearsList.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              {/* Jump +1 Year */}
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
          )}

          {/* Spacious Calendar Grid */}
          <div className="p-1">
            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={handleCalendarSelect}
              month={visibleMonth}
              onMonthChange={setVisibleMonth}
              disabled={(date) => {
                if (minDate && date < minDate) return true
                if (maxDate && date > maxDate) return true
                return false
              }}
              autoFocus
            />
          </div>

          {/* Footer Actions */}
          <div className="p-2.5 border-t border-border/60 bg-muted/10 flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleQuickToday}
              className="h-7.5 px-3 text-xs font-medium cursor-pointer hover:bg-background"
            >
              Today
            </Button>
            {clearable && (inputValue || selectedDate) && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClear}
                className="h-7.5 px-3 text-xs font-medium text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
              >
                Clear
              </Button>
            )}
          </div>
        </PopoverContent>
      </Popover>
    )
  }
)

DatePicker.displayName = "DatePicker"
