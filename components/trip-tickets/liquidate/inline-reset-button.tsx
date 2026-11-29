"use client";

import { ArrowCounterClockwise } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/utils";

interface InlineResetButtonProps {
  visible: boolean;
  onClick: () => void;
  title?: string;
  className?: string;
}

/**
 * Minimal icon-only reset button shown inline when an audited input differs from its initial/original value.
 */
export function InlineResetButton({
  visible,
  onClick,
  title = "Reset to original value",
  className,
}: InlineResetButtonProps) {
  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className={cn(
        "size-6 rounded text-muted-foreground hover:text-foreground hover:bg-muted inline-flex items-center justify-center transition-colors cursor-pointer shrink-0",
        className
      )}
    >
      <ArrowCounterClockwise className="size-3.5" />
    </button>
  );
}
