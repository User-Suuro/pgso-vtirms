"use client";

import { Button } from "@/components/ui/button";
import { Plus, FileText } from "lucide-react";
import { useRouter } from "next/navigation";

interface ExecutiveHeaderProps {
  title?: string;
  subtitle?: string;
  onProvisionUser?: () => void;
  onGenerateReports?: () => void;
  className?: string;
}

const DEFAULT_EXECUTIVE_TITLE =
  "Provincial Fleet & System Executive Dashboard";
const DEFAULT_EXECUTIVE_SUBTITLE =
  "Comprehensive administrative command center for the Provincial General Services Office — Camarines Norte.";

export function ExecutiveHeader({
  title = DEFAULT_EXECUTIVE_TITLE,
  subtitle = DEFAULT_EXECUTIVE_SUBTITLE,
  onProvisionUser,
  onGenerateReports,
  className = "",
}: ExecutiveHeaderProps) {
  const router = useRouter();
  const handleProvisionUser = onProvisionUser || (() => router.push("/users"));

  return (
    <div
      className={`flex flex-col md:flex-row md:items-center justify-between gap-4 ${className}`}
    >
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
          {title}
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1">
          {subtitle}
        </p>
      </div>

      <ExecutiveHeaderActions
        onProvisionUser={handleProvisionUser}
        onGenerateReports={onGenerateReports}
      />
    </div>
  );
}

function ExecutiveHeaderActions({
  onProvisionUser,
  onGenerateReports,
}: {
  onProvisionUser?: () => void;
  onGenerateReports?: () => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 shrink-0">
      <Button
        onClick={onProvisionUser}
        className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold h-10 px-4 rounded-lg shadow-sm flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto active:scale-[0.98] transition-all duration-150 ease-out focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
      >
        <Plus className="size-4" />
        Provision User
      </Button>
      <Button
        variant="outline"
        onClick={onGenerateReports}
        className="border-input bg-card text-foreground hover:bg-muted font-semibold h-10 px-4 rounded-lg shadow-2xs flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto active:scale-[0.98] transition-all duration-150 ease-out focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
      >
        <FileText className="size-4 text-muted-foreground" />
        Generate Reports
      </Button>
    </div>
  );
}
