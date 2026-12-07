"use server";

import { revalidatePath } from "next/cache";
import { and, desc, eq, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { formatDate } from "@/lib/format-date";
import { logTripRequestActivity } from "@/lib/trip-request-activity";
import {
  cancelRoRequestSchema,
  type CancelRoRequestInput,
} from "@/schemas/ro-request.schema";
import type {
  RoMyRequestsPageData,
  RoRequestFilterBucket,
  RoRequestRecord,
} from "@/types/ro.types";
import {
  mapQueueStatus,
  mapRequestFilterBucket,
  releaseOfficeDraftBatches,
  resolveRoOfficeContext,
  toIsoDateOnly,
} from "./ro.helpers";

/**
 * Loads the Requesting Office "My Requests" catalog, releasing any held drafts
 * for this office so linked Travel Order requests reach PGSO together.
 */
export async function getRoRequestsPageDataAction(): Promise<RoMyRequestsPageData> {
  const { session, dbUser, officeName, officeShort, canActAsHead, officeWhere } =
    await resolveRoOfficeContext();

  // Release any draft batches belonging to this office once RO lands on My Requests
  await releaseOfficeDraftBatches(officeWhere);

  const reqRows = await db
    .select({
      req: schema.tripRequests,
      veh: schema.vehicles,
      drv: schema.users,
    })
    .from(schema.tripRequests)
    .leftJoin(schema.vehicles, eq(schema.tripRequests.requestedVehicleId, schema.vehicles.id))
    .leftJoin(schema.users, eq(schema.tripRequests.requestedDriverId, schema.users.id))
    .where(and(officeWhere))
    .orderBy(desc(schema.tripRequests.createdAt));

  const visibleReqs = reqRows.filter((r) => r.req.status !== "draft");
  const reqIds = visibleReqs.map((r) => r.req.id);

  const ttRows =
    reqIds.length > 0
      ? await db
          .select({
            tt: schema.tripTickets,
            veh: schema.vehicles,
            drv: schema.users,
            ris: schema.risIssuances,
            liq: schema.tripLiquidations,
          })
          .from(schema.tripTickets)
          .leftJoin(schema.vehicles, eq(schema.tripTickets.vehicleId, schema.vehicles.id))
          .leftJoin(schema.users, eq(schema.tripTickets.driverId, schema.users.id))
          .leftJoin(schema.risIssuances, eq(schema.risIssuances.tripTicketId, schema.tripTickets.id))
          .leftJoin(schema.tripLiquidations, eq(schema.tripLiquidations.tripTicketId, schema.tripTickets.id))
          .where(inArray(schema.tripTickets.tripRequestId, reqIds))
      : [];

  const ttMap = new Map<number, (typeof ttRows)[number]>();
  for (const row of ttRows) {
    ttMap.set(row.tt.tripRequestId, row);
  }

  // Count non-cancelled siblings per Travel Order to enable convoy cancel prompt
  const toSiblingCounts = new Map<string, number>();
  for (const { req } of visibleReqs) {
    if (req.travelOrderNo && req.status !== "cancelled") {
      toSiblingCounts.set(req.travelOrderNo, (toSiblingCounts.get(req.travelOrderNo) || 0) + 1);
    }
  }

  const requests: RoRequestRecord[] = visibleReqs.map(({ req, veh, drv }) => {
    const linked = ttMap.get(req.id);
    const activeVeh = linked?.veh || veh;
    const activeDrv = linked?.drv || drv;
    const statusMeta = mapQueueStatus(
      req.status,
      linked?.tt.status || null,
      Boolean(req.isEmergency),
      Boolean(linked?.liq)
    );
    const filterBucket = mapRequestFilterBucket(req.status, linked?.tt.status || null);

    const plateNo = activeVeh
      ? activeVeh.plateNo
      : req.borrowedPlateNo
        ? req.borrowedPlateNo
        : "PGSO Pool";

    const vehicleModel = activeVeh
      ? `${activeVeh.brand} ${activeVeh.model}`
      : req.borrowedModel || "Pool Request";

    const vehicleLabel = activeVeh
      ? `${activeVeh.plateNo} • ${activeVeh.brand} ${activeVeh.model}`
      : req.borrowedPlateNo
        ? `${req.borrowedPlateNo} • ${req.borrowedModel || "Borrowed Unit"}`
        : "PGSO Central Pool Request";

    const driverLabel = activeDrv
      ? activeDrv.fullName
      : req.borrowedDriverName || "PGSO Pool Chauffeur";

    const allocatedNum =
      parseFloat(req.estimatedFuelLiters || linked?.ris?.allocatedLiters || "0") || 0;
    const netIssuedNum = linked?.ris
      ? parseFloat(linked.ris.netIssuedLiters || "0") || 0
      : null;
    const litersNum = allocatedNum > 0 ? allocatedNum : netIssuedNum || 0;
    const fuelType = linked?.ris?.fuelType || req.fuelType || "Diesel";
    const risNetIssuedNote =
      linked?.ris && netIssuedNum !== null && Math.abs(netIssuedNum - litersNum) >= 0.05
        ? `RIS Net Issue: ${netIssuedNum.toFixed(1)} L (after tank deduction)`
        : null;

    const isPreClosed =
      filterBucket === "pending" || filterBucket === "for_revision" || filterBucket === "approved";
    const isInTransit = linked?.tt.status === "in_transit";

    return {
      id: req.id,
      requestId: req.id,
      identifier: linked?.tt.tripTicketNumber || req.requestNumber,
      requestNumber: req.requestNumber,
      tripTicketNumber: linked?.tt.tripTicketNumber || null,
      tripTicketId: linked?.tt.id || null,
      travelOrderNo:
        req.travelOrderNo || (req.isEmergency ? "FOLLOW-UP TO DUE" : "Pending TO"),
      travelOrderGroupId: req.travelOrderGroupId || null,
      requestType: req.requestType,
      isEmergency: Boolean(req.isEmergency),
      destination: req.destination,
      purpose: req.purpose,
      departureDateIso: toIsoDateOnly(req.departureDate),
      returnDateIso: toIsoDateOnly(req.returnDate),
      departureDateLabel: formatDate(req.departureDate),
      returnDateLabel: formatDate(req.returnDate),
      departureTimeLabel: `${req.departureTime || "07:30"} - ${req.returnTime || "17:00"}`,
      departureTimeRaw: req.departureTime || "07:30",
      returnTimeRaw: req.returnTime || "17:00",
      requesterName: req.requesterName,
      vehicleLabel,
      plateNo,
      vehicleModel,
      driverLabel,
      passengerCount: req.passengerCount || 1,
      fuelLabel: `${litersNum.toFixed(1)} L ${fuelType}`,
      fuelLiters: litersNum,
      fuelType,
      risNetIssuedNote,
      risNumber: linked?.ris?.risNumber || null,
      hasFuelIssued: Boolean(linked?.ris),
      travelOrderFileId: req.travelOrderFileId || null,
      borrowedPlateNo: req.borrowedPlateNo || null,
      borrowedModel: req.borrowedModel || null,
      borrowedDriverName: req.borrowedDriverName || null,
      approvalMode: req.approvalMode,
      requestStatus: req.status,
      ticketStatus: linked?.tt.status || null,
      deficiencyReason: req.deficiencyReason,
      deficiencyRemarks: req.deficiencyRemarks,
      cancellationReason:
        linked?.tt.cancellationReason ||
        (req.status === "cancelled" && (req.deficiencyRemarks || req.deficiencyReason)
          ? [req.deficiencyReason, req.deficiencyRemarks].filter(Boolean).join(" — ")
          : null),
      filterBucket,
      canCancel: isPreClosed && !isInTransit,
      canEdit: req.status === "deficiency_flagged",
      convoyPeersCount: req.travelOrderNo
        ? Math.max(0, (toSiblingCounts.get(req.travelOrderNo) || 1) - 1)
        : 0,
      ...statusMeta,
      canPrint:
        statusMeta.canPrint ||
        (req.approvalMode === "paper" && req.status === "pending_dispatch"),
    };
  });

  const countBucket = (b: RoRequestFilterBucket) =>
    requests.filter((r) => r.filterBucket === b).length;

  return {
    officeName,
    officeShort,
    userName: dbUser?.fullName || session.fullName,
    isOfficeHead: canActAsHead,
    kpis: {
      totalCount: requests.length,
      pendingCount: countBucket("pending"),
      approvedTransitCount: countBucket("approved"),
      forLiquidationCount: countBucket("for_liquidation"),
      forRevisionCount: countBucket("for_revision"),
      liquidatedCount: countBucket("liquidated"),
      cancelledCount: countBucket("cancelled"),
    },
    requests,
  };
}

/**
 * Cancels an office-owned trip request (single unit or entire shared-TO convoy)
 * when not yet dispatched/in transit/liquidated.
 */
export async function cancelRoRequestAction(input: CancelRoRequestInput) {
  const { session, officeId, officeName } = await resolveRoOfficeContext();
  const parsed = cancelRoRequestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Invalid cancellation parameters.",
    };
  }

  const [targetReq] = await db
    .select()
    .from(schema.tripRequests)
    .where(eq(schema.tripRequests.id, parsed.data.requestId));

  if (!targetReq) {
    return { success: false as const, error: "Trip request not found." };
  }

  const sameOffice =
    (officeId && targetReq.officeId === officeId) ||
    targetReq.requestingOffice.toLowerCase() === officeName.toLowerCase();
  if (!sameOffice && session.role !== "admin") {
    return {
      success: false as const,
      error: "You do not have permission to cancel another office's request.",
    };
  }

  const targets =
    parsed.data.scope === "convoy" && (targetReq.travelOrderGroupId || targetReq.travelOrderNo)
      ? await db
          .select()
          .from(schema.tripRequests)
          .where(
            and(
              targetReq.travelOrderGroupId
                ? eq(schema.tripRequests.travelOrderGroupId, targetReq.travelOrderGroupId)
                : eq(schema.tripRequests.travelOrderNo, targetReq.travelOrderNo!),
              eq(schema.tripRequests.requestingOffice, targetReq.requestingOffice)
            )
          )
      : [targetReq];

  const targetIds = targets
    .filter((t) => t.status !== "cancelled" && t.status !== "liquidated")
    .map((t) => t.id);

  if (targetIds.length === 0) {
    return {
      success: false as const,
      error: "Selected request is already cancelled or liquidated.",
    };
  }

  const linkedTts = await db
    .select({
      tt: schema.tripTickets,
      ris: schema.risIssuances,
    })
    .from(schema.tripTickets)
    .leftJoin(schema.risIssuances, eq(schema.risIssuances.tripTicketId, schema.tripTickets.id))
    .where(inArray(schema.tripTickets.tripRequestId, targetIds));

  const inTransit = linkedTts.find(
    (row) =>
      row.tt.status === "in_transit" ||
      row.tt.status === "completed_awaiting_liquidation" ||
      row.tt.status === "liquidated_closed"
  );
  if (inTransit) {
    return {
      success: false as const,
      error: `Trip ticket ${inTransit.tt.tripTicketNumber} is already in transit or completed and cannot be cancelled.`,
    };
  }

  const hasIssuedFuel = linkedTts.some((row) => Boolean(row.ris));
  if (hasIssuedFuel && !parsed.data.signedLetterFileId) {
    return {
      success: false as const,
      error:
        "Fuel/RIS has already been issued. Attach the signed cancellation letter from your Office Head before cancelling.",
    };
  }

  const savedReason =
    hasIssuedFuel && parsed.data.signedLetterFileId
      ? `${parsed.data.reason} [Signed Cancellation Letter Attached #${parsed.data.signedLetterFileId}]`
      : parsed.data.reason;

  const issuedRisByReqId = new Map<number, boolean>();
  for (const row of linkedTts) {
    if (row.ris) issuedRisByReqId.set(row.tt.tripRequestId, true);
  }

  for (const id of targetIds) {
    const reqHasRis = Boolean(issuedRisByReqId.get(id));
    await db
      .update(schema.tripRequests)
      .set({ status: "cancelled" })
      .where(eq(schema.tripRequests.id, id));

    await logTripRequestActivity({
      tripRequestId: id,
      actionType: "cancelled",
      actorName: session.fullName,
      actorRole: "Requesting Office",
      summary: reqHasRis
        ? "Trip & RIS Voided (Post-Issuance)"
        : "Request Cancelled by Office (Pre-Issuance)",
      note: savedReason,
    });
  }

  for (const row of linkedTts) {
    await db
      .update(schema.tripTickets)
      .set({
        status: row.ris ? "voided_post_issuance" : "cancelled_pre_issuance",
        cancellationReason: savedReason,
        cancelledAt: new Date(),
      })
      .where(eq(schema.tripTickets.id, row.tt.id));

    const cancelDriverIds = Array.from(
      new Set(
        [row.tt.driverId, row.tt.relayDriverId].filter(
          (id): id is number => typeof id === "number" && id > 0
        )
      )
    );
    for (const drvId of cancelDriverIds) {
      const remaining = await db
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
  }

  revalidatePath("/ro/requests");
  revalidatePath("/ro/fleet");
  revalidatePath("/dashboard");
  revalidatePath("/trip-tickets");
  revalidatePath("/drivers");

  return {
    success: true as const,
    message:
      targetIds.length > 1
        ? `Cancelled ${targetIds.length} convoy requests under ${targetReq.travelOrderNo}.`
        : `Request ${targetReq.requestNumber} has been cancelled.`,
  };
}
