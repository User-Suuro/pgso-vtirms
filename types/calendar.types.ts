import type { VehicleWithDetails } from "@/types/vehicle.types";

export type CalendarViewMode = "month" | "week" | "agenda";
export type CalendarFilterType = "all" | "lto" | "gsis";

export interface CalendarExpirationEvent {
  id: string;
  vehicleId: number;
  type: "lto" | "gsis";
  title: string;
  plateNo: string;
  brand: string;
  model: string;
  chassisNo: string;
  assignedOffice: string;
  date: Date;
  dateString: string; // YYYY-MM-DD
  expiryFormatted: string;
  daysRemaining?: number;
  status: "expired" | "expiring_soon" | "valid";
  documentNo?: string;
  secondaryDocNo?: string;
  disbursementVoucherNo?: string;
  vehicle: VehicleWithDetails;
}
