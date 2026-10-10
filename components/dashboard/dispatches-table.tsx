"use client";

import {
  Card,
  CardHeader,
  CardTitle,
  CardAction,
  CardContent,
} from "@/components/ui/card";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { DispatchRecord } from "@/types/dashboard.types";

export type { DispatchRecord };

interface DispatchesTableProps {
  records?: DispatchRecord[];
  onViewQueue?: () => void;
  className?: string;
}

const DEFAULT_DISPATCHES: DispatchRecord[] = [
  {
    tripTicketNumber: "TT-2026-03-0152-A",
    requestingOffice: "PPDO Planning",
    assignedUnit: "SAB-3412 (Hilux)",
    driverAndShift: "R. Morales & D. Navarro (Relay)",
    destination: "Metro Manila (CLUP)",
    status: "Convoy In-Transit",
  },
  {
    tripTicketNumber: "TT-2026-03-0155",
    requestingOffice: "PEO Engineering",
    assignedUnit: "SKB-4412 (D-Max)",
    driverAndShift: "Efren Ramirez",
    destination: "Labo Road Project",
    status: "In-Transit",
  },
  {
    tripTicketNumber: "TT-2026-03-0148",
    requestingOffice: "PDRRMO Rescue",
    assignedUnit: "SGE-5510 (Bus)",
    driverAndShift: "Mario Alano (DPWH)",
    destination: "Capalonga Drill",
    status: "Borrowed Unit",
    isWarning: true,
  },
  {
    tripTicketNumber: "TT-2026-03-0120",
    requestingOffice: "PHO Health",
    assignedUnit: "SJA-1092 (Innova)",
    driverAndShift: "Dr. A. Mendoza (Self-Drive)",
    destination: "Paracale RHU",
    status: "On Road • Type A",
  },
];

export function DispatchesTable({
  records = DEFAULT_DISPATCHES,
  onViewQueue,
  className = "",
}: DispatchesTableProps) {
  return (
    <Card className={`border-border bg-card shadow-2xs ${className}`}>
      <DispatchesTableHeader onViewQueue={onViewQueue} />

      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow className="border-border">
              <TableHead className="font-semibold text-muted-foreground text-xs">
                Trip Ticket
              </TableHead>
              <TableHead className="font-semibold text-muted-foreground text-xs">
                Requesting Office
              </TableHead>
              <TableHead className="font-semibold text-muted-foreground text-xs">
                Assigned Unit & Plate
              </TableHead>
              <TableHead className="font-semibold text-muted-foreground text-xs">
                Driver & Shift
              </TableHead>
              <TableHead className="font-semibold text-muted-foreground text-xs">
                Destination
              </TableHead>
              <TableHead className="font-semibold text-muted-foreground text-xs">
                Status
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {records.map((record) => (
              <DispatchTableRow key={record.tripTicketNumber} record={record} />
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function DispatchesTableHeader({ onViewQueue }: { onViewQueue?: () => void }) {
  return (
    <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3">
      <CardTitle className="font-bold text-sm sm:text-base text-foreground">
        Live Fleet Dispatches & Official Missions
      </CardTitle>
      <CardAction>
        <Button
          variant="outline"
          size="sm"
          onClick={onViewQueue}
          className="text-xs font-semibold cursor-pointer active:scale-[0.98] transition-all duration-150 ease-out focus-visible:ring-2 focus-visible:ring-primary"
        >
          View TTP Queue →
        </Button>
      </CardAction>
    </CardHeader>
  );
}

function DispatchTableRow({ record }: { record: DispatchRecord }) {
  return (
    <TableRow className="hover:bg-muted/40 border-border transition-colors duration-150">
      <TableCell className="font-mono font-semibold tabular-nums text-foreground py-3">
        {record.tripTicketNumber}
      </TableCell>
      <TableCell className="font-semibold text-foreground">
        {record.requestingOffice}
      </TableCell>
      <TableCell className="text-muted-foreground">
        {record.assignedUnit}
      </TableCell>
      <TableCell>{record.driverAndShift}</TableCell>
      <TableCell>{record.destination}</TableCell>
      <TableCell>
        <DispatchStatusBadge
          status={record.status}
          isWarning={record.isWarning}
        />
      </TableCell>
    </TableRow>
  );
}

function DispatchStatusBadge({
  status,
  isWarning,
}: {
  status: string;
  isWarning?: boolean;
}) {
  return (
    <Badge
      variant={isWarning ? "destructive" : "secondary"}
      className={
        isWarning
          ? "bg-warning/10 text-warning border-warning/20 hover:bg-warning/15 font-semibold text-xs"
          : "font-semibold text-xs"
      }
    >
      {status}
    </Badge>
  );
}
