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
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Buildings className="size-5 text-primary" />
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Requester Office Management
          </h1>
          <Badge variant="secondary" className="text-xs font-mono ml-1">
            {totalCount} {totalCount === 1 ? "Requester Office" : "Requester Offices"}
          </Badge>
        </div>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Directory of registered Provincial Capitol departments and offices authorized to submit vehicle dispatch requests.
        </p>
      </div>

      <Button
        onClick={onAddOffice}
        className="h-10 px-4 text-xs sm:text-sm font-bold gap-2 bg-primary text-primary-foreground hover:bg-primary/90 shrink-0 shadow-sm cursor-pointer"
      >
        <Plus className="size-4" />
        <span>Register Requester Office</span>
      </Button>
    </div>
  );
}
