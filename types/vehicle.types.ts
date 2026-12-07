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

export interface VehicleActivityChange {
  field: string;
  before: string;
  after: string;
}

export interface VehicleActivityItem {
  id: number;
  actionType: "created" | "edited" | "status_changed" | "renewal_logged";
  actorName: string;
  actorRole: string;
  summary: string;
  note: string | null;
  changes: VehicleActivityChange[];
  createdAt: string;
}

export interface VehicleRegistrationInfo {
  id: number;
  registrationOrNo: string | null;
  crNo: string | null;
  mvFileNo: string | null;
  emissionOrNo: string | null;
  disbursementVoucherNo: string | null;
  obligationRequestNo?: string | null;
  checkNo: string | null;
  chequeReleaseDate?: string | null;
  quotationRefNo?: string | null;
  quotationAmount?: string | null;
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
  obrFileId?: number | null;
  obrFileUrl?: string | null;
  obrFileName?: string | null;
  quotationFileId?: number | null;
  quotationFileUrl?: string | null;
  quotationFileName?: string | null;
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
  obligationRequestNo?: string | null;
  transmittalMethod?: "physical" | "digital" | null;
  transmittalDate?: string | null;
  quotationRefNo?: string | null;
  quotationAmount?: string | null;
  checkNo: string | null;
  bankTransferRefNo?: string | null;
  bankTransferDate?: string | null;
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
  obrFileId?: number | null;
  obrFileUrl?: string | null;
  obrFileName?: string | null;
  transmittalFileId?: number | null;
  transmittalFileUrl?: string | null;
  transmittalFileName?: string | null;
  quotationFileId?: number | null;
  quotationFileUrl?: string | null;
  quotationFileName?: string | null;
  bankTransferFileId?: number | null;
  bankTransferFileUrl?: string | null;
  bankTransferFileName?: string | null;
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
  tankCapacityLiters?: string;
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
  activityLogs?: VehicleActivityItem[];
}

export interface VehicleFilterState {
  search: string;
  category: string;
  status: string;
}
