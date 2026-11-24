"use client";

import { useState, KeyboardEvent } from "react";
import { Users, Plus, X, User } from "@phosphor-icons/react/dist/ssr";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface PassengerManifestFieldProps {
  value?: string;
  passengerCount?: number;
  onChange: (names: string, count: number) => void;
  disabled?: boolean;
}

export function PassengerManifestField({
  value = "",
  passengerCount,
  onChange,
  disabled = false,
}: PassengerManifestFieldProps) {
  const [inputValue, setInputValue] = useState("");
  const [passengers, setPassengers] = useState<string[]>(() => {
    if (!value) return [];
    return value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  });
  const [prevValue, setPrevValue] = useState(value);
  const resolvedExternalCount = passengerCount ?? Math.max(1, passengers.length);
  const [countInputText, setCountInputText] = useState<string>(() =>
    String(resolvedExternalCount)
  );
  const [prevExternalCount, setPrevExternalCount] = useState<number>(
    resolvedExternalCount
  );

  // Sync internal state if external value changes (e.g. form reset) without cascading render effects
  if (prevValue !== value) {
    setPrevValue(value);
    const parsed = value
      ? value
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    setPassengers(parsed);
  }

  if (prevExternalCount !== resolvedExternalCount) {
    setPrevExternalCount(resolvedExternalCount);
    setCountInputText(String(resolvedExternalCount));
  }

  const addPassenger = (nameToAdd: string) => {
    const trimmed = nameToAdd.trim();
    if (!trimmed) return;

    // Handle comma-separated bulk paste
    const newItems = trimmed
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !passengers.includes(s));

    if (newItems.length === 0) return;

    const updated = [...passengers, ...newItems];
    const nextCount = Math.max(1, updated.length);
    setPassengers(updated);
    setInputValue("");
    setCountInputText(String(nextCount));
    onChange(updated.join(", "), nextCount);
  };

  const removePassenger = (indexToRemove: number) => {
    const updated = passengers.filter((_, idx) => idx !== indexToRemove);
    const nextCount = updated.length > 0 ? updated.length : 1;
    setPassengers(updated);
    setCountInputText(String(nextCount));
    onChange(updated.join(", "), nextCount);
  };

  const clearAll = () => {
    setPassengers([]);
    setInputValue("");
    setCountInputText("1");
    onChange("", 1);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addPassenger(inputValue);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
          <Users className="size-4 text-primary" />
          <span>Authorized Passenger Manifest (Optional)</span>
        </label>
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5">
            <span className="text-[11px] font-medium text-muted-foreground">Total Pax:</span>
            <Input
              type="number"
              min={1}
              max={60}
              disabled={disabled}
              value={countInputText}
              onChange={(e) => {
                const raw = e.target.value;
                setCountInputText(raw);
                const parsedNum = parseInt(raw, 10);
                if (!Number.isNaN(parsedNum) && parsedNum >= 1) {
                  const clamped = Math.min(60, parsedNum);
                  setPrevExternalCount(clamped);
                  onChange(passengers.join(", "), clamped);
                }
              }}
              onBlur={() => {
                const parsedNum = parseInt(countInputText, 10);
                const fallback = Math.max(1, passengers.length);
                const valid =
                  !Number.isNaN(parsedNum) && parsedNum >= 1
                    ? Math.min(60, parsedNum)
                    : fallback;
                setCountInputText(String(valid));
                setPrevExternalCount(valid);
                onChange(passengers.join(", "), valid);
              }}
              className="w-16 h-8 px-2 text-xs font-mono font-bold text-center"
              aria-label="Total authorized passengers"
            />
          </div>
          <Badge
            variant="outline"
            className={`text-[10px] font-semibold ${
              passengers.length > 0
                ? "border-primary/30 text-primary bg-primary/5 font-bold"
                : "border-border text-muted-foreground bg-muted/20"
            }`}
          >
            {passengers.length > 0
              ? `${passengers.length} Listed`
              : "Driver Only"}
          </Badge>
          {passengers.length > 0 && !disabled && (
            <button
              type="button"
              onClick={clearAll}
              className="text-[10px] text-muted-foreground hover:text-destructive cursor-pointer transition-colors"
            >
              Clear all
            </button>
          )}
        </div>
      </div>

      {/* Input bar */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <User className="size-4 absolute left-3 top-2.5 text-muted-foreground" />
          <Input
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            placeholder="Type passenger full name and press Enter (or paste comma-separated names)..."
            className="text-xs h-9 pl-9 pr-3 shadow-2xs"
          />
        </div>
        <Button
          type="button"
          size="sm"
          disabled={disabled || !inputValue.trim()}
          onClick={() => addPassenger(inputValue)}
          className="text-xs h-9 px-3.5 bg-primary hover:bg-primary/90 text-primary-foreground gap-1.5 shrink-0 cursor-pointer font-semibold shadow-2xs"
        >
          <Plus className="size-3.5" />
          <span>Add</span>
        </Button>
      </div>

      {/* Passengers list chips */}
      {passengers.length > 0 ? (
        <div className="flex flex-wrap gap-2 p-3 rounded-xl border border-border bg-muted/20 min-h-[52px]">
          {passengers.map((passenger, idx) => (
            <div
              key={`${passenger}-${idx}`}
              className="inline-flex items-center gap-2 py-1 pl-2.5 pr-1.5 rounded-lg border border-border bg-card text-foreground shadow-2xs text-xs group transition-all"
            >
              <span className="size-4 rounded-full bg-primary/10 text-primary font-mono text-[9px] font-bold flex items-center justify-center shrink-0">
                {idx + 1}
              </span>
              <span className="font-medium text-xs truncate max-w-[220px]">
                {passenger}
              </span>
              {!disabled && (
                <button
                  type="button"
                  onClick={() => removePassenger(idx)}
                  className="size-4 rounded-full flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                  aria-label={`Remove ${passenger}`}
                >
                  <X className="size-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="p-3 rounded-lg border border-dashed border-border bg-muted/10 text-xs text-muted-foreground flex items-center gap-2">
          <Users className="size-4 text-muted-foreground shrink-0" />
          <span>
            No passengers added yet. If this travel is for the driver only or a delivery run, leave this blank.
          </span>
        </div>
      )}
    </div>
  );
}
