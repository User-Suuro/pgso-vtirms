import type { WalkInConvoyUnitInput } from "@/schemas/trip-ticket.schema";

export type WalkInCounterMode = "with-to" | "urgent-no-to" | "civilian";

export type WalkInUnitHighLevelSource = "own" | "capitol" | "pool" | "external";
export type WalkInPoolSubmode =
  | "vehicle-and-driver"
  | "vehicle-only"
  | "driver-only";

export interface UploadedScanMeta {
  fileId: number;
  filename: string;
  url: string;
}

export type WalkInUnitDraft = WalkInConvoyUnitInput & {
  uid: string;
  highLevelSource: WalkInUnitHighLevelSource;
  poolSubmode: WalkInPoolSubmode;
  extDriverMode: "own" | "external";
  extIrpCleared: boolean;
  reliefEnabled: boolean;
  fuelManuallyEdited?: boolean;
  consentScan?: UploadedScanMeta | null;
  orcrScan?: UploadedScanMeta | null;
  licenseScan?: UploadedScanMeta | null;
};

export interface WalkInDoneSummary {
  primaryIdentifier: string;
  requestNumbers: string[];
  tripTicketNumbers: string[];
  risNumbers: string[];
  travelOrderNo: string;
  isUrgent: boolean;
  isCivilian: boolean;
  vehicleSummary: string[];
  driverSummary: string[];
  totalLiters: number;
  totalCost: number;
  immediateDispatched: boolean;
}
