"use client";

import { Eye, Lock } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { formatDate, formatTime } from "@/lib/format-date";
import { getOfficeShortcut } from "@/lib/format-office";
import type { TripTicketDetailRecord } from "@/types/trip-ticket.types";

export type LiquidationDocKey =
  | "to"
  | "tt"
  | "physical_tt"
  | "ris"
  | "memo"
  | "borrowed"
  | "borrowed_orcr"
  | "borrowed_lic"
  | "odo_photo"
  | "fuel_receipt";

interface LiquidationMissionReferenceProps {
  record: TripTicketDetailRecord;
  onOpenDoc: (key: LiquidationDocKey) => void;
}

/**
 * Card 1: Locked Pre-Trip & Fuel Issuance Baseline (Immutable Baseline Strip + View TO).
 */
export function LiquidationMissionReference({
  record,
  onOpenDoc,
}: LiquidationMissionReferenceProps) {
  const officeShort = getOfficeShortcut(record.requestingOffice);
  const hasBorrowedDocs = Boolean(
    record.requestType === "borrowed_unit" ||
      record.documents.borrowedAgreementFileUrl ||
      record.documents.borrowedOrcrFileUrl ||
      record.documents.borrowedDriverLicenseFileUrl
  );

  const vehicleTitle = record.vehicle
    ? `${record.vehicle.plateNo} (${record.vehicle.brand} ${record.vehicle.model})`
    : record.borrowedDetails?.plateNo
      ? `${record.borrowedDetails.plateNo} (${record.borrowedDetails.model || "Borrowed"})`
      : "External / Borrowed Unit";

  const driverName =
    record.driver?.fullName ||
    record.borrowedDetails?.driverName ||
    "Unassigned Driver";

  const approvalLine = [
    record.officeHeadSignerName ? `${officeShort} Head` : null,
    record.executiveApprovedByTitle ||
      (record.executiveApprovedAt ? "PA / GO" : null),
    record.approvalMode === "paper" ? "Paper Copy" : "PGSO RIS",
  ]
    .filter(Boolean)
    .join(" + ");

  const expectedDeparture = [
    record.departureDate ? formatDate(record.departureDate) : "TBD",
    record.departureTime ? formatTime(record.departureTime) : null,
  ]
    .filter(Boolean)
    .join(" • ");

  const expectedReturn = [
    record.returnDate ? formatDate(record.returnDate) : "TBD",
    record.returnTime ? formatTime(record.returnTime) : null,
  ]
    .filter(Boolean)
    .join(" • ");

  const risIssuedLiters =
    parseFloat(
      record.ris?.netIssuedLiters ||
        record.ris?.allocatedLiters ||
        record.estimatedFuelLiters ||
        "0"
    ) || 0;
  const rawDepot = record.ris?.depotSource?.trim() || "";
  const fuelSourceLabel =
    risIssuedLiters > 0
      ? rawDepot && !/motorpool.*depot/i.test(rawDepot)
        ? rawDepot
        : "Partner Gas Station"
      : "Remaining Tank Fuel";

  return (
    <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
      <div className="px-4 sm:px-6 pt-6 pb-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="size-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
            <Lock className="size-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-foreground">
              1. Locked Pre-Trip &amp; Fuel Issuance Baseline
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              Immutable dispatch authorization, assigned vehicle, driver, and expected travel schedule
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenDoc("to")}
            className="h-8 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
          >
            <Eye className="size-3.5 text-muted-foreground" />
            <span>View TO</span>
          </Button>
          {record.documents.goEndorsementMemoFileUrl && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenDoc("memo")}
              className="h-8 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
            >
              <Eye className="size-3.5 text-muted-foreground" />
              <span>GO Memo</span>
            </Button>
          )}
          {hasBorrowedDocs && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenDoc("borrowed")}
              className="h-8 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
            >
              <Eye className="size-3.5 text-muted-foreground" />
              <span>Borrowed Docs</span>
            </Button>
          )}
        </div>
      </div>

      <div className="p-4 sm:p-6">
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs p-3.5 rounded-lg border border-border bg-muted/20">
          <div>
            <dt className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Plate &amp; Vehicle
            </dt>
            <dd className="font-semibold text-foreground mt-1">{vehicleTitle}</dd>
          </div>
          <div>
            <dt className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Designated Driver
            </dt>
            <dd className="font-semibold text-foreground mt-1">{driverName}</dd>
          </div>
          <div>
            <dt className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Charge-To Fund
            </dt>
            <dd className="font-semibold text-foreground mt-1">
              {officeShort} Fuel Budget • {fuelSourceLabel}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Approvals Stamped
            </dt>
            <dd className="font-semibold text-emerald-700 dark:text-emerald-400 mt-1">
              {approvalLine || "Verified Dispatch"}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Expected Departure
            </dt>
            <dd className="font-semibold text-foreground mt-1">{expectedDeparture}</dd>
          </div>
          <div>
            <dt className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Expected Return
            </dt>
            <dd className="font-semibold text-foreground mt-1">{expectedReturn}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
