export type CoaReportTab = "vehicle_travels" | "fuel" | "expiry" | "office" | "driver";

export interface CoaFuelLedgerRow {
  id: string;
  plateNo: string;
  vehicleLabel: string;
  vehicleType: string;
  fuelType: string;
  officeCode: string;
  officeName: string;
  risRef: string;
  tripTicketRef: string;
  monthKey: string;
  monthLabel: string;
  earliestDateIso: string;
  latestDateIso: string;
  beginningOdometer: number | null;
  endingOdometer: number | null;
  odometerDamaged: boolean;
  normalKmPerLiter: number;
  litersConsumed: number;
  distanceKm: number;
  tripCount: number;
  driverNames: string[];
  routeNote: string;
  remarks: string;
}

export interface CoaExpiryForecastRow {
  id: string;
  monthKey: string;
  windowLabel: string;
  earliestExpiryIso: string;
  latestExpiryIso: string;
  vehicleCount: number;
  estimatedLtoCost: number;
  estimatedGsisCost: number;
  statusLabel: string;
  statusTone: "rose" | "amber" | "emerald";
  platesSummary: string;
  refCode: string;
  basisNote: string;
}

export interface CoaOfficeFrequencyRow {
  id: string;
  officeCode: string;
  officeName: string;
  description: string;
  tripsCount: number;
  litersConsumed: number;
  statusLabel: string;
  statusTone: "amber" | "emerald";
  sampleTripTickets: string;
}

export interface CoaDriverLogRow {
  id: string;
  employeeId: string;
  driverName: string;
  stationLabel: string;
  missionsCount: number;
  distanceKm: number;
  dutyHours: number;
  ratingAverage: number | null;
  ratingCount: number;
  assignedUnit: string;
  dutyStatusLabel: string;
  notes: string;
}

export interface CoaTripDetailEntry {
  dateIso: string;
  returnDateIso: string;
  monthKey: string;
  monthLabel: string;
  vehicleId: number | null;
  plateNo: string;
  vehicleLabel: string;
  vehicleType: string;
  fuelType: string;
  officeCode: string;
  officeName: string;
  tripTicketRef: string;
  risRef: string;
  startingOdometer: number | null;
  endingOdometer: number | null;
  hasOdometerOverride: boolean;
  litersConsumed: number;
  distanceKm: number;
  routeNote: string;
  remarks: string;
  driverIds: number[];
  driverNames: string[];
  driverRatingOverall: number | null;
}

export interface CoaInspectItem {
  title: string;
  subtitle: string;
  metric1Label: string;
  metric1Value: string;
  metric2Label: string;
  metric2Value: string;
  metric3Label: string;
  metric3Value: string;
  statusLabel: string;
  notes: string;
  refCode: string;
}

export interface CoaReportData {
  dieselRate: number;
  gasolineRate: number;
  fuelRateUpdatedAt: string | null;
  availableMonths: Array<{ value: string; label: string }>;
  availableOffices: Array<{ code: string; name: string }>;
  fuelLedger: CoaFuelLedgerRow[];
  expiryForecast: CoaExpiryForecastRow[];
  officeFrequency: CoaOfficeFrequencyRow[];
  driverLogs: CoaDriverLogRow[];
  tripEntries: CoaTripDetailEntry[];
  driverMeta: Array<{
    driverId: number;
    employeeId: string;
    driverName: string;
    stationLabel: string;
    assignedUnit: string;
    dutyStatusLabel: string;
    licenseNo: string | null;
  }>;
}
