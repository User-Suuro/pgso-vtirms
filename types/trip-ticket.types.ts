export type TripRequestType =
  | "pgso_pool"
  | "own_vehicle"
  | "borrowed_unit"
  | "convoy"
  | "emergency";

export type TripRequestStatus =
  | "draft"
  | "pending_office_head"
  | "pending_executive"
  | "pending_dispatch"
  | "approved"
  | "dispatched"
  | "completed"
  | "liquidated"
  | "cancelled"
  | "deficiency_flagged";

export type TripTicketStatus =
  | "scheduled"
  | "in_transit"
  | "completed_awaiting_liquidation"
  | "liquidated_closed"
  | "cancelled_pre_issuance"
  | "voided_post_issuance";

export interface TripRequestWithDetails {
  id: number;
  requestNumber: string;
  requestType: TripRequestType;
  officeId: number | null;
  requestingOffice: string;
  requesterName: string;
  purpose: string;
  destination: string;
  departureDate: string;
  departureTime: string | null;
  returnDate: string;
  returnTime: string | null;
  passengerCount: number;
  passengerNames: string | null;
  
  requestedVehicleId: number | null;
  requestedDriverId: number | null;
  assignedPlateNo?: string | null;
  assignedVehicleModel?: string | null;
  assignedDriverName?: string | null;
  
  borrowedLendingOffice: string | null;
  borrowedPlateNo: string | null;
  borrowedModel: string | null;
  borrowedDriverName: string | null;
  
  travelOrderNo: string | null;
  travelOrderGroupId?: string | null;
  trackingSlipNo?: string | null;
  travelOrderFileUrl?: string | null;
  borrowedAgreementFileUrl?: string | null;
  borrowedOrcrFileUrl?: string | null;
  
  estimatedFuelLiters: string | null;
  fuelType: string | null;
  approvalMode?: "digital" | "paper";
  isCivilianLending?: boolean;
  officeHeadApprovedAt?: string | null;
  officeHeadSignerName?: string | null;
  officeHeadSignatureUrl?: string | null;
  executiveApprovedAt?: string | null;
  executiveApprovedByTitle?: string | null;
  executiveSignatureUrl?: string | null;
  isWalkIn: boolean;
  isEmergency: boolean;
  status: TripRequestStatus;
  deficiencyReason: string | null;
  deficiencyRemarks: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ActiveDispatchRecord {
  id: number;
  tripTicketNumber: string;
  tripRequestId: number;
  requestNumber: string;
  requestingOffice: string;
  isCivilianLending?: boolean;
  isPgsoPoolAsset?: boolean;
  purpose: string;
  destination: string;
  
  vehicleId: number | null;
  plateNo: string;
  vehicleModel: string;
  vehicleType?: string;
  fuelType?: string;
  
  driverId: number | null;
  driverName: string;
  relayDriverId?: number | null;
  relayDriverName?: string | null;
  
  travelOrderNo: string | null;
  travelOrderGroupId?: string | null;
  departureDateTime: string | null;
  returnDateTime: string | null;
  passengerCount: number;
  passengerNames: string | null;
  
  risNumber?: string | null;
  fuelReleasedLiters?: string | null;
  
  status: TripTicketStatus;
  createdAt: string;
}

export interface LiquidationDueRecord {
  id: number;
  tripTicketNumber: string;
  tripRequestId: number;
  requestNumber: string;
  travelOrderNo?: string | null;
  travelOrderGroupId?: string | null;
  requestingOffice: string;
  isCivilianLending?: boolean;
  destination: string;
  purpose: string;
  
  plateNo: string;
  vehicleModel: string;
  driverName: string;
  travelDates: string;
  
  risNumber: string | null;
  allocatedFuelLiters: string;
  fuelType: string;
  tankDeductionLiters: string;
  
  status: TripTicketStatus;
  departureDateTime: string | null;
  returnDateTime: string | null;
  odometerKm?: number;
  hasRoSubmission?: boolean;
  itineraryStops?: ItineraryStopRecord[];
}

export interface MasterArchiveRecord {
  id: number;
  tripTicketNumber: string;
  travelOrderNo: string | null;
  travelOrderGroupId?: string | null;
  requestNumber: string;
  requestingOffice: string;
  requestType: TripRequestType;
  purpose: string;
  destination: string;
  
  plateNo: string;
  vehicleModel: string;
  driverName: string;
  relayDriverName?: string | null;
  
  travelDates: string;
  fuelReleased: string;
  fuelCost?: string | null;
  actualDistanceKm?: number | null;
  excessFuelCredit?: string | null;
  
  finalStatus: string;
  status: TripTicketStatus;
  cancellationReason?: string | null;
  liquidatedAt?: string | null;
  liquidatedBy?: string | null;
  createdAt: string;
}

export interface ItineraryStopRecord {
  id?: number;
  tripTicketId?: number;
  tripRequestId?: number;
  orderIndex: number;
  tripDate?: string;
  fromPlace: string;
  toPlace: string;
  departureTime?: string;
  arrivalTime?: string;
  kmsTravelled: number;
  purpose?: string;
}

export interface AvailableVehicleOption {
  id: number;
  plateNo: string;
  brand: string;
  model: string;
  yearModel: string;
  vehicleType: string;
  fuelType: string;
  status: string;
  officeId?: number | null;
  assignedOffice: string;
  odometerKm: number;
  fuelBalanceLiters: string;
  upcomingScheduleLabel?: string | null;
}

export interface AvailableDriverOption {
  id: number;
  fullName: string;
  employeeId: string;
  dutyStatus: string;
  officeId?: number | null;
  capitolOffice?: string | null;
  licenseNo: string | null;
  licenseExpiry: string | null;
  employmentType: string | null;
  leaveStartDate?: string | null;
  leaveReturnDate?: string | null;
  upcomingScheduleLabel?: string | null;
}

export interface TripTicketsPageData {
  pendingRequests: TripRequestWithDetails[];
  walkInRequests: TripRequestWithDetails[];
  activeDispatches: ActiveDispatchRecord[];
  liquidationDues: LiquidationDueRecord[];
  masterArchives: MasterArchiveRecord[];
  availableVehicles: AvailableVehicleOption[];
  availableDrivers: AvailableDriverOption[];
  offices: { id: number; name: string; shortCode: string | null }[];
  stats: {
    pendingCount: number;
    walkInCount: number;
    activeCount: number;
    liquidationCount: number;
    archiveCount: number;
  };
}

export interface ConvoyUnitSummary {
  id: number;
  identifier: string;
  requestNumber: string;
  tripTicketNumber: string | null;
  requestType: TripRequestType;
  isWalkIn: boolean;
  vehicleLabel: string;
  risNumber: string | null;
  ticketStatus?: string | null;
  hasLiquidation?: boolean;
  href: string;
  isCurrent: boolean;
}

export interface TripTicketDetailRecord {
  id: number;
  businessIdentifier: string; // e.g. "PHO-26-0101" or "PGO-26-0154"
  isTripTicket: boolean;
  tripTicketNumber?: string | null;
  tripRequestId?: number | null;
  requestNumber: string;
  requestType: TripRequestType;
  requestingOffice: string;
  requestingOfficeCode?: string | null;
  requestingOfficeLogoUrl?: string | null;
  requesterName: string;
  purpose: string;
  destination: string;
  departureDate: string;
  departureTime?: string | null;
  returnDate: string;
  returnTime?: string | null;
  passengerCount: number;
  passengerNames?: string | null;
  estimatedFuelLiters?: string | null;
  fuelType?: string | null;
  convoyUnits?: ConvoyUnitSummary[];
  
  // Walk-In, Routing & Emergency
  approvalMode?: "digital" | "paper";
  isCivilianLending?: boolean;
  officeHeadApprovedAt?: string | null;
  officeHeadSignerName?: string | null;
  officeHeadSignatureUrl?: string | null;
  executiveApprovedAt?: string | null;
  executiveApprovedByTitle?: string | null;
  executiveSignatureUrl?: string | null;
  isWalkIn: boolean;
  isEmergency: boolean;
  travelOrderNo?: string | null;
  travelOrderGroupId?: string | null;
  additionalTravelOrder?: {
    travelOrderNo: string;
    fileId: number | null;
    fileName: string | null;
    fileUrl: string | null;
    reason: string | null;
    addedAt: string | null;
  } | null;
  trackingSlipNo?: string | null;
  signedCopyReceivedAt?: string | null;
  
  // Statuses
  requestStatus: TripRequestStatus;
  ticketStatus?: TripTicketStatus | null;
  deficiencyReason?: string | null;
  deficiencyRemarks?: string | null;
  cancellationReason?: string | null;
  
  // Vehicle Details
  vehicle?: {
    id: number;
    plateNo: string;
    brand: string;
    model: string;
    vehicleType: string;
    fuelType: string;
    odometerKm: number;
    fuelBalanceLiters: string;
    assignedOffice: string;
    status: string;
  } | null;
  borrowedDetails?: {
    lendingOffice?: string | null;
    plateNo?: string | null;
    model?: string | null;
    driverName?: string | null;
  } | null;
  irpVerification?: {
    status: "pending" | "cleared" | "rejected";
    verifiedByName: string | null;
    verifiedAt: string | null;
    remarks: string | null;
  } | null;
  
  // Driver Details
  driver?: {
    id: number;
    fullName: string;
    employeeId: string;
    contactNumber?: string | null;
    licenseNo?: string | null;
    licenseType?: string | null;
    capitolOffice?: string | null;
    dutyStatus?: string | null;
  } | null;
  relayDriver?: {
    id: number;
    fullName: string;
    employeeId: string;
  } | null;
  
  // RIS Issuance Details
  ris?: {
    id: number;
    risSequenceNo?: number | null;
    risNumber: string;
    fuelType: string;
    allocatedLiters: string;
    depotSource: string;
    tankDeductionLiters: string;
    netIssuedLiters: string;
    issuedAt: string;
    issuedByName?: string | null;
    issuedBySignatureUrl?: string | null;
    remarks?: string | null;
  } | null;
  
  // Liquidation Details
  liquidation?: {
    id: number;
    startingOdometer: number;
    endingOdometer: number;
    totalDistanceKm: number;
    actualFuelConsumedLiters: string;
    fuelCost?: string | null;
    excessFuelCreditedLiters?: string | null;
    actualReturnDate?: string | null;
    liquidatedBy?: string | null;
    liquidatedAt: string;
    remarks?: string | null;
    hasOdometerOverride?: boolean | null;
    odometerDiscrepancyRemarks?: string | null;
    fuelVariancePercent?: string | null;
    driverRatingOverall?: number | null;
    driverRatingPunctuality?: number | null;
    driverRatingSafety?: number | null;
    driverRatingProfessionalism?: number | null;
    driverRatingRemarks?: string | null;
    boardedPassengers?: string[] | null;
    amendmentNote?: string | null;
    amendedBy?: string | null;
    amendedAt?: string | null;
    originalSnapshot?: {
      startingOdometer: number;
      endingOdometer: number;
      totalDistanceKm: number;
      actualFuelConsumedLiters: string;
      fuelCost?: string | null;
      excessFuelCreditedLiters?: string | null;
      actualReturnDate?: string | null;
      remarks?: string | null;
      liquidatedBy?: string | null;
      liquidatedAt: string;
      itineraryStops?: ItineraryStopRecord[];
    } | null;
  } | null;
  
  // Itinerary Stops
  itineraryStops: ItineraryStopRecord[];

  // Optional Driver Mobile Field Log (Digital / Paper Hybrid)
  driverFieldLog?: {
    departureOdometer: number;
    arrivalOdometer?: number | null;
    odometerDamaged: boolean;
    estimatedDistanceKm?: number | null;
    fuelConsumedLiters?: string | null;
    fuelReceiptNo?: string | null;
    fuelReceiptFileId?: number | null;
    fuelReceiptFileName?: string | null;
    odometerPhotoUrl?: string | null;
    fuelReceiptUrl?: string | null;
    notes?: string | null;
    submittedAt?: string | null;
    passengerSignoffs: Array<{
      name: string;
      role?: string;
      isExtra?: boolean;
      signedAt?: string | null;
      signatureDataUrl?: string | null;
    }>;
  } | null;

  // Progressive Document Pipeline (Any Order)
  documents: TripTicketDocuments;

  // Chronological Request & Revision Activity Log
  activityLogs?: TripRequestActivityItem[];

  createdAt: string;
  updatedAt: string;
}

export interface TripRequestActivityChange {
  field: string;
  before: string;
  after: string;
}

export interface TripRequestActivityItem {
  id: number;
  actionType: string;
  actorName: string;
  actorRole: string;
  summary: string;
  note?: string | null;
  flaggedItems?: string[];
  changes?: TripRequestActivityChange[];
  createdAt: string;
}

export interface TripTicketDocuments {
  travelOrderNo?: string | null;
  travelOrderGroupId?: string | null;
  travelOrderFileId?: number | null;
  travelOrderFileName?: string | null;
  travelOrderFileUrl?: string | null;

  risNumber?: string | null;
  risFileId?: number | null;
  risFileName?: string | null;
  risFileUrl?: string | null;

  tripTicketNumber?: string | null;
  tripTicketFileId?: number | null;
  tripTicketFileName?: string | null;
  tripTicketFileUrl?: string | null;

  physicalTicketFileId?: number | null;
  physicalTicketFileName?: string | null;
  physicalTicketFileUrl?: string | null;

  disbursementVoucherNo?: string | null;
  disbursementVoucherFileId?: number | null;
  disbursementVoucherFileName?: string | null;
  disbursementVoucherFileUrl?: string | null;

  utilizationReportNo?: string | null;
  utilizationReportFileId?: number | null;
  utilizationReportFileName?: string | null;
  utilizationReportFileUrl?: string | null;

  borrowedAgreementFileId?: number | null;
  borrowedAgreementFileName?: string | null;
  borrowedAgreementFileUrl?: string | null;
  borrowedOrcrFileId?: number | null;
  borrowedOrcrFileName?: string | null;
  borrowedOrcrFileUrl?: string | null;
  borrowedDriverLicenseFileId?: number | null;
  borrowedDriverLicenseFileName?: string | null;
  borrowedDriverLicenseFileUrl?: string | null;
  goEndorsementMemoFileId?: number | null;
  goEndorsementMemoFileName?: string | null;
  goEndorsementMemoFileUrl?: string | null;
}

export interface CreateTripTicketOptions {
  offices: { id: number; name: string; shortCode: string | null }[];
  vehicles: AvailableVehicleOption[];
  drivers: AvailableDriverOption[];
}

export interface NecessaryDocumentsModalData {
  tripTicketId?: number;
  tripTicketNumber?: string | null;
  tripRequestId?: number | null;
  requestNumber?: string | null;
  requestingOffice?: string | null;
  travelOrderNo?: string | null;
  travelOrderGroupId?: string | null;
  travelOrderFileUrl?: string | null;
  travelOrderFileName?: string | null;
  risNumber?: string | null;
  risFileUrl?: string | null;
  risFileName?: string | null;
  allocatedLiters?: string | null;
  fuelType?: string | null;
  depotSource?: string | null;
  tankDeductionLiters?: string | null;
  netIssuedLiters?: string | null;
  remarks?: string | null;
  vehiclePlate?: string | null;
  vehicleModel?: string | null;
  vehicleType?: string | null;
  driverName?: string | null;
  driverLicense?: string | null;
  relayDriverName?: string | null;
  ticketStatus?: TripTicketStatus | null;
  requestStatus?: TripRequestStatus | null;
}
