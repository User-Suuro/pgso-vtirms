"use server";

import { connection } from "next/server";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, or } from "drizzle-orm";
import {
  driverSchema,
  updateDutyStatusSchema,
  type DriverFormData,
  type UpdateDutyStatusData,
} from "@/schemas/driver.schema";
import type {
  DriverItem,
  DispatchScheduleItem,
  DriverDutyStatus,
  DriverScheduleTimelineItem,
  MonthOverviewDay,
} from "@/types/driver.types";
import { saveFile } from "@/lib/file-storage";
import { getEncryptedFileUrl } from "@/lib/file-security";

export async function getDriversAction(): Promise<DriverItem[]> {
  await connection();

  try {
    let rawDrivers = await db.query.users.findMany({
      where: (users, { eq }) => eq(users.role, "driver"),
      orderBy: (users, { desc }) => [desc(users.createdAt)],
    });

    // Auto-seed initial certified provincial drivers (including Danilo C. Navarro from official prototype)
    const hasDanilo = rawDrivers.some((d) => d.employeeId === "PGSO-DRV-009");
    if (rawDrivers.length === 0 || !hasDanilo) {
      const defaultHash = await bcrypt.hash("password123", 10);

      // Check if Hilux SAB-3412 exists to link as assigned unit
      const hilux = await db.query.vehicles.findFirst({
        where: (v, { eq }) => eq(v.plateNo, "SAB-3412"),
      });

      if (!hasDanilo) {
        await db.insert(schema.users).values({
          employeeId: "PGSO-DRV-009",
          fullName: "Danilo C. Navarro",
          email: "danilo.navarro@camarinesnorte.gov.ph",
          contactNumber: "+63 917 842 1980",
          capitolOffice: "Provincial General Services Office (PGSO)",
          position: "Driver II",
          employmentType: "Regular / Plantilla",
          yearsOfService: "12 Yrs Service",
          assignedVehicleId: hilux?.id || null,
          medicalStatus: "Annual Physical Passed",
          licenseNo: "D02-14-089123",
          licenseType: "Codes 1, 2, 3 (Heavy Vehicles)",
          licenseExpiry: new Date("2028-05-20"),
          dutyStatus: "standby",
          passwordHash: defaultHash,
          role: "driver",
          isActive: true,
        });
      }

      if (rawDrivers.length === 0) {
        const seedList = [
          {
            employeeId: "DRV-2024-001",
            fullName: "Roberto 'Bert' Mendoza",
            email: "roberto.mendoza@camarinesnorte.gov.ph",
            contactNumber: "0917-889-1021",
            capitolOffice: "Provincial General Services Office (PGSO)",
            position: "Senior Chauffeur & Heavy Vehicle Driver",
            employmentType: "Regular / Plantilla",
            yearsOfService: "9 Yrs Service",
            licenseNo: "D02-14-082910",
            licenseType: "Codes 1, 2, 3",
            licenseExpiry: "2027-08-15",
            dutyStatus: "standby" as DriverDutyStatus,
          },
          {
            employeeId: "DRV-2024-002",
            fullName: "Eduardo 'Eddie' Santos",
            email: "eduardo.santos@camarinesnorte.gov.ph",
            contactNumber: "0920-554-3918",
            capitolOffice: "Provincial General Services Office (PGSO)",
            position: "Field Operations & Heavy Equipment Driver",
            employmentType: "Contract of Service",
            yearsOfService: "4 Yrs Service",
            licenseNo: "D02-11-049281",
            licenseType: "Codes 1, 2, 3, 8",
            licenseExpiry: "2027-11-20",
            dutyStatus: "standby" as DriverDutyStatus,
          },
          {
            employeeId: "DRV-2024-003",
            fullName: "Danilo 'Danny' Reyes",
            email: "danilo.reyes@camarinesnorte.gov.ph",
            contactNumber: "0939-218-4720",
            capitolOffice: "Provincial General Services Office (PGSO)",
            position: "Executive VIP & Ambulance Chauffeur",
            employmentType: "Regular / Plantilla",
            yearsOfService: "15 Yrs Service",
            licenseNo: "D02-18-091823",
            licenseType: "Codes 1, 2, 3",
            licenseExpiry: "2026-11-10",
            dutyStatus: "on_leave" as DriverDutyStatus,
            leavePurpose: "Medical Leave for Cataract Surgery Recovery",
            leaveStartDate: new Date("2026-10-10"),
            leaveReturnDate: new Date("2026-10-25"),
          },
          {
            employeeId: "DRV-2024-004",
            fullName: "Christopher 'Chris' Bautista",
            email: "christopher.bautista@camarinesnorte.gov.ph",
            contactNumber: "0918-672-9104",
            capitolOffice: "Provincial General Services Office (PGSO)",
            position: "Fleet Patrol & Utility Driver",
            employmentType: "Contract of Service",
            yearsOfService: "2 Yrs Service",
            licenseNo: "D02-20-037194",
            licenseType: "Codes 1, 2",
            licenseExpiry: "2028-02-28",
            dutyStatus: "standby" as DriverDutyStatus,
          },
        ];

        for (const s of seedList) {
          await db.insert(schema.users).values({
            employeeId: s.employeeId,
            fullName: s.fullName,
            email: s.email,
            contactNumber: s.contactNumber,
            capitolOffice: s.capitolOffice,
            position: s.position,
            employmentType: s.employmentType,
            yearsOfService: s.yearsOfService,
            licenseNo: s.licenseNo,
            licenseType: s.licenseType,
            licenseExpiry: new Date(s.licenseExpiry),
            dutyStatus: s.dutyStatus,
            leavePurpose: s.leavePurpose || null,
            leaveStartDate: s.leaveStartDate || null,
            leaveReturnDate: s.leaveReturnDate || null,
            medicalStatus: "Annual Physical Passed",
            passwordHash: defaultHash,
            role: "driver",
            isActive: s.dutyStatus !== "on_leave",
          });
        }
      }

      rawDrivers = await db.query.users.findMany({
        where: (users, { eq }) => eq(users.role, "driver"),
        orderBy: (users, { desc }) => [desc(users.createdAt)],
      });
    }

    const today = new Date();
    return rawDrivers.map((d) => {
      let licenseStatus: "valid" | "expiring_soon" | "expired" | "missing" = "missing";
      let daysUntilExpiry: number | null = null;

      if (d.licenseExpiry) {
        const exp = new Date(d.licenseExpiry);
        const diffMs = exp.getTime() - today.getTime();
        daysUntilExpiry = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

        if (daysUntilExpiry < 0) {
          licenseStatus = "expired";
        } else if (daysUntilExpiry <= 30) {
          licenseStatus = "expiring_soon";
        } else {
          licenseStatus = "valid";
        }
      }

      const formattedExpiry = d.licenseExpiry
        ? d.licenseExpiry instanceof Date
          ? d.licenseExpiry.toISOString().split("T")[0]
          : String(d.licenseExpiry).split("T")[0]
        : null;

      const formattedLeaveStart = d.leaveStartDate
        ? d.leaveStartDate instanceof Date
          ? d.leaveStartDate.toISOString().split("T")[0]
          : String(d.leaveStartDate).split("T")[0]
        : null;

      const formattedLeaveReturn = d.leaveReturnDate
        ? d.leaveReturnDate instanceof Date
          ? d.leaveReturnDate.toISOString().split("T")[0]
          : String(d.leaveReturnDate).split("T")[0]
        : null;

      const dutyStatus: DriverDutyStatus = (d.dutyStatus as DriverDutyStatus) || "standby";

      return {
        id: d.id,
        employeeId: d.employeeId,
        fullName: d.fullName,
        email: d.email,
        contactNumber: d.contactNumber,
        capitolOffice: d.capitolOffice,
        position: d.position,
        licenseNo: d.licenseNo,
        licenseType: d.licenseType,
        licenseExpiry: formattedExpiry,
        licenseStatus,
        daysUntilExpiry,
        dutyStatus,
        leavePurpose: d.leavePurpose,
        leaveStartDate: formattedLeaveStart,
        leaveReturnDate: formattedLeaveReturn,
        employmentType: d.employmentType || "Regular / Plantilla",
        yearsOfService: d.yearsOfService || "Provincial Driver",
        medicalStatus: d.medicalStatus || "Annual Physical Passed",
        assignedVehicleId: null,
        assignedVehiclePlate: null,
        assignedVehicleModel: null,
        licenseFrontImageId: d.licenseFrontImageId,
        licenseFrontImageUrl: getEncryptedFileUrl(d.licenseFrontImageId, { scope: "driver_license" }),
        licenseBackImageId: d.licenseBackImageId,
        licenseBackImageUrl: getEncryptedFileUrl(d.licenseBackImageId, { scope: "driver_license" }),
        isActive: d.isActive && dutyStatus !== "on_leave",
        createdAt: d.createdAt,
      };
    });
  } catch (error) {
    console.error("Failed to fetch drivers:", error);
    return [];
  }
}

export async function getDriverByIdAction(
  idOrEmployeeId: string | number
): Promise<{
  driver: DriverItem;
  schedule: DispatchScheduleItem[];
  timelineItem: DriverScheduleTimelineItem;
  monthOverview: MonthOverviewDay[];
} | null> {
  await connection();

  try {
    const isNumeric =
      typeof idOrEmployeeId === "number" ||
      (!isNaN(Number(idOrEmployeeId)) && !String(idOrEmployeeId).includes("-"));

    const condition = isNumeric
      ? eq(schema.users.id, Number(idOrEmployeeId))
      : eq(schema.users.employeeId, String(idOrEmployeeId).trim());

    const user = await db.query.users.findFirst({
      where: (u, { and }) => and(eq(u.role, "driver"), condition),
    });

    if (!user) {
      return null;
    }

    const today = new Date();
    let licenseStatus: "valid" | "expiring_soon" | "expired" | "missing" = "missing";
    let daysUntilExpiry: number | null = null;

    if (user.licenseExpiry) {
      const exp = new Date(user.licenseExpiry);
      const diffMs = exp.getTime() - today.getTime();
      daysUntilExpiry = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

      if (daysUntilExpiry < 0) {
        licenseStatus = "expired";
      } else if (daysUntilExpiry <= 30) {
        licenseStatus = "expiring_soon";
      } else {
        licenseStatus = "valid";
      }
    }

    const formattedExpiry = user.licenseExpiry
      ? user.licenseExpiry instanceof Date
        ? user.licenseExpiry.toISOString().split("T")[0]
        : String(user.licenseExpiry).split("T")[0]
      : null;

    const formattedLeaveStart = user.leaveStartDate
      ? user.leaveStartDate instanceof Date
        ? user.leaveStartDate.toISOString().split("T")[0]
        : String(user.leaveStartDate).split("T")[0]
      : null;

    const formattedLeaveReturn = user.leaveReturnDate
      ? user.leaveReturnDate instanceof Date
        ? user.leaveReturnDate.toISOString().split("T")[0]
        : String(user.leaveReturnDate).split("T")[0]
      : null;

    const dutyStatus: DriverDutyStatus = (user.dutyStatus as DriverDutyStatus) || "standby";

    const driverItem: DriverItem = {
      id: user.id,
      employeeId: user.employeeId,
      fullName: user.fullName,
      email: user.email,
      contactNumber: user.contactNumber,
      capitolOffice: user.capitolOffice,
      position: user.position,
      licenseNo: user.licenseNo,
      licenseType: user.licenseType,
      licenseExpiry: formattedExpiry,
      licenseStatus,
      daysUntilExpiry,
      dutyStatus,
      leavePurpose: user.leavePurpose,
      leaveStartDate: formattedLeaveStart,
      leaveReturnDate: formattedLeaveReturn,
      employmentType: user.employmentType || "Regular / Plantilla",
      yearsOfService: user.yearsOfService || "Provincial Driver",
      medicalStatus: user.medicalStatus || "Annual Physical Passed",
      assignedVehicleId: null,
      assignedVehiclePlate: null,
      assignedVehicleModel: null,
      licenseFrontImageId: user.licenseFrontImageId,
      licenseFrontImageUrl: getEncryptedFileUrl(user.licenseFrontImageId, { scope: "driver_license" }),
      licenseBackImageId: user.licenseBackImageId,
      licenseBackImageUrl: getEncryptedFileUrl(user.licenseBackImageId, { scope: "driver_license" }),
      isActive: user.isActive && dutyStatus !== "on_leave",
      createdAt: user.createdAt,
    };

    // Construct realistic shift schedule items for the driver
    const isDriverOnLeave = dutyStatus === "on_leave";
    const statusText = isDriverOnLeave
      ? `On Leave: ${user.leavePurpose || "Official Leave"} (Return: ${formattedLeaveReturn || "TBD"})`
      : "PGSO Central Pool Ready Reserve & Standby";

    const schedule: DispatchScheduleItem[] = [
      {
        id: "sch-prev-1",
        driverId: user.id,
        driverName: user.fullName,
        vehiclePlate: "POOL",
        vehicleModel: "Standby Pool",
        tripRef: isDriverOnLeave ? "ON-LEAVE" : "STANDBY",
        destination: statusText,
        date: "2026-03-16",
        dayLabel: "MON • MAR 16",
        dayShort: "MON",
        startTime: "08:00",
        endTime: "17:00",
        status: isDriverOnLeave ? "on_leave" : "completed",
        notes: "Stationed at Provincial Motorpool Daet • Shift concluded.",
      },
      {
        id: "sch-prev-2",
        driverId: user.id,
        driverName: user.fullName,
        vehiclePlate: "POOL",
        vehicleModel: "Standby Pool",
        tripRef: isDriverOnLeave ? "ON-LEAVE" : "STANDBY",
        destination: statusText,
        date: "2026-03-17",
        dayLabel: "TUE • MAR 17",
        dayShort: "TUE",
        startTime: "08:00",
        endTime: "17:00",
        status: isDriverOnLeave ? "on_leave" : "completed",
        notes: "Stationed at Provincial Motorpool Daet • Shift concluded.",
      },
      {
        id: "sch-prev-3",
        driverId: user.id,
        driverName: user.fullName,
        vehiclePlate: "POOL",
        vehicleModel: "Standby Pool",
        tripRef: isDriverOnLeave ? "ON-LEAVE" : "STANDBY",
        destination: statusText,
        date: "2026-03-18",
        dayLabel: "WED • MAR 18",
        dayShort: "WED",
        startTime: "08:00",
        endTime: "17:00",
        status: isDriverOnLeave ? "on_leave" : "completed",
        notes: "Stationed at Provincial Motorpool Daet • Shift concluded.",
      },
      {
        id: "sch-prev-4",
        driverId: user.id,
        driverName: user.fullName,
        vehiclePlate: "POOL",
        vehicleModel: "Standby Pool",
        tripRef: isDriverOnLeave ? "ON-LEAVE" : "STANDBY",
        destination: statusText,
        date: "2026-03-19",
        dayLabel: "THU • MAR 19",
        dayShort: "THU",
        startTime: "08:00",
        endTime: "17:00",
        status: isDriverOnLeave ? "on_leave" : "completed",
        notes: "Stationed at Provincial Motorpool Daet • Shift concluded.",
      },
      {
        id: "sch-prev-5",
        driverId: user.id,
        driverName: user.fullName,
        vehiclePlate: "POOL",
        vehicleModel: "Standby Pool",
        tripRef: isDriverOnLeave ? "ON-LEAVE" : "STANDBY",
        destination: statusText,
        date: "2026-03-20",
        dayLabel: "FRI • MAR 20",
        dayShort: "FRI",
        startTime: "08:00",
        endTime: "17:00",
        status: isDriverOnLeave ? "on_leave" : "completed",
        notes: "Stationed at Provincial Motorpool Daet • Shift concluded.",
      },
      {
        id: "sch-1",
        driverId: user.id,
        driverName: user.fullName,
        vehiclePlate: "POOL",
        vehicleModel: "Standby Pool",
        tripRef: isDriverOnLeave ? "ON-LEAVE" : "STANDBY",
        destination: statusText,
        date: "2026-03-23",
        dayLabel: "MON • MAR 23",
        dayShort: "MON",
        startTime: "08:00",
        endTime: "17:00",
        status: isDriverOnLeave ? "on_leave" : "completed",
        notes: isDriverOnLeave
          ? `Driver is on leave (Return: ${formattedLeaveReturn || "TBD"}).`
          : "Stationed at Provincial Motorpool Daet • Shift completed.",
      },
      {
        id: "sch-2",
        driverId: user.id,
        driverName: user.fullName,
        vehiclePlate: "POOL",
        vehicleModel: "Standby Pool",
        tripRef: isDriverOnLeave ? "ON-LEAVE" : "STANDBY",
        destination: statusText,
        date: "2026-03-24",
        dayLabel: "TUE • MAR 24",
        dayShort: "TUE",
        startTime: "08:00",
        endTime: "17:00",
        status: isDriverOnLeave ? "on_leave" : "completed",
        notes: isDriverOnLeave
          ? `Driver is on leave (Return: ${formattedLeaveReturn || "TBD"}).`
          : "Stationed at Provincial Motorpool Daet • Shift completed.",
      },
      {
        id: "sch-3",
        driverId: user.id,
        driverName: user.fullName,
        vehiclePlate: "POOL",
        vehicleModel: "Standby Pool",
        tripRef: isDriverOnLeave ? "ON-LEAVE" : "STANDBY",
        destination: statusText,
        date: "2026-03-25",
        dayLabel: "WED • MAR 25",
        dayShort: "WED",
        startTime: "08:00",
        endTime: "17:00",
        status: isDriverOnLeave ? "on_leave" : "completed",
        notes: isDriverOnLeave
          ? `Driver is on leave (Return: ${formattedLeaveReturn || "TBD"}).`
          : "Stationed at Provincial Motorpool Daet • Shift completed.",
      },
      {
        id: "sch-4",
        driverId: user.id,
        driverName: user.fullName,
        vehiclePlate: "POOL",
        vehicleModel: "Standby Pool",
        tripRef: isDriverOnLeave ? "ON-LEAVE" : "STANDBY",
        destination: statusText,
        date: "2026-03-26",
        dayLabel: "THU • MAR 26",
        dayShort: "THU",
        startTime: "08:00",
        endTime: "17:00",
        status: isDriverOnLeave ? "on_leave" : "standby",
        notes: isDriverOnLeave
          ? `Driver is on leave (Return: ${formattedLeaveReturn || "TBD"}).`
          : "Stationed at Provincial Motorpool Daet • Available for trip ticket dispatch.",
      },
      {
        id: "sch-5",
        driverId: user.id,
        driverName: user.fullName,
        vehiclePlate: "POOL",
        vehicleModel: "Standby Pool",
        tripRef: isDriverOnLeave ? "ON-LEAVE" : "STANDBY-TODAY",
        destination: statusText,
        date: "2026-03-27",
        dayLabel: "FRI • MAR 27 (TODAY)",
        dayShort: "FRI",
        startTime: "08:00",
        endTime: "17:00",
        status: isDriverOnLeave ? "on_leave" : dutyStatus === "on_duty" ? "in_transit" : "standby",
        notes: isDriverOnLeave
          ? `On Leave: ${user.leavePurpose || "Official Leave"} (Return: ${formattedLeaveReturn || "TBD"})`
          : "Stationed at Provincial Motorpool Daet • Ready for dispatch assignment.",
        isToday: true,
      },
      {
        id: "sch-6",
        driverId: user.id,
        driverName: user.fullName,
        vehiclePlate: "OFF-DUTY",
        vehicleModel: "Rest Day",
        tripRef: "REST-DAY",
        destination: "Scheduled Rest Day",
        date: "2026-03-28",
        dayLabel: "SAT • MAR 28",
        dayShort: "SAT",
        startTime: "Full Day",
        endTime: "Full Day",
        status: "off_duty",
        notes: "Weekly regular off-duty rest day.",
      },
      {
        id: "sch-7",
        driverId: user.id,
        driverName: user.fullName,
        vehiclePlate: "STANDBY",
        vehicleModel: "Relief Pool",
        tripRef: "ON-CALL",
        destination: "Emergency On-Call Standby",
        date: "2026-03-29",
        dayLabel: "SUN • MAR 29",
        dayShort: "SUN",
        startTime: "On-Call",
        endTime: "On-Call",
        status: "standby",
        notes: "Designated emergency relief standby driver.",
      },
    ];

    // Construct Driver-specific timeline item
    const timelineItem: DriverScheduleTimelineItem = {
      driverId: user.id,
      driverName: user.fullName,
      driverEmployeeId: user.employeeId,
      licenseNo: user.licenseNo || "No License Recorded",
      licenseType: user.licenseType || "Codes 1, 2, 3",
      dutyStatus,
      leavePurpose: user.leavePurpose,
      leaveReturnDate: formattedLeaveReturn,
      hourlyAssignments: [],
      weeklyAssignments: {
        mon: {
          tripRef: isDriverOnLeave ? "ON-LEAVE" : "STANDBY",
          destination: statusText,
          status: isDriverOnLeave ? "on_leave" : "standby",
          isStandby: !isDriverOnLeave,
          isOnLeave: isDriverOnLeave,
        },
        tue: {
          tripRef: isDriverOnLeave ? "ON-LEAVE" : "STANDBY",
          destination: statusText,
          status: isDriverOnLeave ? "on_leave" : "standby",
          isStandby: !isDriverOnLeave,
          isOnLeave: isDriverOnLeave,
        },
        wed: {
          tripRef: isDriverOnLeave ? "ON-LEAVE" : "STANDBY",
          destination: statusText,
          status: isDriverOnLeave ? "on_leave" : "standby",
          isStandby: !isDriverOnLeave,
          isOnLeave: isDriverOnLeave,
        },
        thu: {
          tripRef: isDriverOnLeave ? "ON-LEAVE" : "STANDBY",
          destination: statusText,
          status: isDriverOnLeave ? "on_leave" : "standby",
          isStandby: !isDriverOnLeave,
          isOnLeave: isDriverOnLeave,
        },
        fri: {
          tripRef: isDriverOnLeave ? "ON-LEAVE" : "STANDBY",
          destination: statusText,
          status: isDriverOnLeave ? "on_leave" : "standby",
          isStandby: !isDriverOnLeave,
          isOnLeave: isDriverOnLeave,
          isToday: true,
        },
      },
    };

    // Driver-specific month overview
    const monthOverview: MonthOverviewDay[] = Array.from({ length: 31 }, (_, i) => {
      const dayNumber = i + 1;
      const isToday = dayNumber === 27;
      const dayOfWeek = (dayNumber - 1) % 7;
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

      return {
        dayNumber,
        tripCount: 0,
        activeDriversCount: dutyStatus === "on_duty" && !isWeekend ? 1 : 0,
        standbyDriversCount: dutyStatus === "standby" && !isWeekend ? 1 : 0,
        onLeaveDriversCount: isDriverOnLeave ? 1 : 0,
        isActiveToday: isToday,
        hasScheduled: false,
      };
    });

    return { driver: driverItem, schedule, timelineItem, monthOverview };
  } catch (error) {
    console.error("Failed to fetch driver profile:", error);
    return null;
  }
}

export async function createDriverAction(input: FormData | DriverFormData): Promise<{
  success: boolean;
  error?: string;
  driverId?: number;
}> {
  await connection();

  try {
    let licenseFrontImageId: number | null = null;
    let licenseBackImageId: number | null = null;
    let rawData: Record<string, unknown>;

    if (input instanceof FormData) {
      // 1. Process optional Driver License Front Image
      const frontImageFile = input.get("licenseFrontImage") as File | null;
      if (frontImageFile && frontImageFile.size > 0 && frontImageFile.name) {
        const buffer = Buffer.from(await frontImageFile.arrayBuffer());
        const record = await saveFile({
          buffer,
          originalFilename: frontImageFile.name,
          mimeType: frontImageFile.type || "image/jpeg",
          type: "images",
        });
        licenseFrontImageId = record.id;
      }

      // 2. Process optional Driver License Back Image
      const backImageFile = input.get("licenseBackImage") as File | null;
      if (backImageFile && backImageFile.size > 0 && backImageFile.name) {
        const buffer = Buffer.from(await backImageFile.arrayBuffer());
        const record = await saveFile({
          buffer,
          originalFilename: backImageFile.name,
          mimeType: backImageFile.type || "image/jpeg",
          type: "images",
        });
        licenseBackImageId = record.id;
      }

      const assignedVehicleVal = input.get("assignedVehicleId");
      rawData = {
        employeeId: String(input.get("employeeId") || "").trim(),
        fullName: String(input.get("fullName") || "").trim(),
        email: String(input.get("email") || "").trim().toLowerCase(),
        contactNumber: String(input.get("contactNumber") || "").trim(),
        capitolOffice: String(input.get("capitolOffice") || "Provincial General Services Office (PGSO)").trim(),
        position: String(input.get("position") || "Chauffeur / Driver").trim(),
        employmentType: String(input.get("employmentType") || "Regular / Plantilla").trim(),
        yearsOfService: String(input.get("yearsOfService") || "").trim(),
        assignedVehicleId: assignedVehicleVal ? Number(assignedVehicleVal) : null,
        medicalStatus: String(input.get("medicalStatus") || "Annual Physical Passed").trim(),
        licenseNo: String(input.get("licenseNo") || "").trim(),
        licenseType: String(input.get("licenseType") || "Codes 1, 2, 3").trim(),
        licenseExpiry: String(input.get("licenseExpiry") || "").trim(),
        dutyStatus: (input.get("dutyStatus") as "on_duty" | "standby" | "on_leave") || "standby",
        leavePurpose: String(input.get("leavePurpose") || "").trim() || undefined,
        leaveStartDate: String(input.get("leaveStartDate") || "").trim() || undefined,
        leaveReturnDate: String(input.get("leaveReturnDate") || "").trim() || undefined,
        licenseFrontImageId,
        licenseBackImageId,
      };
    } else {
      rawData = {
        ...input,
        employmentType: input.employmentType || "Regular / Plantilla",
        medicalStatus: input.medicalStatus || "Annual Physical Passed",
        dutyStatus: input.dutyStatus || "standby",
      };
    }

    const parseResult = driverSchema.safeParse(rawData);
    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Validation failed for driver credentials",
      };
    }

    const val = parseResult.data;

    // Check duplicate employee ID
    const existingEmp = await db.query.users.findFirst({
      where: (u, { eq }) => eq(u.employeeId, val.employeeId),
    });
    if (existingEmp) {
      return {
        success: false,
        error: `Employee ID "${val.employeeId}" is already registered.`,
      };
    }

    // Check duplicate email
    const existingEmail = await db.query.users.findFirst({
      where: (u, { eq }) => eq(u.email, val.email),
    });
    if (existingEmail) {
      return {
        success: false,
        error: `Official email address "${val.email}" is already registered.`,
      };
    }

    const passwordHash = await bcrypt.hash("password123", 10);

    const [insertResult] = await db.insert(schema.users).values({
      employeeId: val.employeeId,
      fullName: val.fullName,
      email: val.email,
      contactNumber: val.contactNumber,
      capitolOffice: val.capitolOffice,
      position: val.position,
      employmentType: val.employmentType,
      yearsOfService: val.yearsOfService || null,
      assignedVehicleId: val.assignedVehicleId || null,
      medicalStatus: val.medicalStatus,
      licenseNo: val.licenseNo,
      licenseType: val.licenseType,
      licenseExpiry: new Date(val.licenseExpiry),
      dutyStatus: val.dutyStatus,
      leavePurpose: val.dutyStatus === "on_leave" ? val.leavePurpose || null : null,
      leaveStartDate: val.dutyStatus === "on_leave" && val.leaveStartDate ? new Date(val.leaveStartDate) : null,
      leaveReturnDate: val.dutyStatus === "on_leave" && val.leaveReturnDate ? new Date(val.leaveReturnDate) : null,
      licenseFrontImageId: val.licenseFrontImageId || null,
      licenseBackImageId: val.licenseBackImageId || null,
      passwordHash,
      role: "driver",
      isActive: val.dutyStatus !== "on_leave",
    });

    const newId = (insertResult as unknown as { insertId: number }).insertId;

    revalidatePath("/drivers");
    revalidatePath("/dashboard");
    return { success: true, driverId: newId };
  } catch (error) {
    console.error("Failed to create driver:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Database error while registering driver.",
    };
  }
}

export async function updateDriverDutyStatusAction(
  data: UpdateDutyStatusData
): Promise<{ success: boolean; error?: string }> {
  await connection();

  const parseResult = updateDutyStatusSchema.safeParse(data);
  if (!parseResult.success) {
    return {
      success: false,
      error: parseResult.error.issues[0]?.message || "Invalid duty status parameters",
    };
  }

  const { driverId, dutyStatus, leavePurpose, leaveStartDate, leaveReturnDate } =
    parseResult.data;

  try {
    await db
      .update(schema.users)
      .set({
        dutyStatus,
        isActive: dutyStatus !== "on_leave",
        leavePurpose: dutyStatus === "on_leave" ? leavePurpose || null : null,
        leaveStartDate: dutyStatus === "on_leave" && leaveStartDate ? new Date(leaveStartDate) : null,
        leaveReturnDate: dutyStatus === "on_leave" && leaveReturnDate ? new Date(leaveReturnDate) : null,
      })
      .where(eq(schema.users.id, driverId));

    revalidatePath("/drivers");
    revalidatePath(`/drivers/${driverId}`);
    return { success: true };
  } catch (error) {
    console.error("Failed to update driver duty status:", error);
    return {
      success: false,
      error: "Database error while updating driver duty status.",
    };
  }
}

export async function toggleDriverDutyAction(
  id: number,
  newActiveState: boolean
): Promise<{ success: boolean; error?: string }> {
  await connection();

  try {
    const newStatus: DriverDutyStatus = newActiveState ? "on_duty" : "standby";
    await db
      .update(schema.users)
      .set({
        isActive: newActiveState,
        dutyStatus: newStatus,
        leavePurpose: null,
        leaveStartDate: null,
        leaveReturnDate: null,
      })
      .where(eq(schema.users.id, id));

    revalidatePath("/drivers");
    return { success: true };
  } catch (error) {
    console.error("Failed to toggle driver duty status:", error);
    return { success: false, error: "Could not update driver duty status." };
  }
}

/**
 * Returns comprehensive Fleet Dispatch Schedule items for Hours, Week, and Month matrix views
 * matching Screenshots 2, 3, and 4.
 */
export async function getDispatchScheduleAction(): Promise<{
  timelineItems: DriverScheduleTimelineItem[];
  monthOverview: MonthOverviewDay[];
}> {
  await connection();

  const drivers = await getDriversAction();

  // Create timeline rows mapping real registered drivers (no fake vehicle or trip assignments)
  const timelineItems: DriverScheduleTimelineItem[] = drivers.map((driver) => {
    const isOnLeave = driver.dutyStatus === "on_leave";
    const statusText = isOnLeave
      ? `On Leave: ${driver.leavePurpose || "Official Leave"} (Return: ${driver.leaveReturnDate || "TBD"})`
      : "Standby Pool • Available for Trip Ticket Dispatch";

    return {
      driverId: driver.id,
      driverName: driver.fullName,
      driverEmployeeId: driver.employeeId,
      licenseNo: driver.licenseNo || "No License Recorded",
      licenseType: driver.licenseType || "Codes 1, 2, 3",
      dutyStatus: driver.dutyStatus,
      leavePurpose: driver.leavePurpose,
      leaveReturnDate: driver.leaveReturnDate,
      hourlyAssignments: [],
      weeklyAssignments: {
        mon: {
          tripRef: isOnLeave ? "ON-LEAVE" : "STANDBY",
          destination: statusText,
          status: isOnLeave ? "on_leave" : "standby",
          isStandby: !isOnLeave,
          isOnLeave,
        },
        tue: {
          tripRef: isOnLeave ? "ON-LEAVE" : "STANDBY",
          destination: statusText,
          status: isOnLeave ? "on_leave" : "standby",
          isStandby: !isOnLeave,
          isOnLeave,
        },
        wed: {
          tripRef: isOnLeave ? "ON-LEAVE" : "STANDBY",
          destination: statusText,
          status: isOnLeave ? "on_leave" : "standby",
          isStandby: !isOnLeave,
          isOnLeave,
        },
        thu: {
          tripRef: isOnLeave ? "ON-LEAVE" : "STANDBY",
          destination: statusText,
          status: isOnLeave ? "on_leave" : "standby",
          isStandby: !isOnLeave,
          isOnLeave,
        },
        fri: {
          tripRef: isOnLeave ? "ON-LEAVE" : "STANDBY",
          destination: statusText,
          status: isOnLeave ? "on_leave" : "standby",
          isStandby: !isOnLeave,
          isOnLeave,
          isToday: true,
        },
      },
    };
  });

  const standbyCount = drivers.filter((d) => d.dutyStatus === "standby").length;
  const onLeaveCount = drivers.filter((d) => d.dutyStatus === "on_leave").length;
  const activeDutyCount = drivers.filter((d) => d.dutyStatus === "on_duty").length;

  // Month overview: clean calendar days without fake dispatches
  const monthOverview: MonthOverviewDay[] = Array.from({ length: 31 }, (_, i) => {
    const dayNumber = i + 1;
    const isToday = dayNumber === 27;

    return {
      dayNumber,
      tripCount: 0,
      activeDriversCount: activeDutyCount,
      standbyDriversCount: standbyCount,
      onLeaveDriversCount: onLeaveCount,
      isActiveToday: isToday,
      hasScheduled: false,
    };
  });

  return { timelineItems, monthOverview };
}
