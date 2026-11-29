export type DriverDutyStatus = "on_duty" | "standby" | "on_leave";

export const DRIVER_RANK_OPTIONS = [
  "Driver I",
  "Driver II",
  "Driver III",
  "Driver IV",
  "Heavy Vehicle Driver II",
  "Utility Vehicle Driver I",
  "Executive Driver I",
  "Heavy Equipment Operator I",
  "Heavy Equipment Operator II",
  "Heavy Equipment Operator III",
  "Light Equipment Operator",
  "Ambulance Driver Specialist",
  "Administrative Aide I (Driver)",
  "Administrative Aide III (Driver I)",
  "Administrative Aide IV (Driver II)",
  "Provincial Fleet Chauffeur",
  "Chauffeur / Contract Driver",
] as const;

export interface DriverItem {
  id: number;
  employeeId: string;
  fullName: string;
  email: string;
  contactNumber: string | null;
  capitolOffice: string;
  position: string | null;
  licenseNo: string | null;
  licenseType: string | null;
  licenseExpiry: string | null;
  licenseStatus: "valid" | "expiring_soon" | "expired" | "missing";
  daysUntilExpiry: number | null;
  dutyStatus: DriverDutyStatus;
  leavePurpose: string | null;
  leaveStartDate: string | null;
  leaveReturnDate: string | null;
  employmentType: string | null;
  yearsOfService: string | null;
  medicalStatus: string | null;
  assignedVehicleId: number | null;
  assignedVehiclePlate: string | null;
  assignedVehicleModel: string | null;
  licenseFrontImageId: number | null;
  licenseFrontImageUrl: string | null;
  licenseBackImageId: number | null;
  licenseBackImageUrl: string | null;
  avatarUrl?: string | null;
  isActive: boolean;
  createdAt: Date;
}

export interface DriverKpis {
  totalDrivers: number;
  activeOnDuty: number;
  standbyReady: number;
  onLeave: number;
  expiringLicenses: number;
}

export interface DispatchScheduleItem {
  id: string;
  driverId: number;
  driverName: string;
  driverEmployeeId?: string;
  vehiclePlate: string;
  vehicleModel: string;
  tripRef: string;
  destination: string;
  date: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD (for multi-day trips / leave)
  dayLabel: string; // e.g. "MON • MAR 23"
  dayShort: string; // "MON"
  startTime: string; // "07:00"
  endTime: string; // "13:00"
  status: "completed" | "in_transit" | "scheduled" | "standby" | "on_leave" | "off_duty";
  distanceKm?: number;
  isLiquidated?: boolean;
  notes?: string;
  isToday?: boolean;
  createdAt?: string;
}

export type DispatchViewMode = "hours" | "week" | "month";

export interface HourlyAssignment {
  tripRef: string;
  title: string;
  startHour: number;
  endHour: number;
  durationHours: number;
  color: "blue" | "green" | "amber";
}

export interface WeeklyDayAssignment {
  tripRef: string;
  destination: string;
  status: string;
  isStandby?: boolean;
  isOnLeave?: boolean;
  isToday?: boolean;
}

export interface DriverScheduleTimelineItem {
  driverId: number;
  driverName: string;
  driverEmployeeId: string;
  licenseNo: string;
  licenseType: string;
  dutyStatus: DriverDutyStatus;
  leavePurpose?: string | null;
  leaveReturnDate?: string | null;
  hourlyAssignments: HourlyAssignment[];
  weeklyAssignments: {
    mon?: WeeklyDayAssignment;
    tue?: WeeklyDayAssignment;
    wed?: WeeklyDayAssignment;
    thu?: WeeklyDayAssignment;
    fri?: WeeklyDayAssignment;
  };
}

export interface DayMissionDetail {
  tripRef: string;
  office: string;
  destination: string;
  driverName: string;
  vehicle: string;
  timeSlot: string;
  status: "in_transit" | "completed" | "scheduled";
}

export interface StandbyDriverSummary {
  name: string;
  id: string;
  license: string;
}

export interface MonthOverviewDay {
  dayNumber: number;
  tripCount: number;
  activeDriversCount?: number;
  standbyDriversCount?: number;
  onLeaveDriversCount?: number;
  isActiveToday?: boolean;
  hasScheduled?: boolean;
  missions?: DayMissionDetail[];
  standbyDrivers?: StandbyDriverSummary[];
}
