"use server";

import { connection } from "next/server";
import { and, eq, inArray, or, desc } from "drizzle-orm";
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

function toLocalIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export async function getDriversAction(): Promise<DriverItem[]> {
  await connection();

  try {
    const [rawDrivers, activeTrips, allVehicles] = await Promise.all([
      db.query.users.findMany({
        where: (users, { eq }) => eq(users.role, "driver"),
        orderBy: (users, { desc }) => [desc(users.createdAt)],
      }),
      db
        .select({
          tt: schema.tripTickets,
          req: schema.tripRequests,
        })
        .from(schema.tripTickets)
        .leftJoin(
          schema.tripRequests,
          eq(schema.tripTickets.tripRequestId, schema.tripRequests.id)
        )
        .where(inArray(schema.tripTickets.status, ["in_transit", "scheduled"])),
      db.select().from(schema.vehicles),
    ]);

    const vehicleMap = new Map(allVehicles.map((v) => [v.id, v]));

    const today = new Date();
    const todayIso = toLocalIsoDate(today);

    const activeDriverIdsToday = new Set<number>();
    for (const row of activeTrips) {
      const depDate = row.tt.departureDateTime || row.req?.departureDate || row.tt.createdAt;
      const retDate = row.tt.returnDateTime || row.req?.returnDate || depDate;
      const depIso = depDate ? toLocalIsoDate(new Date(depDate)) : todayIso;
      const retIso = retDate ? toLocalIsoDate(new Date(retDate)) : depIso;
      const overlapsToday =
        row.tt.status === "in_transit" || (depIso <= todayIso && retIso >= todayIso);
      if (overlapsToday) {
        if (row.tt.driverId) activeDriverIdsToday.add(row.tt.driverId);
        if (row.tt.relayDriverId) activeDriverIdsToday.add(row.tt.relayDriverId);
      }
    }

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
          ? toLocalIsoDate(d.licenseExpiry)
          : String(d.licenseExpiry).split("T")[0]
        : null;

      const formattedLeaveStart = d.leaveStartDate
        ? d.leaveStartDate instanceof Date
          ? toLocalIsoDate(d.leaveStartDate)
          : String(d.leaveStartDate).split("T")[0]
        : null;

      const formattedLeaveReturn = d.leaveReturnDate
        ? d.leaveReturnDate instanceof Date
          ? toLocalIsoDate(d.leaveReturnDate)
          : String(d.leaveReturnDate).split("T")[0]
        : null;

      const baseDutyStatus: DriverDutyStatus = (d.dutyStatus as DriverDutyStatus) || "standby";
      const dutyStatus: DriverDutyStatus =
        baseDutyStatus === "on_leave"
          ? "on_leave"
          : activeDriverIdsToday.has(d.id)
            ? "on_duty"
            : baseDutyStatus;

      const assignedVeh = d.assignedVehicleId
        ? vehicleMap.get(d.assignedVehicleId) || null
        : null;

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
        assignedVehicleId: d.assignedVehicleId ?? null,
        assignedVehiclePlate: assignedVeh?.plateNo || null,
        assignedVehicleModel: assignedVeh ? `${assignedVeh.brand} ${assignedVeh.model}` : null,
        licenseFrontImageId: d.licenseFrontImageId,
        licenseFrontImageUrl: getEncryptedFileUrl(d.licenseFrontImageId, { scope: "driver_license" }),
        licenseBackImageId: d.licenseBackImageId,
        licenseBackImageUrl: getEncryptedFileUrl(d.licenseBackImageId, { scope: "driver_license" }),
        avatarUrl: getEncryptedFileUrl(d.avatarImageId, { scope: "user_avatar" }),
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

    const baseDutyStatus: DriverDutyStatus = (user.dutyStatus as DriverDutyStatus) || "standby";

    const assignedVeh = user.assignedVehicleId
      ? await db.query.vehicles.findFirst({
          where: (v, { eq }) => eq(v.id, user.assignedVehicleId as number),
        })
      : null;

    const todayIso = toLocalIsoDate(today);

    const [userTripRows, queuedReqRows] = await Promise.all([
      db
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
        .orderBy(desc(schema.tripTickets.createdAt)),
      db
        .select({
          req: schema.tripRequests,
          veh: schema.vehicles,
        })
        .from(schema.tripRequests)
        .leftJoin(schema.vehicles, eq(schema.tripRequests.requestedVehicleId, schema.vehicles.id))
        .where(
          and(
            eq(schema.tripRequests.requestedDriverId, user.id),
            inArray(schema.tripRequests.status, [
              "pending_office_head",
              "pending_executive",
              "pending_dispatch",
              "approved",
            ])
          )
        )
        .orderBy(desc(schema.tripRequests.departureDate)),
    ]);

    const hasActiveMissionToday = userTripRows.some(({ tt, req }) => {
      if (tt.status !== "in_transit" && tt.status !== "scheduled") return false;
      if (tt.status === "in_transit") return true;
      const depDate = tt.departureDateTime || req?.departureDate || tt.createdAt;
      const retDate = tt.returnDateTime || req?.returnDate || depDate;
      const depIso = depDate ? toLocalIsoDate(new Date(depDate)) : todayIso;
      const retIso = retDate ? toLocalIsoDate(new Date(retDate)) : depIso;
      return depIso <= todayIso && retIso >= todayIso;
    });

    const dutyStatus: DriverDutyStatus =
      baseDutyStatus === "on_leave"
        ? "on_leave"
        : hasActiveMissionToday
          ? "on_duty"
          : baseDutyStatus;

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
      assignedVehicleId: user.assignedVehicleId ?? null,
      assignedVehiclePlate: assignedVeh?.plateNo || null,
      assignedVehicleModel: assignedVeh ? `${assignedVeh.brand} ${assignedVeh.model}` : null,
      licenseFrontImageId: user.licenseFrontImageId,
      licenseFrontImageUrl: getEncryptedFileUrl(user.licenseFrontImageId, { scope: "driver_license" }),
      licenseBackImageId: user.licenseBackImageId,
      licenseBackImageUrl: getEncryptedFileUrl(user.licenseBackImageId, { scope: "driver_license" }),
      avatarUrl: getEncryptedFileUrl(user.avatarImageId, { scope: "user_avatar" }),
      isActive: user.isActive && dutyStatus !== "on_leave",
      createdAt: user.createdAt,
    };

    const isDriverOnLeave = dutyStatus === "on_leave";
    const statusText = isDriverOnLeave
      ? `On Leave: ${user.leavePurpose || "Official Leave"} (Return: ${formattedLeaveReturn || "TBD"})`
      : "PGSO Central Pool Ready Reserve & Standby";

    const schedule: DispatchScheduleItem[] = [];

    if (isDriverOnLeave) {
      schedule.push({
        id: `leave-${user.id}`,
        driverId: user.id,
        driverName: user.fullName,
        vehiclePlate: "N/A",
        vehicleModel: "Official Leave",
        tripRef: "ON-LEAVE",
        destination: user.leavePurpose ? `Official Leave: ${user.leavePurpose}` : "Official Leave",
        date: formattedLeaveStart || todayIso,
        endDate: formattedLeaveReturn || undefined,
        dayLabel: formattedLeaveStart && formattedLeaveReturn
          ? `${formattedLeaveStart} – ${formattedLeaveReturn}`
          : formattedLeaveReturn
            ? `Until ${formattedLeaveReturn}`
            : "Official Leave (Ongoing)",
        dayShort: "LEAVE",
        startTime: "All Day",
        endTime: "All Day",
        status: "on_leave",
        notes: `Driver authorized on official leave. Expected return: ${formattedLeaveReturn || "TBD"}.`,
      });
    }

    const linkedReqIds = new Set(
      userTripRows.map((r) => r.tt.tripRequestId).filter(Boolean)
    );

    userTripRows.forEach((row) => {
      if (
        row.tt.status === "cancelled_pre_issuance" ||
        row.tt.status === "voided_post_issuance"
      ) {
        return;
      }
      const depDate = row.tt.departureDateTime || row.req?.departureDate || row.tt.createdAt;
      const retDate = row.tt.returnDateTime || row.req?.returnDate || depDate;
      const depDateObj = depDate ? new Date(depDate) : new Date();
      const retDateObj = retDate ? new Date(retDate) : depDateObj;
      const dateStr = toLocalIsoDate(depDateObj);
      const endDateStr = toLocalIsoDate(retDateObj);
      const dayShort = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][depDateObj.getDay()];
      const monthShort = [
        "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
        "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
      ][depDateObj.getMonth()];
      const dayLabel =
        endDateStr > dateStr
          ? `${dayShort} • ${monthShort} ${depDateObj.getDate()} – ${endDateStr}`
          : `${dayShort} • ${monthShort} ${depDateObj.getDate()}`;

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
        endDate: endDateStr >= dateStr ? endDateStr : dateStr,
        dayLabel,
        dayShort,
        startTime,
        endTime,
        status,
        distanceKm: row.liq?.totalDistanceKm,
        isToday: todayIso >= dateStr && todayIso <= endDateStr,
        notes: row.tt.purpose || row.req?.purpose || undefined,
      });
    });

    queuedReqRows.forEach(({ req, veh }) => {
      if (linkedReqIds.has(req.id)) return;
      const depDateObj = req.departureDate ? new Date(req.departureDate) : new Date();
      const retDateObj = req.returnDate ? new Date(req.returnDate) : depDateObj;
      const dateStr = toLocalIsoDate(depDateObj);
      const endDateStr = toLocalIsoDate(retDateObj);
      const dayShort = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][depDateObj.getDay()];
      const monthShort = [
        "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
        "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
      ][depDateObj.getMonth()];
      schedule.push({
        id: `req-${req.id}`,
        driverId: user.id,
        driverName: user.fullName,
        vehiclePlate: veh?.plateNo || req.borrowedPlateNo || "Central Pool",
        vehicleModel: veh
          ? `${veh.brand} ${veh.model}`
          : req.borrowedModel || "Official Vehicle",
        tripRef: req.requestNumber,
        destination: req.destination,
        date: dateStr,
        endDate: endDateStr >= dateStr ? endDateStr : dateStr,
        dayLabel: `${dayShort} • ${monthShort} ${depDateObj.getDate()}`,
        dayShort,
        startTime: req.departureTime || "08:00",
        endTime: req.returnTime || "17:00",
        status: "scheduled",
        isToday: todayIso >= dateStr && todayIso <= endDateStr,
        notes: `Queued Request (${req.status.replace(/_/g, " ")}) • ${req.purpose}`,
      });
    });

    const activeTrips = userTripRows.filter(
      (r) => r.tt.status === "in_transit" || r.tt.status === "scheduled"
    );

    const hourlyAssignments: HourlyAssignment[] = activeTrips
      .filter((r) => {
        const dep = r.tt.departureDateTime || r.req?.departureDate || r.tt.createdAt;
        const ret = r.tt.returnDateTime || r.req?.returnDate || dep;
        const depIso = dep ? toLocalIsoDate(new Date(dep)) : todayIso;
        const retIso = ret ? toLocalIsoDate(new Date(ret)) : depIso;
        return r.tt.status === "in_transit" || (todayIso >= depIso && todayIso <= retIso);
      })
      .map((r, idx) => {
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

    const currDow = today.getDay();
    const diffToMonday = currDow === 0 ? -6 : 1 - currDow;
    const mondayDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + diffToMonday);

    const getDayAssignment = (dayOfWeekIdx: number) => {
      const targetDay = new Date(
        mondayDate.getFullYear(),
        mondayDate.getMonth(),
        mondayDate.getDate() + (dayOfWeekIdx - 1)
      );
      const targetIso = toLocalIsoDate(targetDay);
      const leaveCoversDay =
        isDriverOnLeave &&
        (!formattedLeaveReturn ||
          (targetIso <= formattedLeaveReturn &&
            (!formattedLeaveStart || targetIso >= formattedLeaveStart)));

      if (leaveCoversDay) {
        return {
          tripRef: "ON-LEAVE",
          destination: statusText,
          status: "on_leave" as const,
          isStandby: false,
          isOnLeave: true,
          isToday: targetIso === todayIso,
        };
      }

      const matchingTrip = schedule.find(
        (s) =>
          s.status !== "on_leave" &&
          s.status !== "off_duty" &&
          targetIso >= s.date &&
          targetIso <= (s.endDate || s.date)
      );

      if (matchingTrip) {
        return {
          tripRef: matchingTrip.tripRef,
          destination: matchingTrip.destination,
          status: matchingTrip.status,
          isStandby: false,
          isOnLeave: false,
          isToday: targetIso === todayIso,
        };
      }

      return {
        tripRef: "STANDBY",
        destination: statusText,
        status: "standby" as const,
        isStandby: true,
        isOnLeave: false,
        isToday: targetIso === todayIso,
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
        fri: getDayAssignment(5),
      },
    };

    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth();
    const daysInCurrentMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

    const monthOverview: MonthOverviewDay[] = Array.from({ length: daysInCurrentMonth }, (_, i) => {
      const dayNumber = i + 1;
      const cellIso = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-${String(dayNumber).padStart(2, "0")}`;
      const isToday = cellIso === todayIso;
      const dayTrips = schedule.filter(
        (s) =>
          s.status !== "on_leave" &&
          s.status !== "off_duty" &&
          cellIso >= s.date &&
          cellIso <= (s.endDate || s.date)
      );

      return {
        dayNumber,
        tripCount: dayTrips.length,
        activeDriversCount: dayTrips.length > 0 ? 1 : 0,
        standbyDriversCount: dayTrips.length === 0 && !isDriverOnLeave ? 1 : 0,
        onLeaveDriversCount: isDriverOnLeave ? 1 : 0,
        isActiveToday: isToday,
        hasScheduled: dayTrips.length > 0,
        missions: dayTrips.map((s) => ({
          tripRef: s.tripRef,
          office: "Provincial Pool",
          destination: s.destination,
          driverName: user.fullName,
          vehicle: `${s.vehicleModel} (${s.vehiclePlate})`,
          timeSlot: `${s.startTime} – ${s.endTime}`,
          status:
            s.status === "in_transit"
              ? "in_transit"
              : s.status === "completed"
                ? "completed"
                : "scheduled",
        })),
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
