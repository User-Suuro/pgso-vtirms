import type {
  TripRequestActivityItem,
  TripRequestStatus,
  TripTicketStatus,
} from "@/types/trip-ticket.types";
import type { RoNewRequestInput } from "@/schemas/ro-request.schema";

export interface RoQueueItem {
  id: number;
  requestId: number;
  identifier: string;
  requestNumber: string;
  tripTicketNumber: string | null;
  travelOrderNo: string;
  travelOrderGroupId?: string | null;
  departureDate: string;
  dateLabel: string;
  destination: string;
  purpose: string;
  requesterName: string;
  vehicleLabel: string;
  plateNo: string;
  vehicleModel: string;
  driverLabel: string;
  fuelLabel: string;
  requestType: "pgso_pool" | "own_vehicle" | "borrowed_unit" | "convoy" | "emergency";
  isEmergency: boolean;
  risNumber: string | null;
  statusLabel: string;
  statusSubtext: string;
  statusTone: "primary" | "amber" | "emerald" | "destructive" | "muted";
  requestStatus: TripRequestStatus;
  ticketStatus: TripTicketStatus | null;
  approvalMode: "digital" | "paper";
  hasFuelIssued: boolean;
  needsLiquidation: boolean;
  canPrint: boolean;
  needsRevision: boolean;
  canCancel: boolean;
  canEdit: boolean;
  canEndorse: boolean;
  convoyPeersCount: number;
  deficiencyReason?: string | null;
  deficiencyRemarks?: string | null;
}

export interface RoFleetUnit {
  id: number;
  plateNo: string;
  model: string;
  vehicleType: string;
  fuelType: string;
  operationalStatus: string;
  ltoStatusLabel: string;
  odometerKm: number;
  seatingCapacity?: number;
  fuelBalanceLiters: string;
  tankCapacityLiters?: string;
}

export interface RoFuelSummary {
  monthLabel: string;
  dispatchesCount: number;
  litersConsumed: number;
  totalCostPeso: number;
  dieselRate: number;
  pendingLiquidationTicketNo: string | null;
  pendingLiquidationDestination: string | null;
}

export interface RoDashboardData {
  officeName: string;
  officeShort: string;
  userName: string;
  userPosition: string;
  isOfficeHead: boolean;
  isPermanentHead: boolean;
  actingAsOic: boolean;
  signatureImageUrl: string | null;
  activeOicSummary: {
    id: number;
    oicName: string;
    oicEmployeeId: string;
    windowLabel: string;
    reason: string;
    status: string;
  } | null;
  kpis: {
    activeScheduledCount: number;
    actionRequiredCount: number;
    dueLiquidationCount: number;
    needsRevisionCount: number;
    forHeadApprovalCount: number;
    endorsedThisMonthCount: number;
    dedicatedFleetCount: number;
    standbyFleetCount: number;
    dispatchedFleetCount: number;
  };
  officeRequests: RoQueueItem[];
  approvalQueue: RoQueueItem[];
  dedicatedFleet: RoFleetUnit[];
  fuelSummary: RoFuelSummary;
}

export interface RoVehicleOption {
  id: number;
  plateNo: string;
  brand: string;
  model: string;
  vehicleType: string;
  fuelType: string;
  status: string;
  odometerKm: number;
  seatingCapacity?: number;
  fuelBalanceLiters: string;
  tankCapacityLiters?: string;
  ltoExpiryLabel: string;
}

export interface RoDriverOption {
  id: number;
  fullName: string;
  employeeId: string;
  dutyStatus: string;
  licenseNo: string | null;
  licenseType: string | null;
  licenseExpiryLabel: string;
  isLicenseExpired?: boolean;
  employmentType: string | null;
}

export interface RoNewRequestOptions {
  officeId: number | null;
  officeName: string;
  officeShort: string;
  userName: string;
  userPosition: string;
  isOfficeHead: boolean;
  officeHeadName: string;
  nextSequenceNumber: number;
  yearShort: string;
  todayIso?: string;
  dieselRate: number;
  gasolineRate: number;
  officeVehicles: RoVehicleOption[];
  officeDrivers: RoDriverOption[];
  poolVehicles?: RoVehicleOption[];
  poolDrivers?: RoDriverOption[];
  availablePoolVehiclesCount?: number;
  availablePoolDriversCount?: number;
  maxConvoyUnitsCap?: number;
}

export interface RoSubmittedBatchSummary {
  primaryIdentifier: string;
  requestNumbers: string[];
  travelOrderNo: string;
  travelOrderGroupId?: string | null;
  approvalMode: "paper" | "digital";
  vehicleSource: "own" | "pool" | "borrowed";
  poolProvision: "both" | "vehicle" | "driver";
  isEmergency: boolean;
  destination: string;
  departureDate: string;
  vehicleSummary: string[];
  driverSummary: string[];
  totalLiters: number;
  fuelLabel: string;
}

export type RoRequestFilterBucket =
  | "pending"
  | "approved"
  | "for_liquidation"
  | "for_revision"
  | "liquidated"
  | "cancelled";

export interface RoRequestRecord {
  id: number;
  requestId: number;
  identifier: string;
  requestNumber: string;
  tripTicketNumber: string | null;
  tripTicketId: number | null;
  travelOrderNo: string;
  travelOrderGroupId?: string | null;
  requestType: "pgso_pool" | "own_vehicle" | "borrowed_unit" | "convoy" | "emergency";
  isEmergency: boolean;
  destination: string;
  purpose: string;
  departureDateIso: string;
  returnDateIso?: string;
  departureDateLabel: string;
  returnDateLabel: string;
  departureTimeLabel: string;
  departureTimeRaw?: string;
  returnTimeRaw?: string;
  requesterName: string;
  vehicleLabel: string;
  plateNo: string;
  vehicleModel: string;
  driverLabel: string;
  passengerCount: number;
  fuelLabel: string;
  fuelLiters: number;
  fuelType?: string;
  risNetIssuedNote?: string | null;
  risNumber: string | null;
  hasFuelIssued: boolean;
  travelOrderFileId?: number | null;
  borrowedPlateNo?: string | null;
  borrowedModel?: string | null;
  borrowedDriverName?: string | null;
  statusLabel: string;
  statusSubtext: string;
  statusTone: "primary" | "amber" | "emerald" | "destructive" | "muted";
  filterBucket: RoRequestFilterBucket;
  requestStatus: TripRequestStatus;
  ticketStatus: TripTicketStatus | null;
  approvalMode: "digital" | "paper";
  needsLiquidation: boolean;
  canPrint: boolean;
  needsRevision: boolean;
  canCancel: boolean;
  canEdit: boolean;
  canEndorse: boolean;
  deficiencyReason?: string | null;
  deficiencyRemarks?: string | null;
  cancellationReason?: string | null;
  convoyPeersCount: number;
}

export interface RoMyRequestsPageData {
  officeName: string;
  officeShort: string;
  userName: string;
  isOfficeHead: boolean;
  kpis: {
    totalCount: number;
    pendingCount: number;
    approvedTransitCount: number;
    forLiquidationCount: number;
    forRevisionCount: number;
    liquidatedCount: number;
    cancelledCount: number;
  };
  requests: RoRequestRecord[];
}

export interface RoFleetVehicleRecord {
  id: number;
  plateNo: string;
  brand: string;
  model: string;
  vehicleType: string;
  fuelType: string;
  operationalStatus: string;
  operationalTone: "emerald" | "primary" | "amber" | "destructive";
  ltoStatusLabel: string;
  ltoExpiryLabel: string;
  gsisStatusLabel: string;
  gsisExpiryLabel: string;
  odometerKm: number;
  seatingCapacity?: number;
  fuelBalanceLiters: string;
  tankCapacityLiters?: string;
  chassisNo: string;
  engineNo: string;
  yearModel: string | null;
  currentMissionLabel: string | null;
  totalTripsCount: number;
}

export interface RoFleetDriverRecord {
  id: number;
  fullName: string;
  employeeId: string;
  avatarUrl?: string | null;
  employmentType: string;
  dutyStatus: string;
  dutyLabel: string;
  dutyTone: "emerald" | "primary" | "amber" | "muted";
  licenseNo: string;
  licenseType: string;
  licenseExpiryLabel: string;
  contactNumber: string;
  assignedVehiclePlate: string | null;
  currentMissionLabel: string | null;
  avgRating: number | null;
  ratedTripsCount: number;
  totalTripsCount: number;
}

export interface RoFleetBookingRecord {
  id: number;
  identifier: string;
  requestNumber: string;
  tripTicketNumber: string | null;
  destination: string;
  purpose: string;
  requesterName: string;
  vehicleId: number | null;
  vehicleLabel: string;
  driverId: number | null;
  driverLabel: string;
  startDateIso: string;
  endDateIso: string;
  startHour: number;
  endHour: number;
  timeRangeLabel: string;
  statusLabel: string;
  statusTone: "emerald" | "primary" | "amber" | "muted";
}

export interface RoMyFleetPageData {
  officeName: string;
  officeShort: string;
  kpis: {
    assignedUnitsCount: number;
    standbyCount: number;
    onTripCount: number;
    driversCount: number;
  };
  vehicles: RoFleetVehicleRecord[];
  drivers: RoFleetDriverRecord[];
  bookings: RoFleetBookingRecord[];
}

export interface RoApprovalQueueItem extends RoRequestRecord {
  headBucket: "pending" | "endorsed" | "returned";
  endorsedAtLabel: string | null;
}

export interface RoApprovalsPageData {
  officeName: string;
  officeShort: string;
  userName: string;
  userPosition: string;
  isOfficeHead: boolean;
  actingAsOic: boolean;
  signatureImageUrl: string | null;
  items: RoApprovalQueueItem[];
  counts: {
    pending: number;
    endorsed: number;
    returned: number;
  };
}

export interface RoOicStaffOption {
  id: number;
  fullName: string;
  employeeId: string;
  position: string;
  isOfficeHead: boolean;
}

export interface RoOicDelegationLogItem {
  id: number;
  oicUserId: number;
  oicName: string;
  oicEmployeeId: string;
  oicPosition: string;
  oicSignatureImageUrl?: string | null;
  startDateIso: string;
  endDateIso: string;
  windowLabel: string;
  reason: string;
  status: "scheduled" | "active" | "completed" | "revoked";
}

export interface RoOicPageData {
  officeName: string;
  officeShort: string;
  userName: string;
  userPosition: string;
  isPermanentHead: boolean;
  isOfficeHead: boolean;
  signatureImageId: number | null;
  signatureImageUrl: string | null;
  staffOptions: RoOicStaffOption[];
  activeDelegation: RoOicDelegationLogItem | null;
  delegationHistory: RoOicDelegationLogItem[];
}

export interface RoRequestDetailViewData extends RoRequestRecord {
  officeName: string;
  officeShort: string;
  isOfficeHead: boolean;
  actingAsOic: boolean;
  userName: string;
  userPosition: string;
  signatureImageUrl: string | null;
  isEmergencyMissingFollowUpTo: boolean;
  dieselRate: number;
  estimatedCostPeso: number;
  passengerNames: string | null;
  approvingAuthorityTitle: string | null;
  officeHeadApproverName?: string | null;
  officeHeadApproverRole?: string | null;
  officeHeadSignatureUrl?: string | null;
  executiveApproverName?: string | null;
  executiveSignatureUrl?: string | null;
  ttpDispatchedByName?: string | null;
  officeHeadApprovedAtLabel: string | null;
  executiveApprovedAtLabel: string | null;
  dispatchedAtLabel: string | null;
  liquidatedAtLabel: string | null;
  createdAtLabel: string;
  vehicleLtoLabel: string;
  vehicleValidityLabel: string;
  vehicleValidityTone: "emerald" | "amber" | "destructive" | "muted";
  driverValidityLabel: string;
  driverValidityTone: "emerald" | "amber" | "destructive" | "muted";
  travelOrderFileUrl: string | null;
  additionalTravelOrder?: {
    travelOrderNo: string;
    fileId: number | null;
    fileName: string | null;
    fileUrl: string | null;
    reason: string | null;
    addedAt: string | null;
  } | null;
  signedTtFileUrl: string | null;
  signedRisFileUrl: string | null;
  vehiclePlateNo: string | null;
  vehicleBrandModel: string | null;
  vehicleIsInsured: boolean;
  vehicleIsRegistered: boolean;
  vehicleOdometerKm: number | null;
  vehicleTankBalanceLiters: string | null;
  vehicleOfficeCode: string | null;
  driverLicenseNo: string | null;
  driverOfficeCode: string | null;
  fuelType: string;
  risSequenceNo: number | null;
  risDepotSource: string | null;
  risIssuedAtLabel: string | null;
  chargeTo: string | null;
  attachments: {
    label: string;
    url: string;
  }[];
  timeline: {
    label: string;
    detail: string;
    tone: "done" | "active" | "error" | "pending";
  }[];
  activityLogs: TripRequestActivityItem[];
  itineraryStops?: {
    travelDateTime?: string;
    origin: string;
    destination: string;
    distanceKm: number;
  }[];
  liquidationPreview?: {
    startingOdometer: number;
    endingOdometer: number;
    totalDistanceKm: number;
    actualFuelConsumedLiters: string;
    fuelCost: string | null;
    remarks: string | null;
  } | null;
  convoyUnits?: {
    id: string;
    identifier: string;
    vehicleLabel: string;
    driverLabel: string;
    statusLabel: string;
    statusTone: "primary" | "emerald" | "amber" | "destructive" | "muted";
    isCurrent: boolean;
    href: string;
  }[];
}

export interface RoRequestEditFileMeta {
  fileId: number;
  filename: string;
  url: string;
}

export interface RoRequestEditPayload {
  requestId: number;
  requestNumber: string;
  status: string;
  deficiencyReason: string | null;
  deficiencyRemarks: string | null;
  flaggedItems: { label: string; step: number | null }[];
  flaggedSteps: number[];
  initialStep: number;
  values: RoNewRequestInput;
  toScan: RoRequestEditFileMeta | null;
  borrowedFiles: {
    agreement?: RoRequestEditFileMeta | null;
    orcr?: RoRequestEditFileMeta | null;
    license?: RoRequestEditFileMeta | null;
  };
}
