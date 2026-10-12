export type OwnershipType = "pgcn_owned" | "donated" | "leased";

export type VehicleStatus =
  | "compliant_active"
  | "expiring_soon"
  | "under_repair"
  | "exempt_active"
  | "inactive";

export type RegistrationStatus =
  | "valid"
  | "expiring_soon"
  | "expired"
  | "exempt_perpetual";

export type InsuranceStatus =
  | "valid"
  | "expiring_soon"
  | "expired"
  | "one_time_initial";

export interface VehicleRegistrationInfo {
  id: number;
  registrationOrNo: string;
  crNo: string | null;
  mvFileNo: string | null;
  emissionOrNo: string | null;
  checkNo: string | null;
  ltoAmount: string | null;
  dateRegistered: string | null;
  expiryDate: string | null;
  status: RegistrationStatus;
  remarks: string | null;
  daysRemaining?: number;
}

export interface VehicleInsuranceInfo {
  id: number;
  policyNo: string;
  cocNo: string | null;
  gsisOrNo: string | null;
  checkNo: string | null;
  gsisAmount: string | null;
  dateInsured: string | null;
  expiryDate: string | null;
  status: InsuranceStatus;
  remarks: string | null;
  daysRemaining?: number;
}

export interface VehicleWithDetails {
  id: number;
  plateNo: string;
  chassisNo: string;
  engineNo: string;
  brand: string;
  model: string;
  yearModel: string;
  vehicleType: string;
  fuelType: string;
  color: string | null;
  officeId: number | null;
  assignedOffice: string;
  ownershipType: OwnershipType;
  status: VehicleStatus;
  odometerKm: number;
  fuelBalanceLiters: string;
  imageUrl: string | null;
  imageId?: number | null;
  officeName?: string | null;
  dateAcquired: string | null;
  createdAt: string;
  updatedAt: string;
  latestRegistration: VehicleRegistrationInfo | null;
  latestInsurance: VehicleInsuranceInfo | null;
}

export interface VehicleFilterState {
  search: string;
  category: string;
  status: string;
}
