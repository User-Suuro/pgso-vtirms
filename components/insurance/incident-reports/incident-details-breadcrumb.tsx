import Link from "next/link";
import { ChevronRight, Home, AlertTriangle } from "lucide-react";

interface IncidentDetailsBreadcrumbProps {
  incidentNumber: string;
}

export function IncidentDetailsBreadcrumb({
  incidentNumber,
}: IncidentDetailsBreadcrumbProps) {
  return (
    <nav aria-label="Breadcrumb" className="flex items-center text-xs text-muted-foreground">
      <ol className="flex items-center gap-1.5 flex-wrap">
        <li className="flex items-center gap-1.5">
          <Link
            href="/dashboard"
            className="flex items-center gap-1 hover:text-foreground transition-colors"
          >
            <Home className="size-3.5" />
            <span>Dashboard</span>
          </Link>
        </li>

        <li className="flex items-center gap-1.5">
          <ChevronRight className="size-3.5 text-muted-foreground/50 shrink-0" />
          <Link
            href="/incident-reports"
            className="flex items-center gap-1 hover:text-foreground transition-colors"
          >
            <AlertTriangle className="size-3.5" />
            <span>Incident Reports</span>
          </Link>
        </li>

        <li className="flex items-center gap-1.5">
          <ChevronRight className="size-3.5 text-muted-foreground/50 shrink-0" />
          <span className="font-semibold font-mono text-foreground">{incidentNumber}</span>
        </li>
      </ol>
    </nav>
  );
}
