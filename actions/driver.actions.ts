"use server";

import { connection } from "next/server";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { eq, or, desc } from "drizzle-orm";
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
  HourlyAssignment,
  DayMissionDetail,
} from "@/types/driver.types";
import { saveFile } from "@/lib/file-storage";
import { getEncryptedFileUrl } from "@/lib/file-security";

export async function getDriversAction(): Promise<DriverItem[]> {
  await connection();

  try {
    const rawDrivers = await db.query.users.findMany({
      where: (users, { eq }) => eq(users.role, "driver"),
      orderBy: (users, { desc }) => [desc(users.createdAt)],
    });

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

export async function getDriverByEmployeeIdAction(
  employeeIdOrId: string | number
): Promise<{
  driver: DriverItem;
  schedule: DispatchScheduleItem[];
  timelineItem: DriverScheduleTimelineItem;
  monthOverview: MonthOverviewDay[];
} | null> {
  await connection();

  try {
    const rawInput = String(employeeIdOrId).trim();

    // 1. Primary lookup by employeeId (e.g. "DRV-TEST-1329", "PGSO-DRV-009")
    let user = await db.query.users.findFirst({
      where: (u, { and, eq }) => and(eq(u.role, "driver"), eq(u.employeeId, rawInput)),
    });

    // 2. Fallback to numeric ID if not found and input is numeric
    if (!user && !isNaN(Number(rawInput)) && !rawInput.includes("-")) {
      user = await db.query.users.findFirst({
        where: (u, { and, eq }) => and(eq(u.role, "driver"), eq(u.id, Number(rawInput))),
      });
    }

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

    // Query real driver trips and missions from the database
    const userTripRows = await db
      .select({
        tt: schema.tripTickets,
        req: schema.tripRequests,
        veh: schema.vehicles,
        liq: schema.tripLiquidations,
      })
      .from(schema.tripTickets)
      .leftJoin(schema.tripRequests, eq(schema.tripTickets.tripRequestId, schema.tripRequests.id))
      .leftJoin(schema.vehicles, eq(schema.tripTickets.vehicleId, schema.vehicles.id))
      .leftJoin(schema.tripLiquidations, eq(schema.tripLiquidations.tripTicketId, schema.tripTickets.id))
      .where(or(eq(schema.tripTickets.driverId, user.id), eq(schema.tripTickets.relayDriverId, user.id)))
      .orderBy(desc(schema.tripTickets.createdAt));

    // Real driver schedule records
    const schedule: DispatchScheduleItem[] = [];

    if (isDriverOnLeave && formattedLeaveReturn) {
      schedule.push({
        id: `leave-${user.id}`,
        driverId: user.id,
        driverName: user.fullName,
        vehiclePlate: "N/A",
        vehicleModel: "Official Leave",
        tripRef: "ON-LEAVE",
        destination: user.leavePurpose ? `Official Leave: ${user.leavePurpose}` : "Official Leave",
        date: formattedLeaveStart || formattedLeaveReturn,
        dayLabel: formattedLeaveStart
          ? `${formattedLeaveStart} – ${formattedLeaveReturn}`
          : `Until ${formattedLeaveReturn}`,
        dayShort: "LEAVE",
        startTime: "All Day",
        endTime: "All Day",
        status: "on_leave",
        notes: `Driver authorized on official leave. Expected return: ${formattedLeaveReturn}.`,
      });
    }

    userTripRows.forEach((row) => {
      const depDate = row.tt.departureDateTime || row.req?.departureDate || row.tt.createdAt;
      const depDateObj = depDate ? new Date(depDate) : new Date();
      const dateStr = depDateObj.toISOString().split("T")[0];
      const dayShort = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][depDateObj.getDay()];
      const monthShort = [
        "JAN",
        "FEB",
        "MAR",
        "APR",
        "MAY",
        "JUN",
        "JUL",
        "AUG",
        "SEP",
        "OCT",
        "NOV",
        "DEC",
      ][depDateObj.getMonth()];
      const dayLabel = `${dayShort} • ${monthShort} ${depDateObj.getDate()}`;

      const startTime = row.tt.departureDateTime
        ? new Date(row.tt.departureDateTime).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })
        : row.req?.departureTime || "08:00";
      const endTime = row.tt.returnDateTime
        ? new Date(row.tt.returnDateTime).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })
        : row.req?.returnTime || "17:00";

      let status: "completed" | "in_transit" | "scheduled" | "standby" | "on_leave" = "scheduled";
      if (row.tt.status === "in_transit") {
        status = "in_transit";
      } else if (
        row.tt.status === "completed_awaiting_liquidation" ||
        row.tt.status === "liquidated_closed"
      ) {
        status = "completed";
      }

      schedule.push({
        id: `trip-${row.tt.id}`,
        driverId: user.id,
        driverName: user.fullName,
        vehiclePlate: row.veh?.plateNo || row.req?.borrowedPlateNo || "Central Pool",
        vehicleModel: row.veh
          ? `${row.veh.brand} ${row.veh.model}`
          : row.req?.borrowedModel || "Official Vehicle",
        tripRef: row.tt.tripTicketNumber,
        destination: row.tt.destination,
        date: dateStr,
        dayLabel,
        dayShort,
        startTime,
        endTime,
        status,
        distanceKm: row.liq?.totalDistanceKm,
        isToday:
          depDateObj.getFullYear() === 2026 &&
          depDateObj.getMonth() === 9 &&
          depDateObj.getDate() === 17,
        notes: row.tt.purpose || row.req?.purpose || undefined,
      });
    });

    // Real Driver-specific hourly assignments
    const activeTrips = userTripRows.filter(
      (r) => r.tt.status === "in_transit" || r.tt.status === "scheduled"
    );

    const hourlyAssignments: HourlyAssignment[] = activeTrips.map((r, idx) => {
      const depTime = r.tt.departureDateTime ? new Date(r.tt.departureDateTime) : null;
      const retTime = r.tt.returnDateTime ? new Date(r.tt.returnDateTime) : null;
      const startHour = depTime ? depTime.getHours() : 8;
      const endHour = retTime ? retTime.getHours() : 17;
      const color = r.tt.status === "in_transit" ? "green" : idx % 2 === 0 ? "blue" : "amber";
      return {
        tripRef: r.tt.tripTicketNumber,
        title: `${r.tt.destination} • ${r.veh ? r.veh.model : "Vehicle"} ${r.veh?.plateNo || ""}`,
        startHour: Math.max(0, Math.min(23, startHour)),
        endHour: Math.max(startHour + 1, Math.min(24, endHour)),
        durationHours: Math.max(1, endHour - startHour),
        color,
      };
    });

    // Real Driver-specific weekly assignments
    const getDayAssignment = (dayOfWeekIdx: number) => {
      if (isDriverOnLeave) {
        return {
          tripRef: "ON-LEAVE",
          destination: statusText,
          status: "on_leave" as const,
          isStandby: false,
          isOnLeave: true,
        };
      }
      const matchingTrip = userTripRows.find((r) => {
        const depDate = r.tt.departureDateTime || r.req?.departureDate || r.tt.createdAt;
        if (!depDate) return false;
        return new Date(depDate).getDay() === dayOfWeekIdx;
      });

      if (matchingTrip) {
        const status =
          matchingTrip.tt.status === "in_transit"
            ? ("in_transit" as const)
            : matchingTrip.tt.status === "completed_awaiting_liquidation" ||
              matchingTrip.tt.status === "liquidated_closed"
            ? ("completed" as const)
            : ("scheduled" as const);
        return {
          tripRef: matchingTrip.tt.tripTicketNumber,
          destination: matchingTrip.tt.destination,
          status,
          isStandby: false,
          isOnLeave: false,
        };
      }

      return {
        tripRef: "STANDBY",
        destination: statusText,
        status: "standby" as const,
        isStandby: true,
        isOnLeave: false,
      };
    };

    const timelineItem: DriverScheduleTimelineItem = {
      driverId: user.id,
      driverName: user.fullName,
      driverEmployeeId: user.employeeId,
      licenseNo: user.licenseNo || "No License Recorded",
      licenseType: user.licenseType || "Codes 1, 2, 3",
      dutyStatus,
      leavePurpose: user.leavePurpose,
      leaveReturnDate: formattedLeaveReturn,
      hourlyAssignments,
      weeklyAssignments: {
        mon: getDayAssignment(1),
        tue: getDayAssignment(2),
        wed: getDayAssignment(3),
        thu: getDayAssignment(4),
        fri: { ...getDayAssignment(5), isToday: true },
      },
    };

    // Driver-specific month overview from real database records
    const monthOverview: MonthOverviewDay[] = Array.from({ length: 31 }, (_, i) => {
      const dayNumber = i + 1;
      const isToday = dayNumber === 17;
      const dayTrips = userTripRows.filter((r) => {
        const depDate = r.tt.departureDateTime || r.req?.departureDate || r.tt.createdAt;
        if (!depDate) return false;
        const d = new Date(depDate);
        return d.getFullYear() === 2026 && d.getMonth() === 9 && d.getDate() === dayNumber;
      });

      return {
        dayNumber,
        tripCount: dayTrips.length,
        activeDriversCount: dayTrips.length > 0 ? 1 : 0,
        standbyDriversCount: dayTrips.length === 0 && !isDriverOnLeave ? 1 : 0,
        onLeaveDriversCount: isDriverOnLeave ? 1 : 0,
        isActiveToday: isToday,
        hasScheduled: dayTrips.length > 0,
        missions: dayTrips.map((r) => {
          const startStr = r.tt.departureDateTime
            ? new Date(r.tt.departureDateTime).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })
            : "08:00 AM";
          const endStr = r.tt.returnDateTime
            ? new Date(r.tt.returnDateTime).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })
            : "05:00 PM";
          const status =
            r.tt.status === "in_transit"
              ? ("in_transit" as const)
              : r.tt.status === "completed_awaiting_liquidation" ||
                r.tt.status === "liquidated_closed"
              ? ("completed" as const)
              : ("scheduled" as const);
          return {
            tripRef: r.tt.tripTicketNumber,
            office: r.req?.requestingOffice || "Provincial Pool",
            destination: r.tt.destination,
            driverName: user.fullName,
            vehicle: r.veh
              ? `${r.veh.brand} ${r.veh.model} (${r.veh.plateNo})`
              : "Official Vehicle",
            timeSlot: `${startStr} – ${endStr}`,
            status,
          };
        }),
      };
    });

    return { driver: driverItem, schedule, timelineItem, monthOverview };
  } catch (error) {
    console.error("Failed to fetch driver profile:", error);
    return null;
  }
}

export const getDriverByIdAction = getDriverByEmployeeIdAction;

export async function createDriverAction(input: FormData | DriverFormData): Promise<{
  success: boolean;
  error?: string;
  fieldError?: { field: keyof DriverFormData; message: string };
  driverId?: number;
  employeeId?: string;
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
      const issue = parseResult.error.issues[0];
      return {
        success: false,
        error: issue?.message || "Validation failed for driver credentials",
        fieldError: issue?.path?.[0]
          ? { field: issue.path[0] as keyof DriverFormData, message: issue.message }
          : undefined,
      };
    }

    const val = parseResult.data;

    // Auto-generate Employee ID ([OFFICE]-DRV-000N) when omitted
    const officeCode =
      (val.capitolOffice.match(/\(([^)]+)\)/)?.[1] || val.capitolOffice.slice(0, 6))
        .replace(/[^A-Za-z0-9]/g, "")
        .toUpperCase() || "PGSO";

    let finalEmployeeId = (val.employeeId || "").trim().toUpperCase();
    if (!finalEmployeeId) {
      const existingDriversInOffice = await db.query.users.findMany({
        where: (u, { and, eq }) =>
          and(eq(u.role, "driver"), eq(u.capitolOffice, val.capitolOffice)),
        columns: { id: true },
      });
      let seq = existingDriversInOffice.length + 1;
      finalEmployeeId = `${officeCode}-DRV-${String(seq).padStart(4, "0")}`;

      while (
        await db.query.users.findFirst({
          where: (u, { eq }) => eq(u.employeeId, finalEmployeeId),
          columns: { id: true },
        })
      ) {
        seq += 1;
        finalEmployeeId = `${officeCode}-DRV-${String(seq).padStart(4, "0")}`;
      }
    } else {
      const existingEmp = await db.query.users.findFirst({
        where: (u, { eq }) => eq(u.employeeId, finalEmployeeId),
      });
      if (existingEmp) {
        return {
          success: false,
          error: `Employee ID "${finalEmployeeId}" is already registered.`,
        };
      }
    }

    // Check duplicate email
    const existingEmail = await db.query.users.findFirst({
      where: (u, { eq }) => eq(u.email, val.email),
    });
    if (existingEmail) {
      return {
        success: false,
        error: `Official email address "${val.email}" is already registered.`,
        fieldError: {
          field: "email",
          message: "An account with this official email already exists.",
        },
      };
    }

    const passwordHash = await bcrypt.hash("password123", 10);

    const matchedOffice = await db.query.offices.findFirst({
      where: (o, { eq }) => eq(o.officeName, val.capitolOffice),
      columns: { id: true },
    });

    const [insertResult] = await db.insert(schema.users).values({
      employeeId: finalEmployeeId,
      fullName: val.fullName,
      email: val.email,
      contactNumber: val.contactNumber,
      officeId: matchedOffice?.id ?? null,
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
      isDriver: true,
      isActive: val.dutyStatus !== "on_leave",
    });

    const newId = (insertResult as unknown as { insertId: number }).insertId;

    revalidatePath("/drivers");
    revalidatePath("/offices");
    revalidatePath("/users");
    revalidatePath("/dashboard");
    return { success: true, driverId: newId, employeeId: finalEmployeeId };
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

    const updatedUser = await db.query.users.findFirst({
      where: (u, { eq }) => eq(u.id, driverId),
      columns: { employeeId: true },
    });

    revalidatePath("/drivers");
    revalidatePath(`/drivers/${driverId}`);
    if (updatedUser?.employeeId) {
      revalidatePath(`/drivers/${encodeURIComponent(updatedUser.employeeId)}`);
    }
    return { success: true };
  } catch (error) {
    console.error("Failed to update driver duty status:", error);
    return {
      success: false,
      error: "Database error while updating driver duty status.",
    };
  }
}

const toggleDriverDutySchema = z.object({
  id: z.number().int().positive({ message: "Invalid driver ID" }),
  newActiveState: z.boolean(),
});

export async function toggleDriverDutyAction(
  id: number,
  newActiveState: boolean
): Promise<{ success: boolean; error?: string }> {
  await connection();

  const parseResult = toggleDriverDutySchema.safeParse({ id, newActiveState });
  if (!parseResult.success) {
    return {
      success: false,
      error: parseResult.error.issues[0]?.message || "Invalid driver duty parameters",
    };
  }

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
export async function getDispatchScheduleAction(dateStr?: string): Promise<{
  timelineItems: DriverScheduleTimelineItem[];
  monthOverview: MonthOverviewDay[];
  selectedDate: string;
}> {
  await connection();

  const drivers = await getDriversAction();
  const targetDate = dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
    ? dateStr
    : "2026-10-17";

  // Query all trip tickets and dispatches from the database
  const allTtRows = await db
    .select({
      tt: schema.tripTickets,
      req: schema.tripRequests,
      veh: schema.vehicles,
      drv: schema.users,
    })
    .from(schema.tripTickets)
    .leftJoin(schema.tripRequests, eq(schema.tripTickets.tripRequestId, schema.tripRequests.id))
    .leftJoin(schema.vehicles, eq(schema.tripTickets.vehicleId, schema.vehicles.id))
    .leftJoin(schema.users, eq(schema.tripTickets.driverId, schema.users.id))
    .orderBy(desc(schema.tripTickets.createdAt));

  // Create timeline rows mapping real registered drivers with actual database assignments
  const timelineItems: DriverScheduleTimelineItem[] = drivers.map((driver) => {
    // Check if on leave on targetDate
    const isLeaveActive = driver.leaveReturnDate
      ? targetDate <= driver.leaveReturnDate && (!driver.leaveStartDate || targetDate >= driver.leaveStartDate)
      : driver.dutyStatus === "on_leave";

    const driverTrips = allTtRows.filter(
      (r) => r.tt.driverId === driver.id || r.tt.relayDriverId === driver.id
    );

    // Active trips matching targetDate
    const tripsOnDate = driverTrips.filter((r) => {
      // If dateStr was NOT passed or matches baseline 2026-10-17, retain activeTrips behavior
      if (!dateStr || dateStr === "2026-10-17") {
        return r.tt.status === "in_transit" || r.tt.status === "scheduled";
      }

      const depDate = r.tt.departureDateTime || r.req?.departureDate || r.tt.createdAt;
      if (!depDate) return false;
      const dStr = depDate instanceof Date ? depDate.toISOString().split("T")[0] : String(depDate).split("T")[0];

      const retDate = r.tt.returnDateTime || r.req?.returnDate || depDate;
      const retStr = retDate instanceof Date ? retDate.toISOString().split("T")[0] : String(retDate).split("T")[0];

      return targetDate >= dStr && targetDate <= retStr;
    });

    const hourlyAssignments: HourlyAssignment[] = tripsOnDate.map((r, idx) => {
      const depTime = r.tt.departureDateTime ? new Date(r.tt.departureDateTime) : null;
      const retTime = r.tt.returnDateTime ? new Date(r.tt.returnDateTime) : null;
      const startHour = depTime ? depTime.getHours() : 8;
      const endHour = retTime ? retTime.getHours() : 17;
      const color = r.tt.status === "in_transit" ? "green" : idx % 2 === 0 ? "blue" : "amber";
      return {
        tripRef: r.tt.tripTicketNumber,
        title: `${r.tt.destination} • ${r.veh ? r.veh.model : "Vehicle"} ${r.veh?.plateNo || ""}`,
        startHour: Math.max(0, Math.min(23, startHour)),
        endHour: Math.max(startHour + 1, Math.min(24, endHour)),
        durationHours: Math.max(1, endHour - startHour),
        color,
      };
    });

    const effectiveDutyStatus: DriverDutyStatus = isLeaveActive
      ? "on_leave"
      : tripsOnDate.length > 0
      ? "on_duty"
      : "standby";

    const statusText = isLeaveActive
      ? `On Leave: ${driver.leavePurpose || "Official Leave"} (Return: ${driver.leaveReturnDate || "TBD"})`
      : "Standby Pool • Available for Trip Ticket Dispatch";

    const getDayAssignment = (dayOfWeekIdx: number) => {
      if (isLeaveActive) {
        return {
          tripRef: "ON-LEAVE",
          destination: statusText,
          status: "on_leave" as const,
          isStandby: false,
          isOnLeave: true,
        };
      }
      const matchingTrip = driverTrips.find((r) => {
        const depDate = r.tt.departureDateTime || r.req?.departureDate || r.tt.createdAt;
        if (!depDate) return false;
        return new Date(depDate).getDay() === dayOfWeekIdx;
      });

      if (matchingTrip) {
        const status =
          matchingTrip.tt.status === "in_transit"
            ? ("in_transit" as const)
            : matchingTrip.tt.status === "completed_awaiting_liquidation" ||
              matchingTrip.tt.status === "liquidated_closed"
            ? ("completed" as const)
            : ("scheduled" as const);
        return {
          tripRef: matchingTrip.tt.tripTicketNumber,
          destination: matchingTrip.tt.destination,
          status,
          isStandby: false,
          isOnLeave: false,
        };
      }

      return {
        tripRef: "STANDBY",
        destination: statusText,
        status: "standby" as const,
        isStandby: true,
        isOnLeave: false,
      };
    };

    return {
      driverId: driver.id,
      driverName: driver.fullName,
      driverEmployeeId: driver.employeeId,
      licenseNo: driver.licenseNo || "No License Recorded",
      licenseType: driver.licenseType || "Codes 1, 2, 3",
      dutyStatus: effectiveDutyStatus,
      leavePurpose: driver.leavePurpose,
      leaveReturnDate: driver.leaveReturnDate,
      hourlyAssignments,
      weeklyAssignments: {
        mon: getDayAssignment(1),
        tue: getDayAssignment(2),
        wed: getDayAssignment(3),
        thu: getDayAssignment(4),
        fri: { ...getDayAssignment(5), isToday: true },
      },
    };
  });

  const standbyCount = drivers.filter((d) => d.dutyStatus === "standby").length;
  const onLeaveCount = drivers.filter((d) => d.dutyStatus === "on_leave").length;
  const activeDutyCount = drivers.filter((d) => d.dutyStatus === "on_duty").length;

  const standbyRoster = drivers
    .filter((d) => d.dutyStatus === "standby")
    .map((d) => ({
      name: d.fullName,
      id: d.employeeId,
      license: d.licenseType || d.licenseNo || "Commercial Driver",
    }));

  // Month overview: real calendar days with actual provincial dispatches from database
  const monthOverview: MonthOverviewDay[] = Array.from({ length: 31 }, (_, i) => {
    const dayNumber = i + 1;
    const isToday = dayNumber === 17;

    const dayTrips = allTtRows.filter((r) => {
      const depDate = r.tt.departureDateTime || r.req?.departureDate || r.tt.createdAt;
      if (!depDate) return false;
      const d = new Date(depDate);
      return d.getFullYear() === 2026 && d.getMonth() === 9 && d.getDate() === dayNumber;
    });

    const missions: DayMissionDetail[] = dayTrips.map((r) => {
      const startStr = r.tt.departureDateTime
        ? new Date(r.tt.departureDateTime).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })
        : "08:00 AM";
      const endStr = r.tt.returnDateTime
        ? new Date(r.tt.returnDateTime).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })
        : "05:00 PM";
      const status: "in_transit" | "completed" | "scheduled" =
        r.tt.status === "in_transit"
          ? "in_transit"
          : r.tt.status === "completed_awaiting_liquidation" ||
            r.tt.status === "liquidated_closed"
          ? "completed"
          : "scheduled";

      return {
        tripRef: r.tt.tripTicketNumber,
        office: r.req?.requestingOffice || "Provincial Central Pool",
        destination: r.tt.destination,
        driverName: r.drv?.fullName || r.req?.borrowedDriverName || "Designated Chauffeur",
        vehicle: r.veh
          ? `${r.veh.brand} ${r.veh.model} (${r.veh.plateNo})`
          : r.req?.borrowedPlateNo || "Official Vehicle",
        timeSlot: `${startStr} – ${endStr}`,
        status,
      };
    });

    return {
      dayNumber,
      tripCount: missions.length,
      activeDriversCount: activeDutyCount,
      standbyDriversCount: standbyCount,
      onLeaveDriversCount: onLeaveCount,
      isActiveToday: isToday,
      hasScheduled: missions.length > 0,
      missions,
      standbyDrivers: standbyRoster,
    };
  });

  return { timelineItems, monthOverview, selectedDate: targetDate };
}
