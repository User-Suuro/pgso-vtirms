export interface DriverStopRecord {
  id?: number;
  orderIndex: number;
  stopCategory?: string;
  fromPlace: string;
  toPlace: string;
  departureTime: string;
  arrivalTime: string;
  kmsTravelled: number;
  purpose: string;
}

export interface DriverPassengerSignoff {
  name: string;
  role?: string;
  isExtra?: boolean;
  signedAt?: string | null;
  signatureDataUrl?: string | null;
}

export interface DriverFieldLogData {
  departureOdometer: number;
  arrivalOdometer: number | null;
  odometerDamaged: boolean;
  estimatedDistanceKm: number | null;
  odometerPhotoFileId: number | null;
  odometerPhotoUrl: string | null;
  odometerPhotoName: string | null;
  fuelConsumedLiters: string;
  fuelReceiptNo: string;
  fuelReceiptFileId: number | null;
  fuelReceiptUrl: string | null;
  fuelReceiptName: string | null;
  passengerSignoffs: DriverPassengerSignoff[];
  notes: string;
  submittedAt: string | null;
}

export interface DriverConvoyCompanion {
  tripTicketNumber: string;
  vehicleLabel: string;
  driverName: string;
}

export interface DriverPortalTrip {
  tripTicketId: number;
  tripRequestId: number;
  tripTicketNumber: string;
  requestNumber: string;
  travelOrderNo: string;
  requestingOffice: string;
  officeShort: string;
  destination: string;
  purpose: string;
  departureDateIso: string;
  returnDateIso?: string;
  departureDateLabel: string;
  departureTimeLabel: string;
  startTimeLabel: string;
  returnTimeLabel: string;
  returnDateLabel: string;
  actualDepartureLabel?: string | null;
  actualArrivalLabel?: string | null;
  isStartLocked?: boolean;
  scheduleFlag?:
    | "none"
    | "upcoming_future"
    | "after_hours_locked"
    | "lapsed_locked"
    | "after_hours_emergency";
  scheduleFlagLabel?: string | null;
  scheduleFlagReason?: string | null;
  status:
    | "scheduled"
    | "in_transit"
    | "completed_awaiting_liquidation"
    | "liquidated_closed"
    | "cancelled_pre_issuance"
    | "voided_post_issuance";
  statusLabel: string;
  statusTone: "primary" | "amber" | "emerald" | "destructive" | "muted";
  isEmergency: boolean;
  isRelayDriver: boolean;
  primaryDriverName?: string | null;
  relayDriverName?: string | null;
  convoyCompanions?: DriverConvoyCompanion[];
  vehicleId: number | null;
  vehicleLabel: string;
  vehiclePlate: string;
  startingOdometer: number;
  risNumber: string | null;
  allocatedFuelLabel: string;
  allocatedFuelLiters: number;
  risNetIssuedNote?: string | null;
  passengerCount: number;
  passengersList: string[];
  stops: DriverStopRecord[];
  fieldLog: DriverFieldLogData;
  liquidationSummary?: {
    totalDistanceKm: number;
    actualFuelConsumedLiters: string;
    driverRatingOverall: number | null;
    liquidatedAtLabel: string;
  } | null;
}

export interface DriverPortalProfile {
  id: number;
  employeeId: string;
  fullName: string;
  avatarText: string;
  avatarUrl: string | null;
  capitolOffice: string;
  position: string;
  employmentType: string;
  contactNumber: string | null;
  email: string;
  dutyStatus: "on_duty" | "standby" | "on_leave";
  licenseNo: string | null;
  licenseType: string | null;
  licenseExpiryLabel: string | null;
  licenseStatus: "valid" | "expiring_soon" | "expired" | "missing";
  licenseFrontUrl: string | null;
  licenseBackUrl: string | null;
  medicalStatus: string;
  assignedVehicleLabel: string | null;
  stats: {
    tripsCompleted: number;
    monthlyDistanceKm: number;
    totalDistanceKm: number;
    averageRating: number | null;
    ratingCount: number;
  };
}

export interface DriverPortalData {
  profile: DriverPortalProfile;
  activeTrip: DriverPortalTrip | null;
  upcomingTrips: DriverPortalTrip[];
  historyTrips: DriverPortalTrip[];
  allTrips: DriverPortalTrip[];
}
