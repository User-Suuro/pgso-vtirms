import type {
  TripRequestActivityItem,
  TripRequestStatus,
  TripTicketStatus,
} from "@/types/trip-ticket.types";
import type { ReadinessTone } from "@/lib/fleet-readiness";

export type GoRequestCategory = "ris" | "civilian" | "paper" | "out_of_province";
export type GoBucket = "pending" | "signed" | "returned";

export interface GoQueueRecord {
  id: number;
  requestId: number;
  identifier: string;
  requestNumber: string;
  tripTicketNumber: string | null;
  travelOrderNo: string;
  travelOrderGroupId?: string | null;
  requestingOffice: string;
  officeShort: string;
  requesterName: string;
  officeHeadName: string | null;
  destination: string;
  purpose: string;
  departureDateIso: string;
  departureDateLabel: string;
  departureTimeLabel: string;
  returnDateIso: string;
  returnDateLabel: string;
  returnTimeLabel: string;
  vehicleLabel: string;
  driverLabel: string;
  fuelLabel: string;
  fuelLiters: number;
  estimatedCostPeso: number;
  risNetIssuedNote?: string | null;
  approvalMode: "digital" | "paper";
  isCivilianLending: boolean;
  isEmergency: boolean;
  category: GoRequestCategory;
  bucket: GoBucket;
  statusLabel: string;
  statusTone: "amber" | "emerald" | "destructive" | "primary";
  requestStatus: TripRequestStatus;
  ticketStatus: TripTicketStatus | null;
  executiveApprovedAtLabel: string | null;
  executiveApprovedByTitle: string | null;
  deficiencyRemarks: string | null;
  hasMemoAttachment: boolean;
  hasToAttachment: boolean;
}

export interface GoDashboardData {
  userName: string;
  userPosition: string;
  signerTitleLabel: string;
  signatureImageId: number | null;
  signatureImageUrl: string | null;
  kpis: {
    pendingSignOffCount: number;
    digitalRisPendingCount: number;
    civilianGateCount: number;
    signedThisMonthCount: number;
    monthLabel: string;
  };
  pendingCivilianNotices: GoQueueRecord[];
  pendingItems: GoQueueRecord[];
  signedItems: GoQueueRecord[];
}

export interface GoApprovalsPageData {
  userName: string;
  userPosition: string;
  signerTitleLabel: string;
  signatureImageId: number | null;
  signatureImageUrl: string | null;
  items: GoQueueRecord[];
  counts: {
    pending: number;
    signed: number;
    returned: number;
  };
}

export interface GoRequestTimelineStep {
  label: string;
  detail: string;
  tone: "done" | "active" | "pending" | "error";
}

export interface GoConvoySibling {
  id: number;
  identifier: string;
  requestNumber: string;
  vehicleLabel: string;
  driverLabel: string;
  statusLabel: string;
  statusTone: "amber" | "emerald" | "destructive" | "primary";
  isPending: boolean;
  isCurrent: boolean;
  href: string;
}

export interface GoPendingConvoyNotice {
  travelOrderNo: string;
  travelOrderGroupId?: string | null;
  remainingUnits: {
    requestId: number;
    identifier: string;
    vehicleLabel: string;
    href: string;
  }[];
}

export interface GoRequestReviewData extends GoQueueRecord {
  dieselRate: number;
  createdAtLabel: string;
  passengerCount: number;
  passengerNames: string | null;
  officeHeadApprovedAtLabel: string | null;
  signatureImageUrl: string | null;
  vehicleValidityLabel: string;
  vehicleValidityTone: ReadinessTone;
  driverValidityLabel: string;
  driverValidityTone: ReadinessTone;
  vehicleLtoLabel: string;
  travelOrderFileUrl: string | null;
  goEndorsementMemoFileUrl: string | null;
  convoyUnits: GoConvoySibling[];
  timeline: GoRequestTimelineStep[];
  activityLogs: TripRequestActivityItem[];
  attachments: {
    label: string;
    url: string;
  }[];
}
