export interface ParsedPassengerEntry {
  name: string;
  role: string | null;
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
}

/**
 * Renders structured Authorized Passengers badges with clean name and optional designation subtext.
 */
export function PassengerChips({ raw, fallbackName }: PassengerChipsProps) {
  const passengers = parseAuthorizedPassengers(raw, fallbackName);
  if (passengers.length === 0) {
    return <span className="text-xs text-muted-foreground">None specified</span>;
  }

  return (
    <div className="flex flex-wrap gap-2 mt-1.5">
      {passengers.map((person, idx) => (
        <span
          key={`${person.name}-${idx}`}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-border bg-card text-xs text-foreground shadow-2xs"
        >
          <span className="font-semibold">{person.name}</span>
          {person.role && (
            <span className="text-[11px] text-muted-foreground">
              &bull; {person.role}
            </span>
          )}
        </span>
      ))}
    </div>
  );
}
