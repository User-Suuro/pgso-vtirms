export type OwnershipType = "pgcn_owned" | "donated" | "leased";

export type VehicleStatus =
  | "compliant_active"
  | "expiring_soon"
  | "under_repair"
  | "exempt_active"
  | "unserviceable"
  | "condemned"
  | "inactive";

export type VehicleOperationalStatus =
  | "standby"
  | "on_trip"
  | "under_repair"
  | "compliance_hold"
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

export type DocumentStatus = "pending_documents" | "complete";

export interface VehicleRegistrationInfo {
  id: number;
  registrationOrNo: string | null;
  crNo: string | null;
  mvFileNo: string | null;
  emissionOrNo: string | null;
  disbursementVoucherNo: string | null;
  checkNo: string | null;
  ltoAmount: string | null;
  dateRegistered: string | null;
  expiryDate: string | null;
  receiptFileId: number | null;
  receiptFileUrl?: string | null;
  receiptFileName?: string | null;
  crFileId: number | null;
  crFileUrl?: string | null;
  crFileName?: string | null;
  voucherFileId: number | null;
  voucherFileUrl?: string | null;
  voucherFileName?: string | null;
  emissionFileId: number | null;
  emissionFileUrl?: string | null;
  emissionFileName?: string | null;
  mvisrNo?: string | null;
  mvisrDateInspected?: string | null;
  mvisrFileId?: number | null;
  mvisrFileUrl?: string | null;
  mvisrFileName?: string | null;
  documentStatus: DocumentStatus;
  status: RegistrationStatus;
  remarks: string | null;
  daysRemaining?: number;
}

export interface VehicleInsuranceInfo {
  id: number;
  policyNo: string | null;
  cocNo: string | null;
  gsisOrNo: string | null;
  disbursementVoucherNo: string | null;
  checkNo: string | null;
  gsisAmount: string | null;
  dateInsured: string | null;
  expiryDate: string | null;
  policyFileId: number | null;
  policyFileUrl?: string | null;
  policyFileName?: string | null;
  receiptFileId: number | null;
  receiptFileUrl?: string | null;
  receiptFileName?: string | null;
  voucherFileId: number | null;
  voucherFileUrl?: string | null;
  voucherFileName?: string | null;
  documentStatus: DocumentStatus;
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
  operationalStatus?: VehicleOperationalStatus;
  odometerKm: number;
  fuelBalanceLiters: string;
  imageUrl: string | null;
  imageId?: number | null;
  frontImageUrl?: string | null;
  frontImageId?: number | null;
  angleImageUrl?: string | null;
  angleImageId?: number | null;
  sideImageUrl?: string | null;
  sideImageId?: number | null;
  rearImageUrl?: string | null;
  rearImageId?: number | null;
  officeName?: string | null;
  dateAcquired: string | null;
  createdAt: string;
  updatedAt: string;
  latestRegistration: VehicleRegistrationInfo | null;
  latestInsurance: VehicleInsuranceInfo | null;
  expiringRegistration?: VehicleRegistrationInfo | null;
  expiringInsurance?: VehicleInsuranceInfo | null;
}

export interface VehicleFilterState {
  search: string;
  category: string;
  status: string;
}
