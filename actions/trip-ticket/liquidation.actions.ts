"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { eq, and, inArray, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { logTripRequestActivity } from "@/lib/trip-request-activity";
import { isSinglePassLiquidation } from "@/lib/trip-liquidation-mode";
import { toISODateOnly } from "./trip-ticket.helpers";
import {
  liquidateTripTicketSchema,
  returnLiquidationRevisionSchema,
  type LiquidateTripTicketInput,
  type ReturnLiquidationRevisionInput,
} from "@/schemas/trip-ticket.schema";
import { LIQUIDATION_REVISION_PREFIX } from "@/lib/deficiency-issues";

const completeTripInputSchema = z.object({
  tripTicketId: z.number().int().positive({ message: "Invalid trip ticket ID." }),
});

const cancelTripTicketInputSchema = z.object({
  tripTicketId: z.number().int().positive({ message: "Invalid trip ticket ID." }),
  reason: z.string().trim().min(3, { message: "Cancellation reason must be at least 3 characters." }),
});

async function releaseTicketDriversToStandby(
  driverId: number | null | undefined,
  relayDriverId: number | null | undefined
) {
  const driverIds = Array.from(
    new Set([driverId, relayDriverId].filter((id): id is number => typeof id === "number" && id > 0))
  );
  for (const drvId of driverIds) {
    const remainingActive = await db
      .select({ id: schema.tripTickets.id })
      .from(schema.tripTickets)
      .where(
        and(
          or(
            eq(schema.tripTickets.driverId, drvId),
            eq(schema.tripTickets.relayDriverId, drvId)
          ),
          inArray(schema.tripTickets.status, ["in_transit", "scheduled"])
        )
      );
    if (remainingActive.length === 0) {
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
}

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

  if ((tt.status === "scheduled" || tt.status === "in_transit") && session.role !== "ro") {
    return {
      success: false,
      error:
        "Trip Not Completed Yet: Mark the trip ticket completed before submitting or auditing post-trip liquidation.",
    };
  }
  if (tt.status === "liquidated_closed") {
    return {
      success: false,
      error: "This trip ticket has already been liquidated and closed.",
    };
  }

  // Single pass (PGSO's own & Civilian trips) vs two step (requesting office RO, then PGSO TTP)
  const [modeReq] = tt.tripRequestId
    ? await db
        .select()
        .from(schema.tripRequests)
        .where(eq(schema.tripRequests.id, tt.tripRequestId))
    : [undefined];
  const isSinglePassTrip = modeReq
    ? isSinglePassLiquidation({
        requestingOffice: modeReq.requestingOffice,
        isCivilianLending: modeReq.isCivilianLending,
      })
    : true;

  // Non-PGSO offices: TTP/Admin cannot submit liquidation until the office's RO submits first
  if (!isSinglePassTrip && (session.role === "ttp" || session.role === "admin")) {
    const [existingRoLiq] = await db
      .select({ id: schema.tripLiquidations.id })
      .from(schema.tripLiquidations)
      .where(eq(schema.tripLiquidations.tripTicketId, tt.id));
    if (!existingRoLiq) {
      return {
        success: false,
        error: "Awaiting Requesting Office (RO) initial liquidation submission before PGSO audit.",
      };
    }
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

  // Enforce Follow-Up Travel Order lock ONLY when PGSO/TTP closes liquidation (RO may submit first)
  if (session.role !== "ro" && tt.tripRequestId) {
    const [req] = await db
      .select()
      .from(schema.tripRequests)
      .where(eq(schema.tripRequests.id, tt.tripRequestId));
    const effectiveTo = (tt.travelOrderNo || req?.travelOrderNo || "").trim();
    if (
      req?.isEmergency &&
      (!effectiveTo ||
        effectiveTo === "EMERGENCY-DISPATCH-PENDING" ||
        effectiveTo === "FOLLOW-UP TO DUE" ||
        !req.travelOrderFileId)
    ) {
      return {
        success: false,
        error:
          "Follow-Up Travel Order Required: Upload and record the signed Follow-Up Travel Order before closing liquidation for an urgent dispatch.",
      };
    }
  }

  const effectivePhysicalFileId =
    data.physicalTicketFileId !== undefined
      ? data.physicalTicketFileId
      : tt.physicalTicketFileId ?? tt.tripTicketFileId ?? null;

  if (session.role === "ro" && !effectivePhysicalFileId) {
    return {
      success: false,
      error:
        "Signed Physical Trip Ticket Required: Attach a photo or scan of the signed physical Trip Ticket in Physical Documents Cross-Check before submitting liquidation.",
    };
  }

  if (session.role === "ro" && !tt.risFileId && !modeReq?.risFileId) {
    const [checkRis] = await db
      .select({
        netIssuedLiters: schema.risIssuances.netIssuedLiters,
        allocatedLiters: schema.risIssuances.allocatedLiters,
      })
      .from(schema.risIssuances)
      .where(eq(schema.risIssuances.tripTicketId, tt.id));
    const checkRisLiters =
      parseFloat(checkRis?.netIssuedLiters || checkRis?.allocatedLiters || "0") || 0;
    if (checkRisLiters > 0) {
      return {
        success: false,
        error:
          "Signed Physical RIS Required: Attach a photo or scan of the signed RIS in Physical Documents Cross-Check before submitting liquidation.",
      };
    }
  }

  const hasSignedCopyForPgso = Boolean(
    effectivePhysicalFileId || data.signedCopyReceived
  );

  if (session.role !== "ro" && data.signedCopyReceived && !effectivePhysicalFileId) {
    return {
      success: false,
      error:
        "Signed Physical Trip Ticket Required: Attach a photo or scan of the signed Trip Ticket before liquidating while Signed Physical Trip Ticket Copy Received is toggled on.",
    };
  }

  const distance = Math.max(0, data.endingOdometer - data.startingOdometer);
  const isRoSubmission = session.role === "ro";

  const [existingLiq] = await db
    .select()
    .from(schema.tripLiquidations)
    .where(eq(schema.tripLiquidations.tripTicketId, data.tripTicketId));

  if (session.role === "ttp" && !isSinglePassTrip && !existingLiq) {
    return {
      success: false,
      error: `Awaiting Requesting Office: the ${modeReq?.requestingOffice || "requesting office"} RO must mark this trip returned and submit the initial liquidation before PGSO can audit it.`,
    };
  }

  // PGSO's own and Civilian trips are recorded in one pass by TTP (no RO values to override)
  const isSinglePassClose = !isRoSubmission && isSinglePassTrip;

  const [existingFlog] = await db
    .select()
    .from(schema.driverFieldLogs)
    .where(eq(schema.driverFieldLogs.tripTicketId, data.tripTicketId));

  const effectiveFuelReceiptFileId =
    data.fuelReceiptFileId !== undefined
      ? data.fuelReceiptFileId
      : existingFlog?.fuelReceiptFileId ?? null;
  const effectiveFuelReceiptNo =
    data.fuelReceiptNo?.trim() || existingFlog?.fuelReceiptNo || null;

  const cleanFuelCost =
    (data.fuelCost || "").replace(/[₱,\s]/g, "").trim() || null;
  const cleanFuelCostNum = cleanFuelCost ? parseFloat(cleanFuelCost) || 0 : 0;

  // Verify fuel consumed does not exceed vehicle total fuel tank (Prior + RIS)
  const [risRow] = await db
    .select()
    .from(schema.risIssuances)
    .where(eq(schema.risIssuances.tripTicketId, data.tripTicketId));
  const [vehRow] = tt.vehicleId
    ? await db
        .select()
        .from(schema.vehicles)
        .where(eq(schema.vehicles.id, tt.vehicleId))
    : [undefined];
  const priorBalance = parseFloat(vehRow?.fuelBalanceLiters || "0") || 0;
  const risIssued =
    parseFloat(risRow?.netIssuedLiters || risRow?.allocatedLiters || "0") || 0;
  const totalTankLiters = priorBalance + risIssued;
  const actualConsumedNum = parseFloat(data.actualFuelConsumedLiters) || 0;
  if (totalTankLiters > 0 && actualConsumedNum > totalTankLiters + 0.05) {
    return {
      success: false,
      error: `Actual fuel consumed (${actualConsumedNum.toFixed(1)} L) cannot exceed Total Fuel in Tank (${totalTankLiters.toFixed(1)} L). Attach a supplemental fuel invoice or adjust fuel figures.`,
    };
  }

  // Require Fuel Receipt in RO only when fuel was issued via RIS or gas station payment/OR # was recorded
  const isReceiptRequiredForRo =
    risIssued > 0 || cleanFuelCostNum > 0 || Boolean(data.fuelReceiptNo?.trim());
  if (isRoSubmission && isReceiptRequiredForRo && !effectiveFuelReceiptFileId) {
    return {
      success: false,
      error:
        "Fuel Receipt Required: Requesting Office must attach a photo or scan of the gas station fuel receipt or RIS stub before submitting to PGSO.",
    };
  }

  // Enforce server-side itinerary variance (>20% AND >2 km) and audit adjustment reason for PGSO TTP edits
  const existingStops = await db
    .select()
    .from(schema.itineraryStops)
    .where(eq(schema.itineraryStops.tripTicketId, data.tripTicketId));
  const existingStopsTotalKm = existingStops.reduce(
    (sum, s) => sum + (Number(s.kmsTravelled) || 0),
    0
  );
  const nextStopsTotalKm = (data.stops || []).reduce(
    (sum, s) => sum + (Number(s.kmsTravelled) || 0),
    0
  );

  if (!isRoSubmission && !isSinglePassClose && data.stops) {
    const kmDiff = Math.abs(nextStopsTotalKm - existingStopsTotalKm);
    const kmDiffPct =
      existingStopsTotalKm > 0
        ? Math.round((kmDiff / existingStopsTotalKm) * 100)
        : nextStopsTotalKm > 0
          ? 100
          : 0;
    if (kmDiff > 2 && kmDiffPct > 20 && !data.auditVarianceConfirmed) {
      return {
        success: false,
        error:
          "Itinerary distance variance exceeds 20% and 2 km. Tick the variance confirmation checkbox before closing.",
      };
    }

    const fallbackTripDate = toISODateOnly(tt.departureDateTime);
    const itineraryEdited =
      data.stops.length !== existingStops.length ||
      data.stops.some((stop, idx) => {
        const orig = existingStops[idx];
        if (!orig) return true;
        const nextDate = (stop.tripDate || "").trim() || fallbackTripDate;
        const origDate = (orig.tripDate || "").trim() || fallbackTripDate;
        const nextTime = (stop.departureTime || "").trim();
        const origTime = (orig.departureTime || "").trim();
        const nextFrom = (stop.fromPlace || "").trim();
        const origFrom = (orig.fromPlace || "").trim();
        const nextTo = (stop.toPlace || "").trim();
        const origTo = (orig.toPlace || "").trim();
        const nextKm = Number(stop.kmsTravelled || 0);
        const origKm = Number(orig.kmsTravelled || 0);
        return (
          nextDate !== origDate ||
          nextTime !== origTime ||
          nextFrom !== origFrom ||
          nextTo !== origTo ||
          Math.abs(nextKm - origKm) > 0.001
        );
      });
    const fuelChangedFromRo =
      Boolean(existingLiq) &&
      Math.abs(
        (parseFloat(data.actualFuelConsumedLiters || "0") || 0) -
          (parseFloat(existingLiq.actualFuelConsumedLiters || "0") || 0)
      ) > 0.001;
    const odoChangedFromRo =
      Boolean(existingLiq) &&
      (data.startingOdometer !== existingLiq.startingOdometer ||
        data.endingOdometer !== existingLiq.endingOdometer);
    const existingCostClean = (existingLiq?.fuelCost || "").replace(/[₱,\s]/g, "").trim();
    const nextCostClean = (data.fuelCost || "").replace(/[₱,\s]/g, "").trim();
    const costChangedFromRo =
      Boolean(existingLiq) &&
      Math.abs(
        (parseFloat(existingCostClean || "0") || 0) -
          (parseFloat(nextCostClean || "0") || 0)
      ) > 0.001;

    if (
      (itineraryEdited || fuelChangedFromRo || odoChangedFromRo || costChangedFromRo) &&
      (!data.auditEditReason || data.auditEditReason.trim().length < 5)
    ) {
      return {
        success: false,
        error:
          "PGSO Audit Adjustment Reason (min 5 characters) is required when modifying RO or itinerary values.",
      };
    }
  }

  // Persist fuel receipt attachment / OR # onto the trip's field log record
  if (
    data.fuelReceiptFileId !== undefined ||
    (data.fuelReceiptNo !== undefined && data.fuelReceiptNo.trim().length > 0)
  ) {
    if (existingFlog) {
      await db
        .update(schema.driverFieldLogs)
        .set({
          ...(data.fuelReceiptFileId !== undefined
            ? { fuelReceiptFileId: data.fuelReceiptFileId }
            : {}),
          ...(data.fuelReceiptNo !== undefined
            ? { fuelReceiptNo: data.fuelReceiptNo.trim() || null }
            : {}),
        })
        .where(eq(schema.driverFieldLogs.id, existingFlog.id));
    } else if (effectiveFuelReceiptFileId || effectiveFuelReceiptNo) {
      await db.insert(schema.driverFieldLogs).values({
        tripTicketId: data.tripTicketId,
        driverId: tt.driverId ?? null,
        departureOdometer: data.startingOdometer,
        arrivalOdometer: data.endingOdometer,
        odometerDamaged: Boolean(data.hasOdometerOverride),
        fuelConsumedLiters: data.actualFuelConsumedLiters,
        fuelReceiptNo: effectiveFuelReceiptNo,
        fuelReceiptFileId: effectiveFuelReceiptFileId,
      });
    }
  }

  const cleanedUserRemarks = (data.remarks || "")
    .replace(/^\[(ODOMETER DISCREPANCY REASON|RO OPTIONAL DUPLICATE HARDCOPY|PGSO AUDIT REASON):[^\]]*\]\s*/gm, "")
    .trim();
  const discrepancyNote =
    data.hasOdometerOverride && data.odometerDiscrepancyRemarks?.trim()
      ? `[ODOMETER DISCREPANCY REASON: ${data.odometerDiscrepancyRemarks.trim()}]`
      : null;
  const duplicateCopyNote =
    isRoSubmission && data.sendingDuplicateCopyToPgso
      ? "[RO OPTIONAL DUPLICATE HARDCOPY: Sending physical duplicate copy to PGSO]"
      : null;
  const pgsoAuditReasonNote =
    !isRoSubmission && data.auditEditReason?.trim()
      ? `[PGSO AUDIT REASON: ${data.auditEditReason.trim()}]`
      : null;
  const combinedRemarks = [
    discrepancyNote,
    duplicateCopyNote,
    pgsoAuditReasonNote,
    data.poNumber?.trim()
      ? `[PO NUMBER: ${data.poNumber.trim()}]`
      : null,
    data.fuelStationName?.trim()
      ? `[FUEL STATION: ${data.fuelStationName.trim()}]`
      : null,
    data.hasLostFuelReceipt && data.lostFuelReceiptRemarks?.trim()
      ? `[LOST FUEL RECEIPT JUSTIFICATION: ${data.lostFuelReceiptRemarks.trim()}]`
      : null,
    cleanedUserRemarks,
  ]
    .filter(Boolean)
    .join("\n\n");

  // RO rates the driver; on PGSO single-pass trips TTP may add an optional rating.
  // Otherwise TTP/Admin preserve any RO-submitted rating.
  const ratingPayload =
    isRoSubmission || (isSinglePassClose && data.driverRatingOverall !== undefined)
      ? {
        driverRatingOverall: data.driverRatingOverall ?? null,
        driverRatingPunctuality: data.driverRatingPunctuality ?? null,
        driverRatingSafety: data.driverRatingSafety ?? null,
        driverRatingProfessionalism: data.driverRatingProfessionalism ?? null,
        driverRatingRemarks: data.driverRatingRemarks?.trim() || null,
      }
    : {
        driverRatingOverall: existingLiq?.driverRatingOverall ?? null,
        driverRatingPunctuality: existingLiq?.driverRatingPunctuality ?? null,
        driverRatingSafety: existingLiq?.driverRatingSafety ?? null,
        driverRatingProfessionalism: existingLiq?.driverRatingProfessionalism ?? null,
        driverRatingRemarks: existingLiq?.driverRatingRemarks ?? null,
      };

  const authorizedPassengers = (tt.passengerNames || "")
    .split(/[,\n;|]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const boardedSet = new Set(
    (data.boardedPassengers || []).map((n) => n.trim().toLowerCase())
  );
  const absentPassengers =
    data.boardedPassengers !== undefined
      ? authorizedPassengers.filter((p) => !boardedSet.has(p.toLowerCase()))
      : [];

  const liquidationValues = {
    tripTicketId: data.tripTicketId,
    startingOdometer: data.startingOdometer,
    endingOdometer: data.endingOdometer,
    totalDistanceKm: distance,
    actualFuelConsumedLiters: data.actualFuelConsumedLiters,
    fuelCost: cleanFuelCost,
    excessFuelCreditedLiters: data.excessFuelCreditedLiters,
    actualReturnDate: data.actualReturnDate
      ? new Date(data.actualReturnDate)
      : tt.returnDateTime
        ? new Date(tt.returnDateTime)
        : new Date(),
    remarks: combinedRemarks || null,
    hasOdometerOverride: Boolean(data.hasOdometerOverride),
    odometerDiscrepancyRemarks: data.odometerDiscrepancyRemarks?.trim() || null,
    fuelVariancePercent: data.fuelVariancePercent || null,
    boardedPassengersJson:
      data.boardedPassengers !== undefined
        ? JSON.stringify(data.boardedPassengers)
        : existingLiq?.boardedPassengersJson ?? null,
    ...ratingPayload,
    liquidatedBy: isRoSubmission
      ? `RO Submitted (${session.fullName})`
      : session.fullName,
  };

  if (existingLiq) {
    await db
      .update(schema.tripLiquidations)
      .set(liquidationValues)
      .where(eq(schema.tripLiquidations.id, existingLiq.id));
  } else {
    await db.insert(schema.tripLiquidations).values(liquidationValues);
  }

  // Save itinerary stops (including clearing stale stops if all legs were removed)
  if (Array.isArray(data.stops)) {
    await db
      .delete(schema.itineraryStops)
      .where(eq(schema.itineraryStops.tripTicketId, data.tripTicketId));

    for (let i = 0; i < data.stops.length; i++) {
      const s = data.stops[i];
      await db.insert(schema.itineraryStops).values({
        tripTicketId: data.tripTicketId,
        orderIndex: i + 1,
        tripDate: s.tripDate?.trim() || null,
        fromPlace: s.fromPlace,
        toPlace: s.toPlace,
        departureTime: s.departureTime || null,
        arrivalTime: s.arrivalTime || null,
        kmsTravelled: s.kmsTravelled || 0,
        purpose: s.purpose || null,
      });
    }
  }

  const nextDestination = data.destination?.trim() || tt.destination;
  const nextPurpose = data.purpose?.trim() || tt.purpose;
  const absentSummary =
    absentPassengers.length > 0
      ? `Absent passengers: ${absentPassengers.join(", ")}`
      : null;

  if (isRoSubmission) {
    // RO marks the trip returned (if still scheduled or in transit) and submits liquidation + driver rating
    if (tt.status === "in_transit" || tt.status === "scheduled") {
      await db
        .update(schema.tripTickets)
        .set({ status: "completed_awaiting_liquidation" })
        .where(eq(schema.tripTickets.id, data.tripTicketId));

      if (tt.tripRequestId) {
        await db
          .update(schema.tripRequests)
          .set({ status: "completed" })
          .where(eq(schema.tripRequests.id, tt.tripRequestId));
        await logTripRequestActivity({
          tripRequestId: tt.tripRequestId,
          actionType: "completed",
          actorName: session.fullName,
          actorRole: "Requesting Office",
          summary: "Trip Marked Returned by Requesting Office",
          note: `Ticket ${tt.tripTicketNumber} returned • initial liquidation submitted`,
        });
      }

      await releaseTicketDriversToStandby(tt.driverId, tt.relayDriverId);
    }

    // RO submits liquidation + driver rating to PGSO; ticket remains awaiting PGSO audit
    await db
      .update(schema.tripTickets)
      .set({
        destination: nextDestination,
        purpose: nextPurpose,
        physicalTicketFileId: effectivePhysicalFileId,
      })
      .where(eq(schema.tripTickets.id, data.tripTicketId));

    // Clear any prior Liquidation Revision flag once RO resubmits
    if (tt.tripRequestId && modeReq?.deficiencyReason?.startsWith(LIQUIDATION_REVISION_PREFIX)) {
      await db
        .update(schema.tripRequests)
        .set({
          deficiencyReason: null,
          deficiencyRemarks: null,
        })
        .where(eq(schema.tripRequests.id, tt.tripRequestId));
    }

    if (tt.tripRequestId) {
      await logTripRequestActivity({
        tripRequestId: tt.tripRequestId,
        actionType: "updated",
        actorName: session.fullName,
        actorRole: "Requesting Office",
        summary: modeReq?.deficiencyReason?.startsWith(LIQUIDATION_REVISION_PREFIX)
          ? "RO Resubmitted Revised Liquidation to PGSO"
          : "RO Liquidation Submitted to PGSO",
        note: [
          `${distance} km reported`,
          `${data.actualFuelConsumedLiters} L fuel consumed`,
          data.driverRatingOverall ? `Driver rated ${data.driverRatingOverall}/5` : null,
          absentSummary,
          "Signed TT attached — pending PGSO TTP audit",
        ]
          .filter(Boolean)
          .join(" • "),
      });
    }

    revalidatePath("/trip-tickets");
    revalidatePath("/dashboard");
    revalidatePath("/ro/requests");
    revalidatePath("/ro/fleet");
    if (tt.tripTicketNumber) {
      revalidatePath(`/trip-tickets/${encodeURIComponent(tt.tripTicketNumber)}`);
      revalidatePath(`/trip-tickets/liquidate/${encodeURIComponent(tt.tripTicketNumber)}`);
      revalidatePath(`/ro/requests/${encodeURIComponent(tt.tripTicketNumber)}`);
      revalidatePath(`/ro/liquidate/${encodeURIComponent(tt.tripTicketNumber)}`);
    }

    return {
      success: true,
      message: `Post-trip liquidation & driver rating for ${tt.tripTicketNumber} submitted to PGSO for final audit.`,
    };
  }

  // PGSO TTP / Admin closes liquidation audit
  await db
    .update(schema.tripTickets)
    .set({
      status: "liquidated_closed",
      destination: nextDestination,
      purpose: nextPurpose,
      physicalTicketFileId: effectivePhysicalFileId,
      ...(hasSignedCopyForPgso
        ? { signedCopyReceivedAt: tt.signedCopyReceivedAt || new Date() }
        : { signedCopyReceivedAt: null }),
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
    const signedCopySummary = effectivePhysicalFileId
      ? "Signed TT scan attached"
      : "No signed physical TT attached (optional)";
    const auditAdjustmentSummary = data.auditEditReason?.trim()
      ? `PGSO audit note: ${data.auditEditReason.trim()}`
      : null;

    await logTripRequestActivity({
      tripRequestId: tt.tripRequestId,
      actionType: "liquidated",
      actorName: session.fullName,
      actorRole: "PGSO TTP",
      summary: "Post-Trip Liquidation Closed",
      note: [
        `${distance} km travelled`,
        `${data.actualFuelConsumedLiters} L actual fuel`,
        signedCopySummary,
        absentSummary,
        auditAdjustmentSummary,
      ]
        .filter(Boolean)
        .join(" • "),
    });
  }

  // Update vehicle odometer and ending tank balance if vehicle is assigned
  if (tt.vehicleId && vehRow) {
    const endingBalance = Math.max(0, totalTankLiters - actualConsumedNum).toFixed(1);

    await db
      .update(schema.vehicles)
      .set({
        odometerKm: Math.max(vehRow.odometerKm, data.endingOdometer),
        fuelBalanceLiters: endingBalance,
      })
      .where(eq(schema.vehicles.id, tt.vehicleId));
  }

  revalidatePath("/trip-tickets");
  revalidatePath("/dashboard");
  revalidatePath("/ro/requests");
  revalidatePath("/ro/fleet");
  revalidatePath("/vehicles");
  revalidatePath("/drivers");
  if (tt.tripTicketNumber) {
    revalidatePath(`/trip-tickets/${encodeURIComponent(tt.tripTicketNumber)}`);
    revalidatePath(`/trip-tickets/liquidate/${encodeURIComponent(tt.tripTicketNumber)}`);
    revalidatePath(`/ro/requests/${encodeURIComponent(tt.tripTicketNumber)}`);
    revalidatePath(`/ro/liquidate/${encodeURIComponent(tt.tripTicketNumber)}`);
  }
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
      relayDriverId: schema.tripTickets.relayDriverId,
    })
    .from(schema.tripTickets)
    .where(eq(schema.tripTickets.id, tripTicketId))
    .limit(1);

  if (!tt) {
    return { success: false, error: "Trip ticket record not found." };
  }

  // Only PGSO's own and Civilian trips can be marked returned by TTP.
  // Other offices: their RO marks the trip returned when submitting the initial liquidation.
  if (session.role === "ttp" && tt.tripRequestId) {
    const [gateReq] = await db
      .select()
      .from(schema.tripRequests)
      .where(eq(schema.tripRequests.id, tt.tripRequestId))
      .limit(1);
    if (
      gateReq &&
      !isSinglePassLiquidation({
        requestingOffice: gateReq.requestingOffice,
        isCivilianLending: gateReq.isCivilianLending,
      })
    ) {
      return {
        success: false,
        error: `Only the ${gateReq.requestingOffice} RO can mark this trip returned. They record arrival together with the initial liquidation.`,
      };
    }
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

  await releaseTicketDriversToStandby(tt.driverId, tt.relayDriverId);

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
      (!effectiveTo ||
        effectiveTo === "EMERGENCY-DISPATCH-PENDING" ||
        effectiveTo === "FOLLOW-UP TO DUE" ||
        !req.travelOrderFileId)
    ) {
      return {
        success: false,
        error:
          "Follow-Up Travel Order Required: Upload and record the signed Follow-Up Travel Order before closing liquidation for an urgent dispatch.",
      };
    }
  }

  if (
    tt.status === "in_transit" ||
    tt.status === "completed_awaiting_liquidation" ||
    tt.status === "liquidated_closed"
  ) {
    return {
      success: false,
      error:
        "This trip ticket is already in transit, completed, or liquidated and cannot be cancelled.",
    };
  }

  const [existingRis] = await db
    .select({ id: schema.risIssuances.id, risNumber: schema.risIssuances.risNumber })
    .from(schema.risIssuances)
    .where(eq(schema.risIssuances.tripTicketId, tt.id));
  const hasIssuedRis = Boolean(existingRis);

  await db
    .update(schema.tripTickets)
    .set({
      status: hasIssuedRis ? "voided_post_issuance" : "cancelled_pre_issuance",
      cancellationReason: reason,
      cancelledAt: new Date(),
    })
    .where(eq(schema.tripTickets.id, tripTicketId));

  if (tt.tripRequestId) {
    await db
      .update(schema.tripRequests)
      .set({ status: "cancelled" })
      .where(eq(schema.tripRequests.id, tt.tripRequestId));

    await logTripRequestActivity({
      tripRequestId: tt.tripRequestId,
      actionType: "cancelled",
      actorName: session.fullName,
      actorRole: session.role === "admin" ? "PGSO Admin" : "PGSO TTP",
      summary: hasIssuedRis
        ? `Trip & RIS Voided by PGSO (${existingRis.risNumber})`
        : "Trip Ticket Cancelled by PGSO",
      note: reason,
    });
  }

  await releaseTicketDriversToStandby(tt.driverId, tt.relayDriverId);

  revalidatePath("/trip-tickets");
  revalidatePath("/dashboard");
  revalidatePath("/ro/requests");
  revalidatePath("/ro/fleet");
  revalidatePath("/drivers");
  return {
    success: true,
    message: hasIssuedRis
      ? `Trip ticket ${tt.tripTicketNumber} and ${existingRis.risNumber} voided (post-issuance) with control numbers retained for COA audit.`
      : `Trip ticket ${tt.tripTicketNumber} cancelled (pre-issuance) with control number retained for COA audit.`,
  };
}

/**
 * Returns an RO-submitted post-trip liquidation back to the Requesting Office
 * for revision (non-PGSO trips only). Preserves RO's existing inputs so they
 * only need to fix the flagged areas and resubmit.
 */
export async function returnLiquidationRevisionAction(
  input: ReturnLiquidationRevisionInput
): Promise<{ success: boolean; message?: string; error?: string }> {
  const session = await getSession();
  if (!session || (session.role !== "ttp" && session.role !== "admin")) {
    return { success: false, error: "Unauthorized." };
  }

  const parsed = returnLiquidationRevisionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid revision notice details.",
    };
  }

  const { tripTicketId, reasonCategory, feedbackRemarks } = parsed.data;

  const [tt] = await db
    .select()
    .from(schema.tripTickets)
    .where(eq(schema.tripTickets.id, tripTicketId));

  if (!tt) {
    return { success: false, error: "Trip ticket not found." };
  }
  if (tt.status === "liquidated_closed") {
    return {
      success: false,
      error: "Cannot return a liquidation that has already been finalized and closed.",
    };
  }
  if (!tt.tripRequestId) {
    return { success: false, error: "Linked trip request not found." };
  }

  const [req] = await db
    .select()
    .from(schema.tripRequests)
    .where(eq(schema.tripRequests.id, tt.tripRequestId));

  if (!req) {
    return { success: false, error: "Linked trip request not found." };
  }

  if (
    isSinglePassLiquidation({
      requestingOffice: req.requestingOffice,
      isCivilianLending: req.isCivilianLending,
    })
  ) {
    return {
      success: false,
      error: "Single-pass PGSO and Civilian Lending trips cannot be returned to a separate Requesting Office.",
    };
  }

  const [existingLiq] = await db
    .select({ id: schema.tripLiquidations.id })
    .from(schema.tripLiquidations)
    .where(eq(schema.tripLiquidations.tripTicketId, tt.id));

  if (!existingLiq) {
    return {
      success: false,
      error: "No RO liquidation has been submitted yet for this trip ticket.",
    };
  }

  const formattedReason = `${LIQUIDATION_REVISION_PREFIX} ${reasonCategory}`;

  await db
    .update(schema.tripRequests)
    .set({
      deficiencyReason: formattedReason,
      deficiencyRemarks: feedbackRemarks,
    })
    .where(eq(schema.tripRequests.id, req.id));

  await logTripRequestActivity({
    tripRequestId: req.id,
    actionType: "returned",
    actorName: session.fullName || "PGSO TTP",
    actorRole: session.role.toUpperCase(),
    summary: "Liquidation Returned to RO for Revision",
    note: `${reasonCategory} • ${feedbackRemarks}`,
  });

  revalidatePath("/trip-tickets");
  revalidatePath("/dashboard");
  revalidatePath("/ro/requests");
  if (tt.tripTicketNumber) {
    revalidatePath(`/trip-tickets/${encodeURIComponent(tt.tripTicketNumber)}`);
    revalidatePath(`/trip-tickets/liquidate/${encodeURIComponent(tt.tripTicketNumber)}`);
    revalidatePath(`/ro/requests/${encodeURIComponent(tt.tripTicketNumber)}`);
    revalidatePath(`/ro/liquidate/${encodeURIComponent(tt.tripTicketNumber)}`);
  }

  return {
    success: true,
    message: `Liquidation for ${tt.tripTicketNumber} returned to ${req.requestingOffice} for revision.`,
  };
}

const adminPasswordSchema = z.object({
  adminPassword: z
    .string()
    .min(1, { message: "Enter administrator password to unlock editing." }),
});

/**
 * Verifies an active PGSO Administrator password before unlocking a closed liquidation
 * for its single allowed post-closure amendment.
 */
export async function verifyAdminPasswordForLiquidationEditAction(
  adminPassword: string
): Promise<{ success: boolean; adminName?: string; error?: string }> {
  const session = await getSession();
  if (!session || (session.role !== "ttp" && session.role !== "admin")) {
    return { success: false, error: "Unauthorized." };
  }

  const parsed = adminPasswordSchema.safeParse({ adminPassword });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Enter administrator password.",
    };
  }

  const admins = await db
    .select({
      id: schema.users.id,
      fullName: schema.users.fullName,
      passwordHash: schema.users.passwordHash,
    })
    .from(schema.users)
    .where(and(eq(schema.users.role, "admin"), eq(schema.users.isActive, true)));

  for (const admin of admins) {
    if (!admin.passwordHash) continue;
    const match = await bcrypt.compare(parsed.data.adminPassword, admin.passwordHash);
    if (match) {
      return { success: true, adminName: admin.fullName };
    }
  }

  return { success: false, error: "Incorrect administrator password." };
}

/**
 * Saves one final amended liquidation for an already-closed trip ticket.
 * Preserves the exact original closed liquidation snapshot in `original_snapshot_json`
 * and permanently locks further edits once amended.
 */
export async function amendClosedLiquidationAction(
  input: LiquidateTripTicketInput & {
    adminPassword: string;
    amendmentNote: string;
  }
): Promise<{ success: boolean; message?: string; error?: string }> {
  const session = await getSession();
  if (!session || (session.role !== "ttp" && session.role !== "admin")) {
    return { success: false, error: "Unauthorized." };
  }

  const noteTrimmed = (input.amendmentNote || "").trim();
  if (noteTrimmed.length < 5) {
    return {
      success: false,
      error: "Enter a clear adjustment note explaining why this closed liquidation is being amended.",
    };
  }

  const authCheck = await verifyAdminPasswordForLiquidationEditAction(
    input.adminPassword || ""
  );
  if (!authCheck.success) {
    return { success: false, error: authCheck.error || "Administrator authentication failed." };
  }

  const parsed = liquidateTripTicketSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid amended liquidation inputs.",
    };
  }
  const data = parsed.data;

  const [tt] = await db
    .select()
    .from(schema.tripTickets)
    .where(eq(schema.tripTickets.id, data.tripTicketId));
  if (!tt || tt.status !== "liquidated_closed") {
    return {
      success: false,
      error: "Only closed liquidations can be amended through this action.",
    };
  }

  const [existingLiq] = await db
    .select()
    .from(schema.tripLiquidations)
    .where(eq(schema.tripLiquidations.tripTicketId, tt.id));
  if (!existingLiq) {
    return { success: false, error: "Original liquidation record not found." };
  }
  if (existingLiq.amendedAt || existingLiq.originalSnapshotJson) {
    return {
      success: false,
      error: "This liquidation has already been amended once and is now permanently locked for audit.",
    };
  }

  const existingStops = await db
    .select()
    .from(schema.itineraryStops)
    .where(eq(schema.itineraryStops.tripTicketId, tt.id));

  const originalSnapshot = {
    startingOdometer: existingLiq.startingOdometer,
    endingOdometer: existingLiq.endingOdometer,
    totalDistanceKm: existingLiq.totalDistanceKm,
    actualFuelConsumedLiters: existingLiq.actualFuelConsumedLiters,
    fuelCost: existingLiq.fuelCost || null,
    excessFuelCreditedLiters: existingLiq.excessFuelCreditedLiters || "0.0",
    actualReturnDate: existingLiq.actualReturnDate
      ? String(existingLiq.actualReturnDate)
      : null,
    remarks: existingLiq.remarks || null,
    liquidatedBy: existingLiq.liquidatedBy || null,
    liquidatedAt: existingLiq.liquidatedAt
      ? new Date(existingLiq.liquidatedAt).toISOString()
      : "",
    itineraryStops: existingStops.map((s) => ({
      id: s.id,
      tripTicketId: s.tripTicketId || tt.id,
      tripRequestId: s.tripRequestId || tt.tripRequestId || undefined,
      orderIndex: s.orderIndex,
      tripDate: s.tripDate || null,
      fromPlace: s.fromPlace,
      toPlace: s.toPlace,
      departureTime: s.departureTime || null,
      arrivalTime: s.arrivalTime || null,
      kmsTravelled: Number(s.kmsTravelled || 0),
      purpose: s.purpose || null,
    })),
  };

  const validStops = (data.stops || []).filter(
    (s) => s.fromPlace.trim() && s.toPlace.trim()
  );
  const stopsDistKm = validStops.reduce((sum, s) => sum + (Number(s.kmsTravelled) || 0), 0);
  const totalDistanceKm = data.hasOdometerOverride
    ? Math.max(0, Math.round(stopsDistKm))
    : Math.max(0, data.endingOdometer - data.startingOdometer);

  const prevConsumed = parseFloat(existingLiq.actualFuelConsumedLiters || "0") || 0;
  const nextConsumed = parseFloat(data.actualFuelConsumedLiters || "0") || 0;
  const fuelDelta = prevConsumed - nextConsumed;

  const amendedByLabel =
    authCheck.adminName && authCheck.adminName !== session.fullName
      ? `${session.fullName} (Auth: ${authCheck.adminName})`
      : session.fullName;

  await db
    .update(schema.tripLiquidations)
    .set({
      startingOdometer: data.startingOdometer,
      endingOdometer: data.endingOdometer,
      totalDistanceKm,
      actualFuelConsumedLiters: nextConsumed.toFixed(1),
      fuelCost: data.fuelCost?.trim() || null,
      actualReturnDate: data.actualReturnDate
        ? new Date(`${data.actualReturnDate.slice(0, 10)}T12:00:00`)
        : existingLiq.actualReturnDate,
      remarks: data.remarks?.trim() || null,
      hasOdometerOverride: Boolean(data.hasOdometerOverride),
      odometerDiscrepancyRemarks: data.odometerDiscrepancyRemarks?.trim() || null,
      originalSnapshotJson: JSON.stringify(originalSnapshot),
      amendmentNote: noteTrimmed,
      amendedBy: amendedByLabel,
      amendedAt: new Date(),
    })
    .where(eq(schema.tripLiquidations.id, existingLiq.id));

  if (validStops.length > 0) {
    await db
      .delete(schema.itineraryStops)
      .where(eq(schema.itineraryStops.tripTicketId, tt.id));
    for (let i = 0; i < validStops.length; i++) {
      const s = validStops[i];
      await db.insert(schema.itineraryStops).values({
        tripTicketId: tt.id,
        tripRequestId: tt.tripRequestId,
        orderIndex: i + 1,
        tripDate: s.tripDate?.trim() || null,
        fromPlace: s.fromPlace.trim(),
        toPlace: s.toPlace.trim(),
        departureTime: s.departureTime?.trim() || null,
        arrivalTime: s.arrivalTime?.trim() || null,
        kmsTravelled: Number(s.kmsTravelled) || 0,
        purpose: s.purpose?.trim() || null,
      });
    }
  }

  // Adjust vehicle tank balance & odometer if changed
  if (tt.vehicleId) {
    const [veh] = await db
      .select()
      .from(schema.vehicles)
      .where(eq(schema.vehicles.id, tt.vehicleId));
    if (veh) {
      const curTank = parseFloat(veh.fuelBalanceLiters || "0") || 0;
      const nextTank = Math.max(0, curTank + fuelDelta);
      await db
        .update(schema.vehicles)
        .set({
          fuelBalanceLiters: nextTank.toFixed(1),
          ...(!data.hasOdometerOverride && data.endingOdometer > 0
            ? { odometerKm: data.endingOdometer }
            : {}),
        })
        .where(eq(schema.vehicles.id, veh.id));
    }
  }

  if (tt.tripRequestId) {
    await logTripRequestActivity({
      tripRequestId: tt.tripRequestId,
      actionType: "liquidated",
      actorName: amendedByLabel,
      actorRole: session.role === "admin" ? "PGSO Admin" : "PGSO TTP",
      summary: "Closed Liquidation Amended (Final)",
      note: noteTrimmed,
    });
  }

  revalidatePath("/trip-tickets");
  revalidatePath("/dashboard");
  revalidatePath("/ro/requests");
  revalidatePath(`/trip-tickets/${encodeURIComponent(tt.tripTicketNumber)}`);
  revalidatePath(`/trip-tickets/liquidate/${encodeURIComponent(tt.tripTicketNumber)}`);
  revalidatePath(`/ro/requests/${encodeURIComponent(tt.tripTicketNumber)}`);
  revalidatePath(`/ro/liquidate/${encodeURIComponent(tt.tripTicketNumber)}`);

  return {
    success: true,
    message: `Amended liquidation saved for ${tt.tripTicketNumber}. Original record archived for audit.`,
  };
}
