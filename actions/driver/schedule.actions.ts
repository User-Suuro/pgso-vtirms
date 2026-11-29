"use server";

import { connection } from "next/server";
import { eq, desc, inArray } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import type {
  DayMissionDetail,
  DriverDutyStatus,
  DriverScheduleTimelineItem,
  HourlyAssignment,
  MonthOverviewDay,
} from "@/types/driver.types";
import { getDriversAction } from "./queries.actions";

function toLocalIsoDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function toLocalIsoDateFromAny(val: Date | string | null | undefined): string {
  if (!val) return "";
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? "" : toLocalIsoDate(val);
  }
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? str.split("T")[0] : toLocalIsoDate(parsed);
}

function parseClockHour(
  dt: Date | string | null | undefined,
  timeStr: string | null | undefined,
  fallbackHour: number
): number {
  if (dt) {
    const parsed = new Date(dt);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.getHours();
    }
  }
  if (timeStr) {
    const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?/i);
    if (match) {
      let hr = parseInt(match[1], 10);
      const meridiem = match[3]?.toUpperCase();
      if (meridiem === "PM" && hr < 12) hr += 12;
      if (meridiem === "AM" && hr === 12) hr = 0;
      if (hr >= 0 && hr <= 23) return hr;
    }
  }
  return fallbackHour;
}

function formatClockLabel(
  dt: Date | string | null | undefined,
  timeStr: string | null | undefined,
  fallback: string
): string {
  if (dt) {
    const parsed = new Date(dt);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    }
  }
  return timeStr?.trim() || fallback;
}

/**
 * Returns comprehensive Fleet Dispatch Schedule items for Hours, Week, and Month matrix views.
 */
export async function getDispatchScheduleAction(dateStr?: string): Promise<{
  timelineItems: DriverScheduleTimelineItem[];
  monthOverview: MonthOverviewDay[];
  selectedDate: string;
}> {
  await connection();

  const drivers = await getDriversAction();
  const todayIso = toLocalIsoDate(new Date());
  const targetDate =
    dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : todayIso;

  const baseDate = new Date(`${targetDate}T12:00:00`);
  const dayOfWeek = baseDate.getDay(); // 0=Sun..6=Sat
  const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const weekMonday = new Date(baseDate);
  weekMonday.setDate(baseDate.getDate() + diffToMon);

  const weekDates = Array.from({ length: 5 }, (_, idx) => {
    const d = new Date(weekMonday);
    d.setDate(weekMonday.getDate() + idx);
    return toLocalIsoDate(d);
  });

  const [allTtRows, queuedReqRows] = await Promise.all([
    db
      .select({
        tt: schema.tripTickets,
        req: schema.tripRequests,
        veh: schema.vehicles,
        drv: schema.users,
      })
      .from(schema.tripTickets)
      .leftJoin(
        schema.tripRequests,
        eq(schema.tripTickets.tripRequestId, schema.tripRequests.id)
      )
      .leftJoin(schema.vehicles, eq(schema.tripTickets.vehicleId, schema.vehicles.id))
      .leftJoin(schema.users, eq(schema.tripTickets.driverId, schema.users.id))
      .orderBy(desc(schema.tripTickets.createdAt)),

    db
      .select({
        req: schema.tripRequests,
        veh: schema.vehicles,
        drv: schema.users,
      })
      .from(schema.tripRequests)
      .leftJoin(
        schema.vehicles,
        eq(schema.tripRequests.requestedVehicleId, schema.vehicles.id)
      )
      .leftJoin(
        schema.users,
        eq(schema.tripRequests.requestedDriverId, schema.users.id)
      )
      .where(
        inArray(schema.tripRequests.status, [
          "pending_office_head",
          "pending_executive",
          "pending_dispatch",
          "approved",
        ])
      )
      .orderBy(desc(schema.tripRequests.createdAt)),
  ]);

  const ticketRequestIds = new Set(
    allTtRows
      .map((r) => r.tt.tripRequestId)
      .filter((id): id is number => typeof id === "number")
  );

  interface NormalizedTripEntry {
    tripRef: string;
    driverId: number | null;
    relayDriverId: number | null;
    startIso: string;
    endIso: string;
    startHour: number;
    endHour: number;
    timeSlot: string;
    destination: string;
    office: string;
    driverName: string;
    vehicleFull: string;
    vehicleShort: string;
    status: "in_transit" | "completed" | "scheduled";
  }

  const normalizedEntries: NormalizedTripEntry[] = [];

  for (const r of allTtRows) {
    if (
      r.tt.status === "cancelled_pre_issuance" ||
      r.tt.status === "voided_post_issuance"
    ) {
      continue;
    }
    const startIso = toLocalIsoDateFromAny(
      r.tt.departureDateTime || r.req?.departureDate || r.tt.createdAt
    );
    if (!startIso) continue;
    const endIso =
      toLocalIsoDateFromAny(
        r.tt.returnDateTime ||
          r.req?.returnDate ||
          r.tt.departureDateTime ||
          r.req?.departureDate ||
          r.tt.createdAt
      ) || startIso;

    const startHour = parseClockHour(
      r.tt.departureDateTime,
      r.req?.departureTime,
      8
    );
    const endHour = parseClockHour(r.tt.returnDateTime, r.req?.returnTime, 17);
    const status: NormalizedTripEntry["status"] =
      r.tt.status === "in_transit"
        ? "in_transit"
        : r.tt.status === "completed_awaiting_liquidation" ||
          r.tt.status === "liquidated_closed"
        ? "completed"
        : "scheduled";

    normalizedEntries.push({
      tripRef: r.tt.tripTicketNumber,
      driverId: r.tt.driverId,
      relayDriverId: r.tt.relayDriverId,
      startIso,
      endIso: endIso >= startIso ? endIso : startIso,
      startHour,
      endHour,
      timeSlot: `${formatClockLabel(
        r.tt.departureDateTime,
        r.req?.departureTime,
        "08:00 AM"
      )} – ${formatClockLabel(
        r.tt.returnDateTime,
        r.req?.returnTime,
        "05:00 PM"
      )}`,
      destination: r.tt.destination,
      office: r.req?.requestingOffice || "Provincial Central Pool",
      driverName:
        r.drv?.fullName || r.req?.borrowedDriverName || "Designated Chauffeur",
      vehicleFull: r.veh
        ? `${r.veh.brand} ${r.veh.model} (${r.veh.plateNo})`
        : r.req?.borrowedPlateNo || "Official Vehicle",
      vehicleShort: `${r.veh ? r.veh.model : "Vehicle"} ${r.veh?.plateNo || ""}`.trim(),
      status,
    });
  }

  for (const q of queuedReqRows) {
    if (ticketRequestIds.has(q.req.id)) continue;
    if (!q.req.requestedDriverId) continue;
    const startIso = toLocalIsoDateFromAny(q.req.departureDate);
    if (!startIso) continue;
    const endIso = toLocalIsoDateFromAny(q.req.returnDate) || startIso;
    const startHour = parseClockHour(null, q.req.departureTime, 8);
    const endHour = parseClockHour(null, q.req.returnTime, 17);

    normalizedEntries.push({
      tripRef: q.req.requestNumber,
      driverId: q.req.requestedDriverId,
      relayDriverId: null,
      startIso,
      endIso: endIso >= startIso ? endIso : startIso,
      startHour,
      endHour,
      timeSlot: `${formatClockLabel(null, q.req.departureTime, "08:00 AM")} – ${formatClockLabel(
        null,
        q.req.returnTime,
        "05:00 PM"
      )}`,
      destination: q.req.destination,
      office: q.req.requestingOffice || "Provincial Central Pool",
      driverName: q.drv?.fullName || "Assigned Driver",
      vehicleFull: q.veh
        ? `${q.veh.brand} ${q.veh.model} (${q.veh.plateNo})`
        : q.req.borrowedPlateNo || "Assigned / Pending Pool Vehicle",
      vehicleShort: q.veh
        ? `${q.veh.model} ${q.veh.plateNo}`
        : q.req.borrowedPlateNo || "Pending Vehicle",
      status: "scheduled",
    });
  }

  const isDriverOnLeaveOnDate = (
    driver: (typeof drivers)[number],
    isoDate: string
  ) => {
    const start = toLocalIsoDateFromAny(driver.leaveStartDate);
    const end = toLocalIsoDateFromAny(driver.leaveReturnDate);
    if (start || end) {
      const effectiveStart = start || todayIso;
      const effectiveEnd = end || "9999-12-31";
      return (
        (driver.dutyStatus === "on_leave" || Boolean(start && end)) &&
        isoDate >= effectiveStart &&
        isoDate <= effectiveEnd
      );
    }
    return driver.dutyStatus === "on_leave";
  };

  const timelineItems: DriverScheduleTimelineItem[] = drivers.map((driver) => {
    const isLeaveActive = isDriverOnLeaveOnDate(driver, targetDate);

    const driverTrips = normalizedEntries.filter(
      (r) => r.driverId === driver.id || r.relayDriverId === driver.id
    );

    const tripsOnDate = driverTrips.filter(
      (r) => targetDate >= r.startIso && targetDate <= r.endIso
    );

    const hourlyAssignments: HourlyAssignment[] = tripsOnDate.map((r, idx) => {
      const safeStart = Math.max(0, Math.min(23, r.startHour));
      const safeEnd = Math.max(safeStart + 1, Math.min(24, r.endHour));
      const color =
        r.status === "in_transit" ? "green" : idx % 2 === 0 ? "blue" : "amber";
      return {
        tripRef: r.tripRef,
        title: `${r.destination} • ${r.vehicleShort}`,
        startHour: safeStart,
        endHour: safeEnd,
        durationHours: Math.max(1, safeEnd - safeStart),
        color,
      };
    });

    const effectiveDutyStatus: DriverDutyStatus = isLeaveActive
      ? "on_leave"
      : tripsOnDate.length > 0
      ? "on_duty"
      : "standby";

    const getDayAssignment = (dayIso: string) => {
      const dayIsToday = dayIso === todayIso;
      if (isDriverOnLeaveOnDate(driver, dayIso)) {
        return {
          tripRef: "ON-LEAVE",
          destination: `On Leave: ${driver.leavePurpose || "Official Leave"} (Return: ${driver.leaveReturnDate || "TBD"})`,
          status: "on_leave" as const,
          isStandby: false,
          isOnLeave: true,
          isToday: dayIsToday,
        };
      }
      const matchingTrip = driverTrips.find(
        (r) => dayIso >= r.startIso && dayIso <= r.endIso
      );

      if (matchingTrip) {
        return {
          tripRef: matchingTrip.tripRef,
          destination: matchingTrip.destination,
          status: matchingTrip.status,
          isStandby: false,
          isOnLeave: false,
          isToday: dayIsToday,
        };
      }

      return {
        tripRef: "STANDBY",
        destination: "Standby Pool • Available for Trip Ticket Dispatch",
        status: "standby" as const,
        isStandby: true,
        isOnLeave: false,
        isToday: dayIsToday,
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
        mon: getDayAssignment(weekDates[0]),
        tue: getDayAssignment(weekDates[1]),
        wed: getDayAssignment(weekDates[2]),
        thu: getDayAssignment(weekDates[3]),
        fri: getDayAssignment(weekDates[4]),
      },
    };
  });

  const targetYear = baseDate.getFullYear();
  const targetMonth = baseDate.getMonth();
  const daysInMonth = new Date(targetYear, targetMonth + 1, 0).getDate();

  const monthOverview: MonthOverviewDay[] = Array.from(
    { length: daysInMonth },
    (_, i) => {
      const dayNumber = i + 1;
      const dayIso = `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}-${String(
        dayNumber
      ).padStart(2, "0")}`;
      const isToday = dayIso === todayIso;

      const dayTrips = normalizedEntries.filter(
        (r) => dayIso >= r.startIso && dayIso <= r.endIso
      );

      const busyIdsForDay = new Set<number>();
      for (const trip of dayTrips) {
        if (trip.driverId) busyIdsForDay.add(trip.driverId);
        if (trip.relayDriverId) busyIdsForDay.add(trip.relayDriverId);
      }

      let dayOnLeave = 0;
      let dayActive = 0;
      const dayStandbyDrivers: MonthOverviewDay["standbyDrivers"] = [];

      for (const drv of drivers) {
        if (isDriverOnLeaveOnDate(drv, dayIso)) {
          dayOnLeave += 1;
        } else if (busyIdsForDay.has(drv.id)) {
          dayActive += 1;
        } else {
          dayStandbyDrivers.push({
            name: drv.fullName,
            id: drv.employeeId,
            license: drv.licenseType || drv.licenseNo || "Commercial Driver",
          });
        }
      }

      const missions: DayMissionDetail[] = dayTrips.map((r) => ({
        tripRef: r.tripRef,
        office: r.office,
        destination: r.destination,
        driverName: r.driverName,
        vehicle: r.vehicleFull,
        timeSlot: r.timeSlot,
        status: r.status,
      }));

      return {
        dayNumber,
        tripCount: missions.length,
        activeDriversCount: dayActive,
        standbyDriversCount: dayStandbyDrivers.length,
        onLeaveDriversCount: dayOnLeave,
        isActiveToday: isToday,
        hasScheduled: missions.length > 0,
        missions,
        standbyDrivers: dayStandbyDrivers,
      };
    }
  );

  return { timelineItems, monthOverview, selectedDate: targetDate };
}
