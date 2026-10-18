import { Car } from "@phosphor-icons/react/dist/ssr";
import { AssignedVehicleCard } from "./assigned-vehicle-card";
import { AssignedDriverCard } from "./assigned-driver-card";
import { RisFuelIssuanceCard } from "./ris-fuel-issuance-card";
import { AuditRecordControlCard } from "./audit-record-control-card";
import type { TripTicketDetailRecord } from "@/types/trip-ticket.types";

interface AssignedResourcesGridProps {
  record: TripTicketDetailRecord;
  className?: string;
}

export function AssignedResourcesGrid({ record, className }: AssignedResourcesGridProps) {
  return (
    <div className="space-y-4">
      {/* Section Subheader */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
            <Car className="size-4 text-primary" />
            <span>Dispatched Pool Assets &amp; Resource Allocation</span>
          </h4>
          <p className="text-xs text-muted-foreground mt-0.5">
            Assigned provincial pool vehicle, authorized plantilla chauffeur, official fuel issuance slip, and audit ledger records.
          </p>
        </div>
      </div>

      {/* Balanced 2-Column Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        {/* Left Column: Physical Fleet Hardware & Fuel Issuance */}
        <div className="space-y-6">
          <AssignedVehicleCard
            vehicle={record.vehicle}
            borrowedDetails={record.borrowedDetails}
          />
          <RisFuelIssuanceCard ris={record.ris} />
        </div>

        {/* Right Column: Driver Personnel & Administrative Audit */}
        <div className="space-y-6">
          <AssignedDriverCard
            driver={record.driver}
            relayDriver={record.relayDriver}
          />
          <AuditRecordControlCard
            requestNumber={record.requestNumber}
            tripTicketNumber={record.tripTicketNumber}
            createdAt={record.createdAt}
            liquidatedBy={record.liquidation?.liquidatedBy}
          />
        </div>
      </div>
    </div>
  );
}
