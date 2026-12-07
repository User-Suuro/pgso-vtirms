"use client";

import { useState } from "react";
import { Signature } from "@phosphor-icons/react/dist/ssr";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface ParsedPassengerEntry {
  name: string;
  role: string | null;
}

export interface PassengerSignoffInfo {
  name: string;
  role?: string;
  signedAt?: string | null;
  signatureDataUrl?: string | null;
}

function normalizePassengerName(raw: string): string {
  return raw.replace(/\s*\([^()]+\)\s*$/, "").trim().toLowerCase();
}

function formatSignedTimestamp(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * Parses semicolon-, newline-, pipe-, or comma-delimited passenger lists into structured entries.
 */
export function parseAuthorizedPassengers(
  raw: string | null | undefined,
  fallbackName?: string | null
): ParsedPassengerEntry[] {
  const source = (raw || "").trim() || (fallbackName || "").trim();
  if (!source) return [];

  const delimiter = /[;\n|]/.test(source) ? /[;\n|]+/ : /,+/;
  return source
    .split(delimiter)
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const match = entry.match(/^(.+?)\s*\(([^()]+)\)\s*$/);
      if (match) {
        return {
          name: match[1].trim(),
          role: match[2].trim(),
        };
      }
      return { name: entry, role: null };
    });
}

interface PassengerChipsProps {
  raw: string | null | undefined;
  fallbackName?: string | null;
  signedPassengerNames?: string[];
  passengerSignoffs?: PassengerSignoffInfo[];
}

/**
 * Renders structured Authorized Passengers badges with clean name, optional designation subtext,
 * and a clickable signature indicator when a digital signature has been captured on the Driver Portal.
 */
export function PassengerChips({
  raw,
  fallbackName,
  signedPassengerNames = [],
  passengerSignoffs = [],
}: PassengerChipsProps) {
  const [activeSignoff, setActiveSignoff] = useState<{
    name: string;
    role: string | null;
    signedAt: string | null;
    signatureDataUrl: string | null;
  } | null>(null);

  const passengers = parseAuthorizedPassengers(raw, fallbackName);
  if (passengers.length === 0) {
    return <span className="text-xs text-muted-foreground">None specified</span>;
  }

  const signoffMap = new Map<string, PassengerSignoffInfo>();
  for (const s of passengerSignoffs) {
    if (s && (s.signatureDataUrl || s.signedAt)) {
      signoffMap.set(normalizePassengerName(s.name), s);
    }
  }

  const signedSet = new Set(
    signedPassengerNames.map((n) => normalizePassengerName(n)).filter(Boolean)
  );
  const requestorLower = normalizePassengerName(fallbackName || "");

  return (
    <>
      <div className="flex flex-wrap gap-2 mt-1.5">
        {passengers.map((person, idx) => {
          const normName = normalizePassengerName(person.name);
          const signoff = signoffMap.get(normName);
          const hasSignature = Boolean(signoff) || signedSet.has(normName);
          const isRequestor = Boolean(requestorLower) && normName === requestorLower;
          const displayRole =
            isRequestor &&
            (!person.role ||
              person.role.toLowerCase() === "department staff" ||
              person.role.toLowerCase() === "department official")
              ? "Requestor"
              : person.role;

          if (hasSignature) {
            return (
              <button
                key={`${person.name}-${idx}`}
                type="button"
                onClick={() =>
                  setActiveSignoff({
                    name: person.name,
                    role: displayRole,
                    signedAt: signoff?.signedAt || null,
                    signatureDataUrl: signoff?.signatureDataUrl || null,
                  })
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-emerald-500/30 bg-card hover:bg-emerald-50/50 dark:hover:bg-emerald-500/10 text-xs text-foreground shadow-2xs transition-colors cursor-pointer"
              >
                <span className="font-semibold">{person.name}</span>
                {displayRole && (
                  <span className="text-[11px] text-muted-foreground">
                    &bull; {displayRole}
                  </span>
                )}
                <Signature
                  className="size-3.5 text-emerald-600 shrink-0"
                  aria-label="View digital signature"
                />
              </button>
            );
          }

          return (
            <span
              key={`${person.name}-${idx}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-border bg-card text-xs text-foreground shadow-2xs"
            >
              <span className="font-semibold">{person.name}</span>
              {displayRole && (
                <span className="text-[11px] text-muted-foreground">
                  &bull; {displayRole}
                </span>
              )}
            </span>
          );
        })}
      </div>

      <Dialog
        open={activeSignoff !== null}
        onOpenChange={(open) => {
          if (!open) setActiveSignoff(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              Passenger Digital Signature
            </DialogTitle>
            <DialogDescription className="text-xs">
              {activeSignoff?.name}
              {activeSignoff?.role ? ` • ${activeSignoff.role}` : ""}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 text-center">
            <div className="rounded-xl border border-border bg-white p-4 min-h-[120px] flex items-center justify-center">
              {activeSignoff?.signatureDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={activeSignoff.signatureDataUrl}
                  alt={`${activeSignoff.name} signature`}
                  className="max-h-28 w-auto object-contain"
                />
              ) : (
                <p className="text-xs text-muted-foreground italic">
                  Digital acknowledgement recorded on Driver Portal.
                </p>
              )}
            </div>
            {activeSignoff?.signedAt && (
              <p className="text-[11px] font-mono text-muted-foreground">
                Signed on {formatSignedTimestamp(activeSignoff.signedAt)}
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
