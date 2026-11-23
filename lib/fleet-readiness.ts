export type ReadinessTone = "emerald" | "amber" | "destructive" | "muted";

export interface UnitAndDriverReadiness {
  vehicleValidityLabel: string;
  vehicleValidityTone: ReadinessTone;
  driverValidityLabel: string;
  driverValidityTone: ReadinessTone;
  vehicleLtoLabel: string;
}

interface ReadinessVehicleInput {
  status: string;
}

interface ReadinessComplianceRow {
  status: string;
  expiryDate: Date | string | null;
}

interface ReadinessDriverInput {
  isActive: boolean;
  dutyStatus: string;
  licenseExpiry: Date | string | null;
}

function toIsoDateOnly(val: unknown): string {
  if (!val) return "";
  if (val instanceof Date) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, "0");
    const d = String(val.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  const str = String(val).trim();
  const match = str.match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : str;
}

/**
 * Evaluates LTO/GSIS compliance and chauffeur readiness pills for request review screens.
 */
export function evaluateUnitAndDriverReadiness(input: {
  vehicle: ReadinessVehicleInput | null;
  latestRegistration: ReadinessComplianceRow | null;
  latestInsurance: ReadinessComplianceRow | null;
  driver: ReadinessDriverInput | null;
  borrowedPlateNo?: string | null;
  borrowedDriverName?: string | null;
}): UnitAndDriverReadiness {
  const {
    vehicle,
    latestRegistration,
    latestInsurance,
    driver,
    borrowedPlateNo,
    borrowedDriverName,
  } = input;

  const todayIso = toIsoDateOnly(new Date());
  const regExpired = Boolean(
    latestRegistration &&
      (latestRegistration.status === "expired" ||
        (latestRegistration.expiryDate &&
          toIsoDateOnly(latestRegistration.expiryDate) < todayIso))
  );
  const insExpired = Boolean(
    latestInsurance &&
      (latestInsurance.status === "expired" ||
        (latestInsurance.expiryDate &&
          toIsoDateOnly(latestInsurance.expiryDate) < todayIso))
  );

  const vehicleLtoLabel = vehicle
    ? vehicle.status === "exempt_active"
      ? "LTO Exempt"
      : vehicle.status === "compliant_active"
        ? "LTO Valid"
        : vehicle.status === "expiring_soon"
          ? "Expiring Soon"
          : "Compliance Hold"
    : borrowedPlateNo
      ? "External / Borrowed Unit"
      : "PGSO Pool Assignment";

  let vehicleValidityLabel = "Pending PGSO Pool Vehicle";
  let vehicleValidityTone: ReadinessTone = "muted";
  if (vehicle) {
    if (
      vehicle.status === "unserviceable" ||
      vehicle.status === "under_repair" ||
      vehicle.status === "condemned" ||
      vehicle.status === "inactive"
    ) {
      vehicleValidityLabel =
        vehicle.status === "under_repair" ? "Under Repair" : "Grounded";
      vehicleValidityTone = "destructive";
    } else if (regExpired || insExpired) {
      vehicleValidityLabel = "LTO / GSIS Expired";
      vehicleValidityTone = "destructive";
    } else if (vehicle.status === "expiring_soon") {
      vehicleValidityLabel = "Expiring Soon";
      vehicleValidityTone = "amber";
    } else {
      vehicleValidityLabel = "LTO & GSIS Valid";
      vehicleValidityTone = "emerald";
    }
  } else if (borrowedPlateNo) {
    vehicleValidityLabel = "Borrowed Unit (Check OR/CR)";
    vehicleValidityTone = "amber";
  }

  let driverValidityLabel = "Pending PGSO Pool Chauffeur";
  let driverValidityTone: ReadinessTone = "muted";
  if (driver) {
    const drvExpiryIso = driver.licenseExpiry
      ? toIsoDateOnly(driver.licenseExpiry)
      : "";
    const thirtyDaysOut = new Date();
    thirtyDaysOut.setDate(thirtyDaysOut.getDate() + 30);
    const soonIso = toIsoDateOnly(thirtyDaysOut);

    if (!driver.isActive) {
      driverValidityLabel = "Account Inactive";
      driverValidityTone = "destructive";
    } else if (driver.dutyStatus === "on_leave") {
      driverValidityLabel = "On Leave";
      driverValidityTone = "destructive";
    } else if (drvExpiryIso && drvExpiryIso < todayIso) {
      driverValidityLabel = "License Expired";
      driverValidityTone = "destructive";
    } else if (driver.dutyStatus === "on_duty") {
      driverValidityLabel = "Currently On Trip";
      driverValidityTone = "amber";
    } else if (drvExpiryIso && drvExpiryIso <= soonIso) {
      driverValidityLabel = "License Expiring Soon";
      driverValidityTone = "amber";
    } else {
      driverValidityLabel = "License Valid • Standby";
      driverValidityTone = "emerald";
    }
  } else if (borrowedDriverName) {
    driverValidityLabel = `External / Staff Chauffeur (${borrowedDriverName})`;
    driverValidityTone = "emerald";
  }

  return {
    vehicleValidityLabel,
    vehicleValidityTone,
    driverValidityLabel,
    driverValidityTone,
    vehicleLtoLabel,
  };
}
