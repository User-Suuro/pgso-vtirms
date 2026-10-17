export type IncidentSeverity = "minor" | "moderate" | "severe";
export type IncidentStatus = "for_gsis_approval" | "under_repair" | "repaired" | "closed";

export interface InsuredVehicleWithIncident {
  id: number;
  plateNo: string;
  chassisNo: string;
  brand: string;
  model: string;
  yearModel: string;
  vehicleType: string;
  color: string | null;
  assignedOffice: string;
  officeName?: string | null;
  status: string; // "compliant_active" | "under_repair" | etc.
  imageUrl: string | null;
  
  // Insurance details
  insuranceId: number | null;
  policyNo: string | null;
  cocNo: string | null;
  insuranceExpiryDate: string | null;
  insuranceDaysRemaining: number | null;
  insuranceStatus: string | null;
  isInsuranceEffective: boolean;

  // Active / Most recent incident
  activeIncidentId: number | null;
  activeIncidentNumber: string | null;
  activeIncidentType: string | null;
  activeIncidentDate: string | null;
  activeIncidentSeverity: IncidentSeverity | null;
  activeIncidentStatus: IncidentStatus | null;
  hasActiveIncident: boolean;
  createdAt?: string;
}

export interface IncidentRecordWithDetails {
  id: number;
  incidentNumber: string;
  vehicleId: number;
  plateNo: string;
  vehicleName: string;
  chassisNo: string;
  assignedOffice: string;
  insuranceId: number | null;
  policyNo: string | null;
  driverName: string; // Multiple drivers
  reportedBy: string; // Login session user
  incidentDate: string;
  incidentTime: string | null;
  location: string;
  incidentType: string;
  severity: IncidentSeverity;
  description: string;
  status: IncidentStatus;
  
  // Stage 1: Incident submission files
  reportFileId: number | null;
  reportFileUrl: string | null;
  reportFileName: string | null;
  damageImageId: number | null;
  damageImageUrl: string | null;
  damageImage2Id: number | null;
  damageImage2Url: string | null;

  // Stage 2: GSIS Insurance Approval & Funds Released
  gsisApprovalDate: string | null;
  gsisFundAmount: string | null;
  gsisCheckOrNo: string | null;
  gsisReceiptFileId: number | null;
  gsisReceiptFileUrl: string | null;
  gsisReceiptFileName: string | null;
  gsisRemarks: string | null;

  // Stage 3: Shop Repair Completion & Shop Official Receipt
  repairedDate: string | null;
  repairShop: string | null;
  repairCost: string | null;
  repairInvoiceNo: string | null;
  repairReceiptFileId: number | null;
  repairReceiptFileUrl: string | null;
  repairReceiptFileName: string | null;
  completionDocFileId: number | null;
  completionDocFileUrl: string | null;
  completionDocFileName: string | null;
  resolutionRemarks: string | null;

  createdAt: string;
  updatedAt: string;
}

export interface IncidentKpiStats {
  totalInsuredVehicles: number;
  forGsisApprovalCount: number;
  underRepairCount: number;
  vehiclesUnderRepair?: number;
  repairedVehicles: number;
  totalIncidents: number;
}
