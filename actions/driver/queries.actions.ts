"use server";

import { connection } from "next/server";
import { eq, or, desc } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getEncryptedFileUrl } from "@/lib/file-security";
import type {
  DispatchScheduleItem,
  DriverDutyStatus,
  DriverItem,
  DriverScheduleTimelineItem,
  HourlyAssignment,
  MonthOverviewDay,
} from "@/types/driver.types";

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

    let user = await db.query.users.findFirst({
      where: (u, { and, eq }) => and(eq(u.role, "driver"), eq(u.employeeId, rawInput)),
    });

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

    const isDriverOnLeave = dutyStatus === "on_leave";
    const statusText = isDriverOnLeave
      ? `On Leave: ${user.leavePurpose || "Official Leave"} (Return: ${formattedLeaveReturn || "TBD"})`
      : "PGSO Central Pool Ready Reserve & Standby";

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
        "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
        "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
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

export async function getDriverByIdAction(employeeIdOrId: string | number) {
  return getDriverByEmployeeIdAction(employeeIdOrId);
}
