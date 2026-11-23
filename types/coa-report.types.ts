export type CoaReportTab = "fuel" | "expiry" | "office" | "driver";

export interface CoaFuelLedgerRow {
  id: string;
  plateNo: string;
  vehicleLabel: string;
  fuelType: string;
  officeCode: string;
  officeName: string;
  risRef: string;
  tripTicketRef: string;
  monthKey: string;
  monthLabel: string;
  litersConsumed: number;
  distanceKm: number;
  routeNote: string;
}

export interface CoaExpiryForecastRow {
  id: string;
  windowLabel: string;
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
}
