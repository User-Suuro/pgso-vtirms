"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { logTripRequestActivity } from "@/lib/trip-request-activity";
import { formatDate } from "@/lib/format-date";
import {
  startDriverTripSchema,
  submitDriverFieldLogSchema,
  type SubmitDriverFieldLogInput,
} from "@/schemas/driver-portal.schema";
import {
  evaluateDriverScheduleWindow,
  parsePassengerList,
  toIsoDateOnly,
} from "./driver-portal.helpers";

export async function startDriverTripAction(input: { tripTicketId: number }) {
  const session = await getSession();
  if (!session || (session.role !== "driver" && !session.isDriver && session.role !== "admin")) {
    return { success: false as const, error: "Unauthorized driver session." };
  }

  const parsed = startDriverTripSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false as const, error: "Select a valid trip ticket." };
  }

  const [tt] = await db
    .select()
    .from(schema.tripTickets)
    .where(eq(schema.tripTickets.id, parsed.data.tripTicketId));

  if (!tt) {
    return { success: false as const, error: "Trip ticket not found." };
  }

  if (
    session.role !== "admin" &&
    tt.driverId !== session.id &&
    tt.relayDriverId !== session.id
  ) {
    return { success: false as const, error: "You are not assigned to this trip ticket." };
  }

  if (tt.status === "scheduled") {
    const [req] = await db
      .select()
      .from(schema.tripRequests)
      .where(eq(schema.tripRequests.id, tt.tripRequestId));

    let isAfterHoursDeparture = false;
    if (req) {
      const depIso = toIsoDateOnly(req.departureDate);
      const retIso = toIsoDateOnly(req.returnDate) || depIso;
      const scheduleEval = evaluateDriverScheduleWindow({
        status: "scheduled",
        isEmergency: Boolean(tt.isEmergency || req.isEmergency),
        departureDateIso: depIso,
        returnDateIso: retIso,
        departureDateLabel: formatDate(req.departureDate),
        returnDateLabel: formatDate(req.returnDate),
        departureTimeRaw: req.departureTime,
        returnTimeRaw: req.returnTime,
      });

      if (scheduleEval.isStartLocked) {
        return {
          success: false as const,
          error:
            scheduleEval.scheduleFlagReason ||
            "Dispatch window is currently locked. Coordinate with PGSO TTP to reschedule.",
        };
      }
      isAfterHoursDeparture = scheduleEval.scheduleFlag === "after_hours_locked";
    }

    await db
      .update(schema.tripTickets)
      .set({ status: "in_transit" })
      .where(eq(schema.tripTickets.id, tt.id));

    await db
      .update(schema.tripRequests)
      .set({ status: "dispatched" })
      .where(eq(schema.tripRequests.id, tt.tripRequestId));

    const activeDriverIds = Array.from(
      new Set(
        [tt.driverId, tt.relayDriverId, session.id].filter(
          (id): id is number => typeof id === "number" && id > 0
        )
      )
    );
    if (activeDriverIds.length > 0) {
      await db
        .update(schema.users)
        .set({ dutyStatus: "on_duty" })
        .where(inArray(schema.users.id, activeDriverIds));
    }

    await logTripRequestActivity({
      tripRequestId: tt.tripRequestId,
      actionType: "dispatched",
      actorName: session.fullName,
      actorRole: "Driver",
      summary: isAfterHoursDeparture
        ? "Trip Started by Driver (After-Hours)"
        : "Trip Started by Driver",
      note: isAfterHoursDeparture
        ? `${tt.tripTicketNumber} departed after 5:00 PM Capitol office hours`
        : `${tt.tripTicketNumber} departed from motorpool`,
    });
  }

  revalidatePath("/driver");
  revalidatePath(`/driver/trips/${encodeURIComponent(tt.tripTicketNumber)}`);
  revalidatePath("/trip-tickets");
  revalidatePath("/ro/requests");

  return {
    success: true as const,
    message: `${tt.tripTicketNumber} marked as In Transit.`,
  };
}

export async function submitDriverFieldLogAction(input: SubmitDriverFieldLogInput) {
  const session = await getSession();
  if (!session || (session.role !== "driver" && !session.isDriver && session.role !== "admin")) {
    return { success: false as const, error: "Unauthorized driver session." };
  }

  const parsed = submitDriverFieldLogSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Please check your trip log entries.",
    };
  }

  const data = parsed.data;
  const [tt] = await db
    .select()
    .from(schema.tripTickets)
    .where(eq(schema.tripTickets.id, data.tripTicketId));

  if (!tt) {
    return { success: false as const, error: "Trip ticket not found." };
  }

  if (
    session.role !== "admin" &&
    tt.driverId !== session.id &&
    tt.relayDriverId !== session.id
  ) {
    return { success: false as const, error: "You are not assigned to this trip ticket." };
  }

  if (tt.status === "scheduled") {
    return {
      success: false as const,
      error: "Start this trip first before submitting field logs.",
    };
  }

  if (
    tt.status === "cancelled_pre_issuance" ||
    tt.status === "voided_post_issuance"
  ) {
    return {
      success: false as const,
      error: "This Trip Ticket has been cancelled and can no longer accept logs.",
    };
  }

  if (tt.status === "liquidated_closed") {
    return {
      success: false as const,
      error: "This Trip Ticket is already liquidated and closed.",
    };
  }

  if (data.markCompleted && !data.odometerDamaged) {
    if (data.arrivalOdometer === null || data.arrivalOdometer < data.departureOdometer) {
      return {
        success: false as const,
        error: "Return odometer reading must be greater than or equal to departure odometer.",
      };
    }
  }

  const [existingLog] = await db
    .select()
    .from(schema.driverFieldLogs)
    .where(eq(schema.driverFieldLogs.tripTicketId, tt.id));

  const payloadValues = {
    driverId: session.id,
    departureOdometer: data.departureOdometer,
    arrivalOdometer: data.arrivalOdometer,
    odometerDamaged: data.odometerDamaged,
    estimatedDistanceKm: data.estimatedDistanceKm,
    odometerPhotoId: data.odometerPhotoFileId,
    fuelConsumedLiters: data.fuelConsumedLiters || null,
    fuelReceiptNo: data.fuelReceiptNo || null,
    fuelReceiptFileId: data.fuelReceiptFileId,
    passengerSignoffsJson: JSON.stringify(data.passengerSignoffs),
    notes: data.notes || null,
    ...(data.markCompleted ? { submittedAt: new Date() } : {}),
  };

  if (existingLog) {
    await db
      .update(schema.driverFieldLogs)
      .set(payloadValues)
      .where(eq(schema.driverFieldLogs.id, existingLog.id));
  } else {
    await db.insert(schema.driverFieldLogs).values({
      tripTicketId: tt.id,
      ...payloadValues,
    });
  }

  await db
    .delete(schema.itineraryStops)
    .where(eq(schema.itineraryStops.tripTicketId, tt.id));

  for (let i = 0; i < data.stops.length; i++) {
    const s = data.stops[i];
    await db.insert(schema.itineraryStops).values({
      tripTicketId: tt.id,
      tripRequestId: tt.tripRequestId,
      orderIndex: i + 1,
      fromPlace: s.fromPlace,
      toPlace: s.toPlace,
      departureTime: s.departureTime || null,
      arrivalTime: s.arrivalTime || null,
      kmsTravelled: s.kmsTravelled || 0,
      purpose: s.purpose || (s.stopCategory ? `[${s.stopCategory}]` : null),
    });
  }

  const [req] = await db
    .select()
    .from(schema.tripRequests)
    .where(eq(schema.tripRequests.id, tt.tripRequestId));

  if (req) {
    const existingNames = parsePassengerList(tt.passengerNames || req.passengerNames);
    const mergedNames = [...existingNames];
    for (const p of data.passengerSignoffs) {
      if (!mergedNames.some((n) => n.toLowerCase() === p.name.trim().toLowerCase())) {
        mergedNames.push(p.name.trim());
      }
    }
    const nextPassengerNames = mergedNames.join(", ");
    const nextCount = Math.max(tt.passengerCount || 1, mergedNames.length);

    await db
      .update(schema.tripTickets)
      .set({
        passengerNames: nextPassengerNames || tt.passengerNames,
        passengerCount: nextCount,
        ...(data.markCompleted ? { status: "completed_awaiting_liquidation" } : {}),
      })
      .where(eq(schema.tripTickets.id, tt.id));

    await db
      .update(schema.tripRequests)
      .set({
        passengerNames: nextPassengerNames || req.passengerNames,
        passengerCount: nextCount,
        ...(data.markCompleted ? { status: "completed" } : {}),
      })
      .where(eq(schema.tripRequests.id, req.id));
  }

  if (data.markCompleted) {
    const driverIds = Array.from(
      new Set(
        [tt.driverId, tt.relayDriverId, session.id].filter(
          (id): id is number => typeof id === "number" && id > 0
        )
      )
    );
    for (const drvId of driverIds) {
      const remaining = await db
        .select({ id: schema.tripTickets.id })
        .from(schema.tripTickets)
        .where(
          and(
            or(
              eq(schema.tripTickets.driverId, drvId),
              eq(schema.tripTickets.relayDriverId, drvId)
            ),
            eq(schema.tripTickets.status, "in_transit")
          )
        );
      if (remaining.length === 0) {
        await db
          .update(schema.users)
          .set({ dutyStatus: "standby" })
          .where(
            and(
              eq(schema.users.id, drvId),
              eq(schema.users.dutyStatus, "on_duty")
            )
          );
      }
    }

    const netKm = data.odometerDamaged
      ? data.estimatedDistanceKm || 0
      : Math.max(0, (data.arrivalOdometer || 0) - data.departureOdometer);

    await logTripRequestActivity({
      tripRequestId: tt.tripRequestId,
      actionType: "completed",
      actorName: session.fullName,
      actorRole: "Driver",
      summary: "Driver Field Log & Itinerary Submitted",
      note: `${netKm} km • ${data.stops.length} stop(s)${data.fuelConsumedLiters ? ` • ${data.fuelConsumedLiters} L fuel` : ""}`,
    });
  }

  revalidatePath("/driver");
  revalidatePath("/driver/history");
  revalidatePath(`/driver/trips/${encodeURIComponent(tt.tripTicketNumber)}`);
  revalidatePath("/trip-tickets");
  revalidatePath(`/trip-tickets/${encodeURIComponent(tt.tripTicketNumber)}`);
  revalidatePath(`/trip-tickets/liquidate/${encodeURIComponent(tt.tripTicketNumber)}`);
  revalidatePath("/ro/requests");
  revalidatePath(`/ro/requests/${encodeURIComponent(tt.tripTicketNumber)}`);
  revalidatePath(`/ro/liquidate/${encodeURIComponent(tt.tripTicketNumber)}`);
  revalidatePath("/dashboard");

  return {
    success: true as const,
    message: data.markCompleted
      ? `Field log for ${tt.tripTicketNumber} synced to PGSO & RO for liquidation.`
      : `Draft progress saved for ${tt.tripTicketNumber}.`,
  };
}
