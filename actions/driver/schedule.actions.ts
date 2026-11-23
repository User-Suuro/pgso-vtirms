"use server";

import { connection } from "next/server";
import { eq, desc } from "drizzle-orm";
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
  const targetDate = dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
    ? dateStr
    : "2026-10-17";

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

  const timelineItems: DriverScheduleTimelineItem[] = drivers.map((driver) => {
    const isLeaveActive = driver.leaveReturnDate
      ? targetDate <= driver.leaveReturnDate && (!driver.leaveStartDate || targetDate >= driver.leaveStartDate)
      : driver.dutyStatus === "on_leave";

    const driverTrips = allTtRows.filter(
      (r) => r.tt.driverId === driver.id || r.tt.relayDriverId === driver.id
    );

    const tripsOnDate = driverTrips.filter((r) => {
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
