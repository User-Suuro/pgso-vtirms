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
  isActive: boolean;
  createdAt: Date;
}

export interface DriverKpis {
  totalDrivers: number;
  activeOnDuty: number;
  expiringLicenses: number;
  standbyReady: number;
}
