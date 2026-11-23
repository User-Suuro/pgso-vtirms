"use server";

import { revalidatePath } from "next/cache";
import { eq, and, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { logTripRequestActivity } from "@/lib/trip-request-activity";
import {
  liquidateTripTicketSchema,
  type LiquidateTripTicketInput,
} from "@/schemas/trip-ticket.schema";

const completeTripInputSchema = z.object({
  tripTicketId: z.number().int().positive({ message: "Invalid trip ticket ID." }),
});

const cancelTripTicketInputSchema = z.object({
  tripTicketId: z.number().int().positive({ message: "Invalid trip ticket ID." }),
  reason: z.string().trim().min(3, { message: "Cancellation reason must be at least 3 characters." }),
});

/**
 * Completes post-trip liquidation audit for a trip ticket.
 * Incorporates fuel consumption and odometer tracking per panel feedback.
 */
export async function liquidateTripTicketAction(input: LiquidateTripTicketInput) {
  const session = await getSession();
  if (
    !session ||
    (session.role !== "ttp" && session.role !== "admin" && session.role !== "ro")
  ) {
    return { success: false, error: "Unauthorized." };
  }

  const parsed = liquidateTripTicketSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Validation failed",
    };
  }

  const data = parsed.data;

  // Retrieve trip ticket
  const [tt] = await db
    .select()
    .from(schema.tripTickets)
    .where(eq(schema.tripTickets.id, data.tripTicketId));

  if (!tt) {
    return { success: false, error: "Trip ticket not found." };
  }

  // Verify RO users only liquidate trips owned by their own office
  if (session.role === "ro" && tt.tripRequestId) {
    const [req] = await db
      .select()
      .from(schema.tripRequests)
      .where(eq(schema.tripRequests.id, tt.tripRequestId));
    const [dbUser] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, session.id));
    const sameOffice =
      req &&
      ((dbUser?.officeId && req.officeId === dbUser.officeId) ||
        req.requestingOffice.toLowerCase() ===
        (dbUser?.capitolOffice || session.capitolOffice).toLowerCase());
    if (!sameOffice) {
      return {
        success: false,
        error: "You do not have permission to liquidate another office's trip ticket.",
      };
    }
  }

  // Enforce Follow-Up Travel Order lock for urgent/emergency dispatches skipped without TO
  if (tt.tripRequestId) {
    const [req] = await db
      .select()
      .from(schema.tripRequests)
      .where(eq(schema.tripRequests.id, tt.tripRequestId));
    const effectiveTo = (tt.travelOrderNo || req?.travelOrderNo || "").trim();
    if (
      req?.isEmergency &&
      (!effectiveTo || effectiveTo === "EMERGENCY-DISPATCH-PENDING")
    ) {
      return {
        success: false,
        error:
          "Follow-Up Travel Order Required: Upload and record the signed Follow-Up Travel Order before closing liquidation for an urgent dispatch.",
      };
    }
  }

  const distance = Math.max(0, data.endingOdometer - data.startingOdometer);

  const discrepancyNote =
    data.hasOdometerOverride && data.odometerDiscrepancyRemarks?.trim()
      ? `[ODOMETER DISCREPANCY REASON: ${data.odometerDiscrepancyRemarks.trim()}]`
      : null;
  const combinedRemarks = [discrepancyNote, data.remarks?.trim()].filter(Boolean).join("\n\n");

  // Insert liquidation
  await db.insert(schema.tripLiquidations).values({
    tripTicketId: data.tripTicketId,
    startingOdometer: data.startingOdometer,
    endingOdometer: data.endingOdometer,
    totalDistanceKm: distance,
    actualFuelConsumedLiters: data.actualFuelConsumedLiters,
    fuelCost: data.fuelCost || null,
    excessFuelCreditedLiters: data.excessFuelCreditedLiters,
    actualReturnDate: data.actualReturnDate ? new Date(data.actualReturnDate) : null,
    remarks: combinedRemarks || null,
    hasOdometerOverride: Boolean(data.hasOdometerOverride),
    odometerDiscrepancyRemarks: data.odometerDiscrepancyRemarks?.trim() || null,
    fuelVariancePercent: data.fuelVariancePercent || null,
    driverRatingOverall: data.driverRatingOverall ?? null,
    driverRatingPunctuality: data.driverRatingPunctuality ?? null,
    driverRatingSafety: data.driverRatingSafety ?? null,
    driverRatingProfessionalism: data.driverRatingProfessionalism ?? null,
    driverRatingRemarks: data.driverRatingRemarks?.trim() || null,
    liquidatedBy: session.fullName,
  });

  // Save itinerary stops if provided
  if (data.stops && data.stops.length > 0) {
    await db
      .delete(schema.itineraryStops)
      .where(eq(schema.itineraryStops.tripTicketId, data.tripTicketId));

    for (let i = 0; i < data.stops.length; i++) {
      const s = data.stops[i];
      await db.insert(schema.itineraryStops).values({
        tripTicketId: data.tripTicketId,
        orderIndex: i + 1,
        fromPlace: s.fromPlace,
        toPlace: s.toPlace,
        departureTime: s.departureTime || null,
        arrivalTime: s.arrivalTime || null,
        kmsTravelled: s.kmsTravelled || 0,
        purpose: s.purpose || null,
      });
    }
  }

  // Update trip ticket status to liquidated_closed
  await db
    .update(schema.tripTickets)
    .set({
      status: "liquidated_closed",
      ...(data.signedCopyReceived ? { signedCopyReceivedAt: new Date() } : {}),
    })
    .where(eq(schema.tripTickets.id, data.tripTicketId));

  // Update request status to liquidated
  await db
    .update(schema.tripRequests)
    .set({
      status: "liquidated",
    })
    .where(eq(schema.tripRequests.id, tt.tripRequestId));

  if (tt.tripRequestId) {
    await logTripRequestActivity({
      tripRequestId: tt.tripRequestId,
      actionType: "liquidated",
      actorName: session.fullName,
      actorRole: session.role === "ro" ? "Requesting Office" : "PGSO TTP",
      summary: "Post-Trip Liquidation Closed",
      note: `${distance} km travelled • ${data.actualFuelConsumedLiters} L actual fuel`,
    });
  }

  // Update vehicle odometer and credit excess fuel if vehicle is assigned
  if (tt.vehicleId) {
    const [veh] = await db
      .select()
      .from(schema.vehicles)
      .where(eq(schema.vehicles.id, tt.vehicleId));

    if (veh) {
      const currentFuel = parseFloat(veh.fuelBalanceLiters) || 0;
      const credit = parseFloat(data.excessFuelCreditedLiters) || 0;
      const newBalance = (currentFuel + credit).toFixed(1);

      await db
        .update(schema.vehicles)
        .set({
          odometerKm: Math.max(veh.odometerKm, data.endingOdometer),
          fuelBalanceLiters: newBalance,
        })
        .where(eq(schema.vehicles.id, tt.vehicleId));
    }
  }

  revalidatePath("/trip-tickets");
  return {
    success: true,
    message: `Trip ticket ${tt.tripTicketNumber} liquidated successfully. Total distance: ${distance} km. Excess fuel credited to tank balance.`,
  };
}

/**
 * Marks an active trip ticket completed and ready for post-trip liquidation audit.
 */
export async function completeTripAction(tripTicketId: number) {
  const parseResult = completeTripInputSchema.safeParse({ tripTicketId });
  if (!parseResult.success) {
    return {
      success: false,
      error: parseResult.error.issues[0]?.message || "Invalid trip ticket ID.",
    };
  }

  const session = await getSession();
  if (!session || (session.role !== "ttp" && session.role !== "admin")) {
    return { success: false, error: "Unauthorized." };
  }

  const [tt] = await db
    .select({
      id: schema.tripTickets.id,
      ticketNumber: schema.tripTickets.tripTicketNumber,
      tripRequestId: schema.tripTickets.tripRequestId,
      driverId: schema.tripTickets.driverId,
    })
    .from(schema.tripTickets)
    .where(eq(schema.tripTickets.id, tripTicketId))
    .limit(1);

  if (!tt) {
    return { success: false, error: "Trip ticket record not found." };
  }

  await db
    .update(schema.tripTickets)
    .set({
      status: "completed_awaiting_liquidation",
    })
    .where(eq(schema.tripTickets.id, tripTicketId));

  if (tt.tripRequestId) {
    await db
      .update(schema.tripRequests)
      .set({
        status: "completed",
      })
      .where(eq(schema.tripRequests.id, tt.tripRequestId));

    await logTripRequestActivity({
      tripRequestId: tt.tripRequestId,
      actionType: "completed",
      actorName: session.fullName,
      actorRole: "PGSO TTP",
      summary: "Trip Marked Completed",
      note: `Ticket ${tt.ticketNumber} ready for post-trip liquidation`,
    });
  }

  if (tt.driverId) {
    const remainingActive = await db
      .select({ id: schema.tripTickets.id })
      .from(schema.tripTickets)
      .where(
        and(
          eq(schema.tripTickets.driverId, tt.driverId),
          inArray(schema.tripTickets.status, ["in_transit", "scheduled"])
        )
      );
    if (remainingActive.length === 0) {
      await db
        .update(schema.users)
        .set({ dutyStatus: "standby" })
        .where(
          and(
            eq(schema.users.id, tt.driverId),
            eq(schema.users.dutyStatus, "on_duty")
          )
        );
    }
  }

  revalidatePath("/trip-tickets");
  revalidatePath("/dashboard");
  revalidatePath("/ro/requests");
  revalidatePath("/ro/fleet");
  revalidatePath("/drivers");
  if (tt.ticketNumber) {
    revalidatePath(`/trip-tickets/${encodeURIComponent(tt.ticketNumber)}`);
    revalidatePath(`/trip-tickets/liquidate/${encodeURIComponent(tt.ticketNumber)}`);
  }

  return {
    success: true,
    message: "Mission concluded. Vehicle returned to pool depot. Ready for liquidation audit.",
    ticketNumber: tt.ticketNumber,
  };
}

/**
 * Cancels a trip ticket (pre-issuance or post-issuance voiding) preserving audit traceability.
 */
export async function cancelTripTicketAction(tripTicketId: number, reason: string) {
  const parseResult = cancelTripTicketInputSchema.safeParse({ tripTicketId, reason });
  if (!parseResult.success) {
    return {
      success: false,
      error: parseResult.error.issues[0]?.message || "Invalid cancellation parameters.",
    };
  }

  const session = await getSession();
  if (!session || (session.role !== "ttp" && session.role !== "admin")) {
    return { success: false, error: "Unauthorized." };
  }

  const [tt] = await db
    .select()
    .from(schema.tripTickets)
    .where(eq(schema.tripTickets.id, tripTicketId));

  if (!tt) {
    return { success: false, error: "Trip ticket not found." };
  }

  // Enforce Follow-Up Travel Order lock for urgent/emergency dispatches skipped without TO
  if (tt.tripRequestId) {
    const [req] = await db
      .select()
      .from(schema.tripRequests)
      .where(eq(schema.tripRequests.id, tt.tripRequestId));
    const effectiveTo = (tt.travelOrderNo || req?.travelOrderNo || "").trim();
    if (
      req?.isEmergency &&
      (!effectiveTo || effectiveTo === "EMERGENCY-DISPATCH-PENDING")
    ) {
      return {
        success: false,
        error:
          "Follow-Up Travel Order Required: Upload and record the signed Follow-Up Travel Order before closing liquidation for an urgent dispatch.",
      };
    }
  }

  await db
    .update(schema.tripTickets)
    .set({
      status: "cancelled_pre_issuance",
      cancellationReason: reason,
      cancelledAt: new Date(),
    })
    .where(eq(schema.tripTickets.id, tripTicketId));

  if (tt.driverId) {
    const remainingActive = await db
      .select({ id: schema.tripTickets.id })
      .from(schema.tripTickets)
      .where(
        and(
          eq(schema.tripTickets.driverId, tt.driverId),
          inArray(schema.tripTickets.status, ["in_transit", "scheduled"])
        )
      );
    if (remainingActive.length === 0) {
      await db
        .update(schema.users)
        .set({ dutyStatus: "standby" })
        .where(
          and(
            eq(schema.users.id, tt.driverId),
            eq(schema.users.dutyStatus, "on_duty")
          )
        );
    }
  }

  revalidatePath("/trip-tickets");
  revalidatePath("/dashboard");
  revalidatePath("/ro/requests");
  revalidatePath("/ro/fleet");
  revalidatePath("/drivers");
  return {
    success: true,
    message: `Trip ticket ${tt.tripTicketNumber} cancelled with control number retained for COA audit.`,
  };
}
