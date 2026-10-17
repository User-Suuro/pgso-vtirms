import Link from "next/link";
import { ArrowLeft, Warning } from "@phosphor-icons/react/dist/ssr";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function FileIncidentHeader() {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border/80">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Link href="/incident-reports">
            <Button
              variant="outline"
              size="sm"
              className="size-8 p-0 cursor-pointer"
              aria-label="Back to incident reports"
            >
              <ArrowLeft className="size-4" />
            </Button>
          </Link>
          <div className="flex items-center gap-2">
            <Warning className="size-5 text-amber-600 dark:text-amber-400" />
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Filing Incident Report
            </h1>
          </div>
          <Badge variant="outline" className="text-xs font-semibold border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400">
            Stage 1: GSIS Auditing Review
          </Badge>
        </div>
        <p className="text-xs sm:text-sm text-muted-foreground pl-10 sm:pl-10">
          File comprehensive vehicular incident documentation, damage photographic evidence, and blotter backing documents for GSIS insurance claim auditing.
        </p>
      </div>
    </div>
  );
}
