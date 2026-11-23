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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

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
function parseAnyDate(
  val?: string | Date | null,
  allowTwoDigitYear = false
): Date | undefined {
  if (!val) return undefined
  if (val instanceof Date) return isValid(val) ? val : undefined
  if (typeof val === "string") {
    const trimmed = val.trim()
    if (!trimmed) return undefined

    // 1. MM/DD/YYYY or M/D/YYYY (e.g. 10/25/2026 or 1/5/2026)
    const m1 = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/)
    if (m1) {
      const month = parseInt(m1[1], 10) - 1
      const day = parseInt(m1[2], 10)
      const year = parseInt(m1[3], 10)
      const d = new Date(year, month, day)
      if (
        isValid(d) &&
        d.getMonth() === month &&
        d.getDate() === day &&
        year >= 1900 &&
        year <= 2100
      ) {
        return d
      }
      return undefined
    }

    // 2. YYYY-MM-DD or YYYY/MM/DD (e.g. 2026-10-25)
    const m2 = trimmed.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/)
    if (m2) {
      const year = parseInt(m2[1], 10)
      const month = parseInt(m2[2], 10) - 1
      const day = parseInt(m2[3], 10)
      const d = new Date(year, month, day)
      if (
        isValid(d) &&
        d.getMonth() === month &&
        d.getDate() === day &&
        year >= 1900 &&
        year <= 2100
      ) {
        return d
      }
      return undefined
    }

    // 3. MMDDYYYY (8 consecutive digits, e.g. 10252026)
    const m3 = trimmed.match(/^(\d{2})(\d{2})(\d{4})$/)
    if (m3) {
      const month = parseInt(m3[1], 10) - 1
      const day = parseInt(m3[2], 10)
      const year = parseInt(m3[3], 10)
      const d = new Date(year, month, day)
      if (
        isValid(d) &&
        d.getMonth() === month &&
        d.getDate() === day &&
        year >= 1900 &&
        year <= 2100
      ) {
        return d
      }
      return undefined
    }

    // 4. MM/DD/YY (2-digit year, only on blur/explicit parsing, e.g. 10/25/26)
    if (allowTwoDigitYear) {
      const m4 = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2})$/)
      if (m4) {
        const month = parseInt(m4[1], 10) - 1
        const day = parseInt(m4[2], 10)
        const rawYear = parseInt(m4[3], 10)
        const year = rawYear < 50 ? 2000 + rawYear : 1900 + rawYear
        const d = new Date(year, month, day)
        if (isValid(d) && d.getMonth() === month && d.getDate() === day) {
          return d
        }
        return undefined
      }
    }

    // 5. Explicit ISO 8601 strings from backend (e.g. 2026-10-25T00:00:00.000Z)
    if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
      const d = new Date(trimmed)
      return isValid(d) ? d : undefined
    }

    // 6. Explicit month name strings (e.g. "October 25, 2026")
    if (/^[A-Za-z]{3,}\s+\d{1,2},?\s+\d{4}$/.test(trimmed)) {
      const d = new Date(trimmed)
      return isValid(d) ? d : undefined
    }

    // Never fallback to new Date(trimmed) on arbitrary numbers/keystrokes like "1" or "20"!
    return undefined
  }
  return undefined
}

/**
 * Auto-formats typed date with slashes (e.g. 10252026 -> 10/25/2026)
 * Respects backspacing so users never get stuck on a slash.
 */
function formatDateInput(raw: string, isDeleting: boolean): string {
  if (!raw) return ""

  const trimmed = raw.trim()

  // If pasted YYYY-MM-DD or YYYY/MM/DD, convert to MM/DD/YYYY
  const mYmd = trimmed.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/)
  if (mYmd) {
    const year = mYmd[1]
    const month = mYmd[2].padStart(2, "0")
    const day = mYmd[3].padStart(2, "0")
    return `${month}/${day}/${year}`
  }

  let adjusted = raw
  if (!isDeleting) {
    // If user explicitly types single-digit month with slash (e.g. "1/"), pad to "01/"
    if (/^\d\//.test(adjusted)) {
      adjusted = "0" + adjusted
    }
    // If user explicitly types single-digit day with slash (e.g. "01/5/"), pad to "01/05/"
    if (/^\d{2}\/\d\//.test(adjusted)) {
      adjusted = adjusted.slice(0, 3) + "0" + adjusted.slice(3)
    }
  }

  const clean = adjusted.replace(/[^\d\/]/g, "")
  const digits = clean.replace(/\D/g, "").slice(0, 8)

  if (isDeleting) {
    return clean.slice(0, 10)
  }

  if (digits.length <= 2) {
    if (digits.length === 2 && !clean.endsWith("/")) {
      return digits + "/"
    }
    return clean
  } else if (digits.length <= 4) {
    const month = digits.slice(0, 2)
    const day = digits.slice(2)
    if (day.length === 2) {
      return `${month}/${day}/`
    }
    return `${month}/${day}`
  } else {
    const month = digits.slice(0, 2)
    const day = digits.slice(2, 4)
    const year = digits.slice(4, 8)
    return `${month}/${day}/${year}`
  }
}

/**
 * Validates date string and returns validation result.
 * Detects invalid months (e.g. 13), invalid days (e.g. 35, Feb 30), and years outside 1900-2100.
 */
function validateDateInput(
  formatted: string,
  minDate?: Date,
  maxDate?: Date
): {
  isValid: boolean
  isError: boolean
  isPartial: boolean
  error?: string
  date?: Date
} {
  const clean = formatted.trim()
  if (!clean) return { isValid: true, isError: false, isPartial: false }

  // Check if fully parses as ISO or standard date
  const parsed = parseAnyDate(clean, false)
  if (parsed && isValid(parsed)) {
    if (minDate && parsed < minDate) {
      return {
        isValid: false,
        isError: true,
        isPartial: false,
        error: `Date cannot be before ${format(minDate, "MM/dd/yyyy")}`,
      }
    }
    if (maxDate && parsed > maxDate) {
      return {
        isValid: false,
        isError: true,
        isPartial: false,
        error: `Date cannot be after ${format(maxDate, "MM/dd/yyyy")}`,
      }
    }
    return { isValid: true, isError: false, isPartial: false, date: parsed }
  }

  const digits = clean.replace(/\D/g, "")

  if (digits.length >= 2) {
    const m = parseInt(digits.slice(0, 2), 10)
    if (m < 1 || m > 12) {
      return {
        isValid: false,
        isError: true,
        isPartial: false,
        error: "Invalid month (must be 01-12)",
      }
    }
  }

  if (digits.length >= 4) {
    const d = parseInt(digits.slice(2, 4), 10)
    if (d < 1 || d > 31) {
      return {
        isValid: false,
        isError: true,
        isPartial: false,
        error: "Invalid day (must be 01-31)",
      }
    }
  }

  if (digits.length === 8) {
    const m = parseInt(digits.slice(0, 2), 10)
    const d = parseInt(digits.slice(2, 4), 10)
    const y = parseInt(digits.slice(4, 8), 10)

    if (y < 1900 || y > 2100) {
      return {
        isValid: false,
        isError: true,
        isPartial: false,
        error: "Invalid year (must be 1900-2100)",
      }
    }

    const dateObj = new Date(y, m - 1, d)
    if (
      isValid(dateObj) &&
      dateObj.getMonth() === m - 1 &&
      dateObj.getDate() === d
    ) {
      if (minDate && dateObj < minDate) {
        return {
          isValid: false,
          isError: true,
          isPartial: false,
          error: `Date cannot be before ${format(minDate, "MM/dd/yyyy")}`,
        }
      }
      if (maxDate && dateObj > maxDate) {
        return {
          isValid: false,
          isError: true,
          isPartial: false,
          error: `Date cannot be after ${format(maxDate, "MM/dd/yyyy")}`,
        }
      }
      return { isValid: true, isError: false, isPartial: false, date: dateObj }
    } else {
      return {
        isValid: false,
        isError: true,
        isPartial: false,
        error: "Invalid calendar date (e.g. Feb 30)",
      }
    }
  }

  return { isValid: false, isError: false, isPartial: true }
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
    const [isInvalid, setIsInvalid] = React.useState(false)
    const [errorMessage, setErrorMessage] = React.useState<string | null>(null)

    const isFocusedRef = React.useRef(false)
    const prevInputLengthRef = React.useRef(0)

    // Current parsed date object
    const selectedDate = React.useMemo(() => parseAnyDate(value, true), [value])

    // Local text input value allowing direct typing (e.g. "07/03/2027")
    const [inputValue, setInputValue] = React.useState<string>(() =>
      selectedDate ? format(selectedDate, dateFormat) : ""
    )

    // Synchronize text input when external value prop changes, but NOT while user is actively typing
    React.useEffect(() => {
      if (isFocusedRef.current) return

      if (selectedDate && isValid(selectedDate)) {
        setInputValue(format(selectedDate, dateFormat))
        setIsInvalid(false)
        setErrorMessage(null)
      } else if (!value) {
        setInputValue("")
        setIsInvalid(false)
        setErrorMessage(null)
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
      isFocusedRef.current = false
      if (date && isValid(date)) {
        const formattedDisplay = format(date, dateFormat)
        const dateString = formatLocalDate(date)
        setInputValue(formattedDisplay)
        setVisibleMonth(date)
        setIsInvalid(false)
        setErrorMessage(null)
        onChange?.(dateString, date)
        onSelect?.(date)
      } else {
        setInputValue("")
        setIsInvalid(false)
        setErrorMessage(null)
        onChange?.("", undefined)
        onSelect?.(undefined)
      }
      setOpen(false)
    }

    // Direct typing in the text input - auto-formats slashes and validates without premature completion
    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const rawText = e.target.value
      const inputType = (e.nativeEvent as InputEvent)?.inputType || ""
      const isDeleting = inputType.startsWith("delete") || rawText.length < prevInputLengthRef.current

      const formatted = formatDateInput(rawText, isDeleting)
      prevInputLengthRef.current = formatted.length
      setInputValue(formatted)

      if (!formatted.trim()) {
        setIsInvalid(false)
        setErrorMessage(null)
        onChange?.("", undefined)
        onSelect?.(undefined)
        return
      }

      // Validate formatted input
      const validation = validateDateInput(formatted, minDate, maxDate)

      if (validation.isError) {
        // If the format is wrong (e.g. 13252026 -> 13/25/2026), invalidate it immediately
        setIsInvalid(true)
        setErrorMessage(validation.error || "Invalid date format")
        onChange?.("", undefined)
        onSelect?.(undefined)
      } else if (validation.isValid && validation.date) {
        // Complete valid date typed
        setIsInvalid(false)
        setErrorMessage(null)
        const dateString = formatLocalDate(validation.date)
        setVisibleMonth(validation.date)
        onChange?.(dateString, validation.date)
        onSelect?.(validation.date)
      } else {
        // Partially typed without error yet (e.g. "1" or "10/2") - no auto-complete, no false error
        setIsInvalid(false)
        setErrorMessage(null)
      }
    }

    const handleInputFocus = () => {
      isFocusedRef.current = true
    }

    // On blur: reformat or invalidate if wrong
    const handleInputBlur = () => {
      isFocusedRef.current = false
      onBlur?.()

      if (!inputValue.trim()) {
        setInputValue("")
        setIsInvalid(false)
        setErrorMessage(null)
        onChange?.("", undefined)
        onSelect?.(undefined)
        return
      }

      const validation = validateDateInput(inputValue, minDate, maxDate)

      if (validation.isValid && validation.date) {
        const formattedDisplay = format(validation.date, dateFormat)
        const dateString = formatLocalDate(validation.date)
        setInputValue(formattedDisplay)
        setIsInvalid(false)
        setErrorMessage(null)
        onChange?.(dateString, validation.date)
        onSelect?.(validation.date)
      } else if (validation.isError) {
        setIsInvalid(true)
        setErrorMessage(validation.error || "Invalid date format")
        onChange?.("", undefined)
        onSelect?.(undefined)
      } else if (selectedDate && isValid(selectedDate)) {
        // Incomplete keystrokes on blur: restore previous valid date
        setInputValue(format(selectedDate, dateFormat))
        setIsInvalid(false)
        setErrorMessage(null)
      } else {
        // Incomplete text with no previous date
        setIsInvalid(true)
        setErrorMessage("Please enter a complete date (MM/DD/YYYY)")
        onChange?.("", undefined)
        onSelect?.(undefined)
      }
    }

    const handleClear = (e: React.MouseEvent) => {
      e.stopPropagation()
      isFocusedRef.current = false
      setInputValue("")
      setIsInvalid(false)
      setErrorMessage(null)
      onChange?.("", undefined)
      onSelect?.(undefined)
    }

    const handleQuickToday = (e: React.MouseEvent) => {
      e.stopPropagation()
      isFocusedRef.current = false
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
        <div className="relative w-full">
          <div className={cn("relative flex items-center w-full", className)}>
            {/* Direct Text Input */}
            <Input
              ref={ref}
              id={id}
              name={name}
              type="text"
              value={inputValue}
              onChange={handleInputChange}
              onFocus={handleInputFocus}
              onBlur={handleInputBlur}
              placeholder={placeholder}
              disabled={disabled}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              aria-invalid={isInvalid}
              title={errorMessage || undefined}
              className={cn(
                "h-10 text-xs sm:text-sm bg-background font-normal",
                clearable && inputValue ? "pr-16" : "pr-10",
                isInvalid &&
                  "border-destructive text-destructive ring-destructive focus-visible:ring-destructive"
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

        {isInvalid && errorMessage && (
          <p className="text-[11px] text-destructive mt-1 font-medium">
            {errorMessage}
          </p>
        )}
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
                <Select
                  value={String(visibleMonth.getMonth())}
                  items={Object.fromEntries(MONTH_NAMES.map((m, idx) => [String(idx), m]))}
                  onValueChange={(val) => {
                    if (val !== null) handleMonthChange(Number(val))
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

                {/* Year Dropdown */}
                <Select
                  value={String(visibleMonth.getFullYear())}
                  onValueChange={(val) => {
                    if (val !== null) handleYearChange(Number(val))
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
