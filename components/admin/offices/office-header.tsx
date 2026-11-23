"use client";

import { Buildings, Plus } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface OfficeHeaderProps {
  totalCount: number;
  onAddOffice: () => void;
}

export function OfficeHeader({ totalCount, onAddOffice }: OfficeHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
      <div className="flex items-start sm:items-center gap-3.5">
        <div className="size-10 rounded-lg bg-muted border border-border text-muted-foreground flex items-center justify-center shrink-0">
          <Buildings className="size-5" />
        </div>
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Requester Office Management
            </h1>
            <Badge variant="outline" className="text-xs font-mono bg-muted text-muted-foreground border-border">
              {totalCount} {totalCount === 1 ? "Requester Office" : "Requester Offices"}
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Directory of registered Provincial Capitol departments and offices authorized to submit vehicle dispatch requests.
          </p>
        </div>
      </div>

      <Button
        onClick={onAddOffice}
        className="h-10 px-4 text-xs sm:text-sm font-semibold gap-2 bg-primary text-primary-foreground hover:bg-primary/90 shrink-0 shadow-sm cursor-pointer"
      >
        <Plus className="size-4" />
        <span>Register Requester Office</span>
      </Button>
    </div>
  );
}
