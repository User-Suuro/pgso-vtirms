import { PhilippinePeso } from "lucide-react";
import { formatCurrencyNumber } from "@/lib/format-currency";
import { cn } from "@/lib/utils";

interface PesoAmountProps {
  amount: string | number | null | undefined;
  fallback?: string;
  iconClassName?: string;
  className?: string;
}

/**
 * Reusable Philippine Peso Amount display component.
 * Uses Lucide's PhilippinePeso vector icon for crisp rendering across all fonts,
 * and strips duplicate symbols from database records.
 */
export function PesoAmount({
  amount,
  fallback = "None",
  iconClassName = "size-3.5 shrink-0 inline-block",
  className = "font-mono font-bold text-foreground inline-flex items-center gap-0.5",
}: PesoAmountProps) {
  const formatted = formatCurrencyNumber(amount);
  if (!formatted) {
    return <span className={className}>{fallback}</span>;
  }

  return (
    <span className={cn("inline-flex items-center gap-0.5 font-mono font-bold text-foreground", className)}>
      <PhilippinePeso className={iconClassName} aria-hidden="true" />
      <span>{formatted}</span>
    </span>
  );
}
