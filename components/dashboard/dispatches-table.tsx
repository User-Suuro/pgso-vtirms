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
import { Navigation } from "lucide-react";
import type { DispatchRecord } from "@/types/dashboard.types";

export type { DispatchRecord };

interface DispatchesTableProps {
  records?: DispatchRecord[];
  onViewQueue?: () => void;
  className?: string;
}

export function DispatchesTable({
  records = [],
  onViewQueue,
  className = "",
}: DispatchesTableProps) {
  return (
    <Card className={`border-border bg-card shadow-2xs ${className}`}>
      <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3">
        <div className="space-y-0.5">
          <CardTitle className="font-bold text-sm sm:text-base text-foreground">
            Live Fleet Dispatches & Official Missions
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Active provincial vehicle deployments and in-transit field assignments.
          </p>
        </div>
        <CardAction>
          <Button
            variant="outline"
            onClick={onViewQueue}
            className="text-xs font-semibold h-10 sm:h-8 px-3 rounded-lg cursor-pointer active:scale-[0.98] transition-all duration-150 ease-out focus-visible:ring-2 focus-visible:ring-primary"
          >
            View TTP Queue →
          </Button>
        </CardAction>
      </CardHeader>

      <CardContent className="p-0">
        {records.length === 0 ? (
          <div className="py-12 px-4 text-center flex flex-col items-center justify-center gap-2 border-t border-border">
            <div className="size-12 rounded-full bg-muted/60 flex items-center justify-center text-muted-foreground/60 mb-1">
              <Navigation className="size-5" />
            </div>
            <p className="text-sm font-semibold text-foreground">
              No active fleet dispatches or missions
            </p>
            <p className="text-xs text-muted-foreground max-w-sm">
              Live vehicle dispatches, in-transit convoys, and official trips will appear here once approved and dispatched from the queue.
            </p>
          </div>
        ) : (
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
                <TableRow
                  key={record.tripTicketNumber}
                  className="hover:bg-muted/40 border-border transition-colors duration-150"
                >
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
                    <Badge
                      variant={record.isWarning ? "destructive" : "secondary"}
                      className={
                        record.isWarning
                          ? "bg-warning/10 text-warning border-warning/20 hover:bg-warning/15 font-semibold text-xs"
                          : "font-semibold text-xs"
                      }
                    >
                      {record.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
