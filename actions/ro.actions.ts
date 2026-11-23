"use server";

import { revalidatePath } from "next/cache";
import { and, desc, eq, gte, inArray, lte, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { formatDate } from "@/lib/format-date";
import { getOfficeShortcut } from "@/lib/format-office";
import { getEncryptedFileUrl } from "@/lib/file-security";
import { evaluateUnitAndDriverReadiness } from "@/lib/fleet-readiness";
import { parseDeficiencyIssues } from "@/lib/deficiency-issues";
import {
  getTripRequestActivityLogs,
  logTripRequestActivity,
} from "@/lib/trip-request-activity";
import {
  appointOicSchema,
  cancelRoRequestSchema,
  returnRoRequestSchema,
  revokeOicSchema,
  roNewRequestSchema,
  updateSignatureStampSchema,
  type AppointOicInput,
  type CancelRoRequestInput,
  type ReturnRoRequestInput,
  type RoNewRequestInput,
} from "@/schemas/ro-request.schema";
import type {
  RoApprovalQueueItem,
  RoApprovalsPageData,
  RoDashboardData,
  RoDriverOption,
  RoFleetBookingRecord,
  RoFleetDriverRecord,
  RoFleetUnit,
  RoFleetVehicleRecord,
  RoMyFleetPageData,
  RoMyRequestsPageData,
  RoNewRequestOptions,
  RoOicDelegationLogItem,
  RoOicPageData,
  RoQueueItem,
  RoRequestDetailViewData,
  RoRequestEditFileMeta,
  RoRequestEditPayload,
  RoRequestFilterBucket,
  RoRequestRecord,
  RoSubmittedBatchSummary,
  RoVehicleOption,
} from "@/types/ro.types";

const endorseRequestSchema = z.object({
  requestId: z.number({ message: "Request ID is required" }).positive(),
});

function toIsoDateOnly(val: unknown): string {
  if (!val) return "";
  if (val instanceof Date) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, "0");
    const d = String(val.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  const str = String(val).trim();
  const match = str.match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : str;
}

function mapQueueStatus(
  reqStatus: schema.TripRequest["status"],
  ttStatus: schema.TripTicket["status"] | null,
  isEmergency: boolean
): Pick<
  RoQueueItem,
  | "statusLabel"
  | "statusSubtext"
  | "statusTone"
  | "needsLiquidation"
  | "canPrint"
  | "needsRevision"
  | "canEndorse"
> {
  if (reqStatus === "deficiency_flagged") {
    return {
      statusLabel: "Needs Revision",
      statusSubtext: "Returned by PGSO",
      statusTone: "destructive",
      needsLiquidation: false,
      canPrint: false,
      needsRevision: true,
      canEndorse: false,
    };
  }
  if (reqStatus === "pending_office_head") {
    return {
      statusLabel: "Waiting Office Head",
      statusSubtext: "Endorsement required",
      statusTone: "amber",
      needsLiquidation: false,
      canPrint: false,
      needsRevision: false,
      canEndorse: true,
    };
  }
  if (reqStatus === "pending_executive") {
    return {
      statusLabel: "Waiting GO / PA",
      statusSubtext: "Executive sign-off",
      statusTone: "primary",
      needsLiquidation: false,
      canPrint: false,
      needsRevision: false,
      canEndorse: false,
    };
  }
  if (ttStatus === "completed_awaiting_liquidation") {
    return {
      statusLabel: "For Liquidation",
      statusSubtext: "Encode fuel & rating",
      statusTone: "primary",
      needsLiquidation: true,
      canPrint: true,
      needsRevision: false,
      canEndorse: false,
    };
  }
  if (ttStatus === "liquidated_closed" || reqStatus === "liquidated") {
    return {
      statusLabel: "Liquidated",
      statusSubtext: "COA Closed",
      statusTone: "emerald",
      needsLiquidation: false,
      canPrint: true,
      needsRevision: false,
      canEndorse: false,
    };
  }
  if (ttStatus === "in_transit" || ttStatus === "scheduled" || reqStatus === "dispatched") {
    return {
      statusLabel: ttStatus === "in_transit" ? "Approved / In Transit" : "Approved / Scheduled",
      statusSubtext: "Ready for mission",
      statusTone: "emerald",
      needsLiquidation: false,
      canPrint: true,
      needsRevision: false,
      canEndorse: false,
    };
  }
  if (reqStatus === "cancelled" || ttStatus === "cancelled_pre_issuance" || ttStatus === "voided_post_issuance") {
    return {
      statusLabel: "Cancelled",
      statusSubtext: "Closed without dispatch",
      statusTone: "muted",
      needsLiquidation: false,
      canPrint: false,
      needsRevision: false,
      canEndorse: false,
    };
  }
  return {
    statusLabel: isEmergency ? "Urgent Pending PGSO" : "Pending PGSO",
    statusSubtext: "For RIS stamping",
    statusTone: "amber",
    needsLiquidation: false,
    canPrint: false,
    needsRevision: false,
    canEndorse: false,
  };
}

function resolveDraftNextStatus(
  draft: Pick<
    schema.TripRequest,
    "approvalMode" | "isEmergency" | "officeHeadApprovedAt" | "executiveApprovedAt"
  >
): "pending_dispatch" | "pending_office_head" | "pending_executive" {
  if (draft.approvalMode === "paper") {
    return "pending_dispatch";
  }
  if (!draft.officeHeadApprovedAt) {
    return "pending_office_head";
  }
  if (!draft.executiveApprovedAt) {
    return "pending_executive";
  }
  return "pending_dispatch";
}

async function releaseOfficeDraftBatches(
  officeWhere: ReturnType<typeof eq> | ReturnType<typeof or>
) {
  const draftRows = await db
    .select()
    .from(schema.tripRequests)
    .where(and(officeWhere, eq(schema.tripRequests.status, "draft")));

  for (const draft of draftRows) {
    await db
      .update(schema.tripRequests)
      .set({ status: resolveDraftNextStatus(draft) })
      .where(eq(schema.tripRequests.id, draft.id));
  }
}

/**
 * Loads isolated Requesting Office dashboard data strictly scoped to the signed-in user's office.
 */
export async function getRoDashboardDataAction(): Promise<RoDashboardData> {
  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    throw new Error("Database connection unavailable");
  }

  const session = await getSession();
  if (!session) {
    throw new Error("Unauthorized session");
  }

  const [dbUser] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, session.id));

  const officeName = dbUser?.capitolOffice || session.capitolOffice || "Provincial General Services Office (PGSO)";
  const officeShort = getOfficeShortcut(officeName);

  // Match office record if officeId wasn't directly linked
  let officeId = dbUser?.officeId || null;
  if (!officeId) {
    const allOffices = await db.select().from(schema.offices);
    const matched = allOffices.find(
      (o) =>
        o.officeName.toLowerCase() === officeName.toLowerCase() ||
        (o.shortCode && o.shortCode.toLowerCase() === officeShort.toLowerCase())
    );
    officeId = matched?.id || null;
  }

  // Check active OIC delegation for current user
  const todayStr = toIsoDateOnly(new Date());
  const activeOic = await db
    .select()
    .from(schema.officeHeadDelegations)
    .where(
      and(
        eq(schema.officeHeadDelegations.oicUserId, session.id),
        eq(schema.officeHeadDelegations.status, "active"),
        lte(schema.officeHeadDelegations.startDate, new Date(todayStr)),
        gte(schema.officeHeadDelegations.endDate, new Date(todayStr))
      )
    );
  const canActAsHead = Boolean(dbUser?.isOfficeHead || session.isOfficeHead || activeOic.length > 0);

  // Office isolation filter on trip_requests
  const officeWhere = officeId
    ? or(
        eq(schema.tripRequests.officeId, officeId),
        eq(schema.tripRequests.requestingOffice, officeName)
      )
    : eq(schema.tripRequests.requestingOffice, officeName);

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
    .where(officeWhere)
    .orderBy(desc(schema.tripRequests.createdAt));

  const reqIds = reqRows.map((r) => r.req.id);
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

  const toSiblingCounts = new Map<string, number>();
  for (const { req } of reqRows) {
    if (req.travelOrderNo && req.status !== "cancelled" && req.status !== "draft") {
      toSiblingCounts.set(req.travelOrderNo, (toSiblingCounts.get(req.travelOrderNo) || 0) + 1);
    }
  }

  const allQueueItems: RoQueueItem[] = reqRows.map(({ req, veh, drv }) => {
    const linked = ttMap.get(req.id);
    const activeVeh = linked?.veh || veh;
    const activeDrv = linked?.drv || drv;
    const statusMeta = mapQueueStatus(
      req.status,
      linked?.tt.status || null,
      Boolean(req.isEmergency)
    );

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
        : "PGSO Pool Request";
    const driverLabel = activeDrv
      ? activeDrv.fullName
      : req.borrowedDriverName || "PGSO Pool Chauffeur";

    const litersStr = linked?.ris?.netIssuedLiters || req.estimatedFuelLiters || "0.0";
    const fuelType = linked?.ris?.fuelType || req.fuelType || "Diesel";
    const bucket = mapRequestFilterBucket(req.status, linked?.tt.status || null);
    const isPreClosed =
      bucket === "pending" || bucket === "for_revision" || bucket === "approved";
    const isInTransit = linked?.tt.status === "in_transit";

    return {
      id: req.id,
      requestId: req.id,
      identifier: linked?.tt.tripTicketNumber || req.requestNumber,
      requestNumber: req.requestNumber,
      tripTicketNumber: linked?.tt.tripTicketNumber || null,
      travelOrderNo: req.travelOrderNo || (req.isEmergency ? "Follow-Up TO Due" : "Pending TO"),
      departureDate: toIsoDateOnly(req.departureDate),
      dateLabel: formatDate(req.departureDate),
      destination: req.destination,
      purpose: req.purpose,
      requesterName: req.requesterName,
      vehicleLabel,
      plateNo,
      vehicleModel,
      driverLabel,
      fuelLabel: `${litersStr} L ${fuelType}`,
      requestType: req.requestType,
      isEmergency: Boolean(req.isEmergency),
      risNumber: linked?.ris?.risNumber || null,
      approvalMode: req.approvalMode,
      requestStatus: req.status,
      ticketStatus: linked?.tt.status || null,
      hasFuelIssued: Boolean(linked?.ris),
      canCancel: isPreClosed && !isInTransit,
      canEdit:
        req.status === "pending_office_head" ||
        req.status === "deficiency_flagged" ||
        (req.approvalMode === "paper" && req.status === "pending_dispatch"),
      convoyPeersCount: req.travelOrderNo
        ? Math.max(0, (toSiblingCounts.get(req.travelOrderNo) || 1) - 1)
        : 0,
      deficiencyReason: req.deficiencyReason,
      deficiencyRemarks: req.deficiencyRemarks,
      ...statusMeta,
    };
  });

  const officeRequests = allQueueItems.filter(
    (item) => item.requestStatus !== "pending_office_head" && item.requestStatus !== "draft"
  );
  const approvalQueue = canActAsHead
    ? allQueueItems.filter((item) => item.requestStatus === "pending_office_head")
    : [];

  // Dedicated fleet strictly filtered to this office
  const allVehicles = await db.select().from(schema.vehicles);
  const officeVehicles = allVehicles.filter(
    (v) =>
      v.assignedOffice.toLowerCase() === officeName.toLowerCase() ||
      getOfficeShortcut(v.assignedOffice).toLowerCase() === officeShort.toLowerCase()
  );

  const activePlates = new Set(
    ttRows
      .filter((r) => r.tt.status === "in_transit" || r.tt.status === "scheduled")
      .map((r) => r.veh?.plateNo)
      .filter(Boolean)
  );

  const dedicatedFleet: RoFleetUnit[] = officeVehicles.map((v) => {
    const isOnTrip = activePlates.has(v.plateNo);
    return {
      id: v.id,
      plateNo: v.plateNo,
      model: `${v.brand} ${v.model}`,
      vehicleType: v.vehicleType,
      fuelType: v.fuelType,
      operationalStatus: isOnTrip ? "On Trip" : v.status === "under_repair" ? "Under Repair" : "Standby",
      ltoStatusLabel:
        v.status === "exempt_active"
          ? "LTO Exempt"
          : v.status === "compliant_active"
            ? "LTO Valid"
            : v.status === "expiring_soon"
              ? "Expiring Soon"
              : "Compliance Hold",
      odometerKm: v.odometerKm || 0,
      fuelBalanceLiters: v.fuelBalanceLiters || "0.0",
    };
  });

  // Fuel rate from settings + current month usage
  const settingsRows = await db.select().from(schema.systemSettings);
  const dieselRateStr =
    settingsRows.find((s) => s.settingKey === "fuel_price_diesel")?.value || "68.50";
  const dieselRate = parseFloat(dieselRateStr) || 68.5;

  const now = new Date();
  const currentMonthIdx = now.getMonth();
  const currentYear = now.getFullYear();
  const monthLabel = now.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const thisMonthTts = ttRows.filter((row) => {
    const dt = row.tt.departureDateTime || row.tt.createdAt;
    if (!dt) return false;
    const d = new Date(dt);
    return d.getMonth() === currentMonthIdx && d.getFullYear() === currentYear;
  });

  const litersConsumed = thisMonthTts.reduce((sum, r) => {
    const actual = parseFloat(r.liq?.actualFuelConsumedLiters || "");
    const issued = parseFloat(r.ris?.netIssuedLiters || "0");
    return sum + (isNaN(actual) ? issued : actual);
  }, 0);

  const pendingLiq = officeRequests.find((r) => r.needsLiquidation);

  const activeScheduledCount = officeRequests.filter(
    (r) =>
      r.ticketStatus === "in_transit" ||
      r.ticketStatus === "scheduled" ||
      r.requestStatus === "dispatched"
  ).length;
  const dueLiquidationCount = officeRequests.filter((r) => r.needsLiquidation).length;
  const needsRevisionCount = officeRequests.filter((r) => r.needsRevision).length;

  const activeOicRow = activeOic[0] || null;
  const actingAsOic = Boolean(!dbUser?.isOfficeHead && activeOicRow);
  const isPermanentHead = Boolean(dbUser?.isOfficeHead || session.isOfficeHead);

  let activeOicSummary: RoDashboardData["activeOicSummary"] = null;
  const officeDelegations = officeId
    ? await db
        .select()
        .from(schema.officeHeadDelegations)
        .where(eq(schema.officeHeadDelegations.officeId, officeId))
        .orderBy(desc(schema.officeHeadDelegations.createdAt))
    : [];

  const liveOic = officeDelegations.find(
    (d) =>
      (d.status === "active" || d.status === "scheduled") &&
      toIsoDateOnly(d.endDate) >= todayStr
  );

  if (liveOic) {
    const [oicUser] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, liveOic.oicUserId));
    if (oicUser) {
      activeOicSummary = {
        id: liveOic.id,
        oicName: oicUser.fullName,
        oicEmployeeId: oicUser.employeeId,
        windowLabel: `${formatDate(liveOic.startDate)} – ${formatDate(liveOic.endDate)}`,
        reason: liveOic.reason,
        status: liveOic.status,
      };
    }
  }

  const endorsedThisMonthCount = reqRows.filter(({ req }) => {
    if (!req.officeHeadApprovedAt) return false;
    const d = new Date(req.officeHeadApprovedAt);
    return d.getMonth() === currentMonthIdx && d.getFullYear() === currentYear;
  }).length;

  return {
    officeName,
    officeShort,
    userName: dbUser?.fullName || session.fullName,
    userPosition: dbUser?.position || (isPermanentHead ? "Department Head" : "Staff Personnel"),
    isOfficeHead: canActAsHead,
    isPermanentHead,
    actingAsOic,
    signatureImageUrl: dbUser?.signatureImageId
      ? getEncryptedFileUrl(dbUser.signatureImageId, { scope: "trip_ticket_doc" })
      : null,
    activeOicSummary,
    kpis: {
      activeScheduledCount,
      actionRequiredCount: dueLiquidationCount + needsRevisionCount,
      dueLiquidationCount,
      needsRevisionCount,
      forHeadApprovalCount: approvalQueue.length,
      endorsedThisMonthCount,
      dedicatedFleetCount: dedicatedFleet.length,
      standbyFleetCount: dedicatedFleet.filter((v) => v.operationalStatus === "Standby").length,
      dispatchedFleetCount: dedicatedFleet.filter((v) => v.operationalStatus === "On Trip").length,
    },
    officeRequests,
    approvalQueue,
    dedicatedFleet,
    fuelSummary: {
      monthLabel,
      dispatchesCount: thisMonthTts.length,
      litersConsumed,
      totalCostPeso: litersConsumed * dieselRate,
      dieselRate,
      pendingLiquidationTicketNo: pendingLiq?.tripTicketNumber || null,
      pendingLiquidationDestination: pendingLiq?.destination || null,
    },
  };
}

/**
 * Endorses a staff-submitted request belonging to the same office when acting as Office Head / OIC.
 */
export async function endorseRoOfficeHeadAction(input: { requestId: number }) {
  const { session, officeId, officeName, canActAsHead } =
    await resolveRoOfficeContext();
  if (session.role !== "ro" && session.role !== "admin") {
    return { success: false, error: "Unauthorized." };
  }

  const parsed = endorseRequestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid request ID",
    };
  }

  if (!canActAsHead && session.role !== "admin") {
    return {
      success: false,
      error: "Only the Department Head or active OIC can endorse requests.",
    };
  }

  const [req] = await db
    .select()
    .from(schema.tripRequests)
    .where(eq(schema.tripRequests.id, parsed.data.requestId));

  if (!req) {
    return { success: false, error: "Trip request not found." };
  }

  const sameOffice =
    (officeId && req.officeId === officeId) ||
    req.requestingOffice.toLowerCase() === officeName.toLowerCase();
  if (!sameOffice && session.role !== "admin") {
    return {
      success: false,
      error: "You cannot endorse requests belonging to another office.",
    };
  }

  const nextStatus =
    req.approvalMode === "paper" ? "pending_dispatch" : "pending_executive";

  await db
    .update(schema.tripRequests)
    .set({
      officeHeadApprovedById: session.id,
      officeHeadApprovedAt: new Date(),
      status: nextStatus,
      deficiencyReason: null,
      deficiencyRemarks: null,
    })
    .where(eq(schema.tripRequests.id, req.id));

  revalidatePath("/dashboard");
  revalidatePath("/ro/approvals");
  revalidatePath("/ro/requests");
  revalidatePath("/go/approvals");
  revalidatePath("/trip-tickets");
  revalidatePath(`/ro/requests/${encodeURIComponent(req.requestNumber)}`);

  await logTripRequestActivity({
    tripRequestId: req.id,
    actionType: "endorsed",
    actorName: session.fullName,
    actorRole: "Office Head",
    summary: "Endorsed by Office Head",
    note:
      nextStatus === "pending_dispatch"
        ? "Forwarded to PGSO TTP Queue (Paper Routing)"
        : "Forwarded to Governor / PA Executive Queue",
  });

  return {
    success: true,
    message: `${req.requestNumber} endorsed by Office Head.`,
  };
}

/**
 * Loads Requesting Office identity, dedicated fleet, office drivers, fuel rates,
 * and next office control number sequence for the New Request wizard.
 */
export async function getRoNewRequestOptionsAction(): Promise<RoNewRequestOptions> {
  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    throw new Error("Database connection unavailable");
  }

  const session = await getSession();
  if (!session) {
    throw new Error("Unauthorized session");
  }

  const [dbUser] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, session.id));

  const officeName =
    dbUser?.capitolOffice || session.capitolOffice || "Provincial General Services Office (PGSO)";
  const officeShort = getOfficeShortcut(officeName);

  let officeId = dbUser?.officeId || null;
  if (!officeId) {
    const allOffices = await db.select().from(schema.offices);
    const matched = allOffices.find(
      (o) =>
        o.officeName.toLowerCase() === officeName.toLowerCase() ||
        (o.shortCode && o.shortCode.toLowerCase() === officeShort.toLowerCase())
    );
    officeId = matched?.id || null;
  }

  const todayStr = toIsoDateOnly(new Date());
  const activeOic = await db
    .select()
    .from(schema.officeHeadDelegations)
    .where(
      and(
        eq(schema.officeHeadDelegations.oicUserId, session.id),
        eq(schema.officeHeadDelegations.status, "active"),
        lte(schema.officeHeadDelegations.startDate, new Date(todayStr)),
        gte(schema.officeHeadDelegations.endDate, new Date(todayStr))
      )
    );
  const isOfficeHead = Boolean(
    dbUser?.isOfficeHead || session.isOfficeHead || activeOic.length > 0
  );

  // Find office head name for COA signatory preview
  const officeUsers = await db
    .select()
    .from(schema.users)
    .where(
      officeId
        ? or(eq(schema.users.officeId, officeId), eq(schema.users.capitolOffice, officeName))
        : eq(schema.users.capitolOffice, officeName)
    );

  const officeHeadUser = officeUsers.find((u) => u.isOfficeHead && u.isActive);
  const officeHeadName = officeHeadUser?.fullName || dbUser?.fullName || session.fullName;

  // Dedicated vehicles scoped strictly to this office
  const allVehicles = await db.select().from(schema.vehicles);
  const matchedVehicles = allVehicles.filter(
    (v) =>
      (officeId && v.officeId === officeId) ||
      v.assignedOffice.toLowerCase() === officeName.toLowerCase() ||
      getOfficeShortcut(v.assignedOffice).toLowerCase() === officeShort.toLowerCase()
  );

  const officeVehicles: RoVehicleOption[] = matchedVehicles.map((v) => ({
    id: v.id,
    plateNo: v.plateNo,
    brand: v.brand,
    model: v.model,
    vehicleType: v.vehicleType,
    fuelType: v.fuelType,
    status: v.status,
    odometerKm: v.odometerKm || 0,
    fuelBalanceLiters: v.fuelBalanceLiters || "0.0",
    ltoExpiryLabel:
      v.status === "exempt_active"
        ? "LTO Exempt"
        : v.status === "compliant_active"
          ? "LTO Valid"
          : v.status === "expiring_soon"
            ? "Expiring Soon"
            : "Compliance Hold",
  }));

  // Active available drivers (prefer dedicated office drivers, fall back to Capitol pool roster)
  const allDrivers = await db
    .select()
    .from(schema.users)
    .where(
      and(
        or(eq(schema.users.role, "driver"), eq(schema.users.isDriver, true)),
        eq(schema.users.isActive, true)
      )
    );

  const availableDrivers = allDrivers.filter((d) => d.dutyStatus !== "on_leave");

  const scopedDrivers = availableDrivers.filter(
    (d) =>
      (officeId && d.officeId === officeId) ||
      d.capitolOffice.toLowerCase() === officeName.toLowerCase() ||
      getOfficeShortcut(d.capitolOffice).toLowerCase() === officeShort.toLowerCase()
  );

  const driversToUse = scopedDrivers.length > 0 ? scopedDrivers : availableDrivers;

  const officeDrivers: RoDriverOption[] = driversToUse.map((d) => {
    const expiryIso = d.licenseExpiry ? toIsoDateOnly(d.licenseExpiry) : "";
    const isLicenseExpired = Boolean(expiryIso && expiryIso < todayStr);
    return {
      id: d.id,
      fullName: d.fullName,
      employeeId: d.employeeId,
      dutyStatus: d.dutyStatus,
      licenseNo: d.licenseNo || null,
      licenseType: d.licenseType || null,
      licenseExpiryLabel: d.licenseExpiry ? formatDate(d.licenseExpiry) : "Valid on File",
      isLicenseExpired,
      employmentType: d.employmentType || null,
    };
  });

  // Determine next office sequence number preview
  const existingReqs = await db
    .select({ id: schema.tripRequests.id })
    .from(schema.tripRequests)
    .where(
      officeId
        ? or(
            eq(schema.tripRequests.officeId, officeId),
            eq(schema.tripRequests.requestingOffice, officeName)
          )
        : eq(schema.tripRequests.requestingOffice, officeName)
    );

  const settingsRows = await db.select().from(schema.systemSettings);
  const dieselRate =
    parseFloat(settingsRows.find((s) => s.settingKey === "fuel_price_diesel")?.value || "68.50") ||
    68.5;
  const gasolineRate =
    parseFloat(
      settingsRows.find((s) => s.settingKey === "fuel_price_gasoline")?.value || "66.20"
    ) || 66.2;

  return {
    officeId,
    officeName,
    officeShort,
    userName: dbUser?.fullName || session.fullName,
    userPosition: dbUser?.position || "Department Staff",
    isOfficeHead,
    officeHeadName,
    nextSequenceNumber: existingReqs.length + 1,
    yearShort: String(new Date().getFullYear()).slice(-2),
    dieselRate,
    gasolineRate,
    officeVehicles,
    officeDrivers,
  };
}

async function validateRoRequestGuards(
  options: RoNewRequestOptions,
  data: RoNewRequestInput,
  excludeRequestId?: number
): Promise<string | null> {
  const holdStatuses = new Set(["unserviceable", "under_repair", "condemned", "inactive"]);
  if (data.vehicleSource === "own") {
    for (const unit of data.ownUnits) {
      const veh = options.officeVehicles.find((v) => v.id === unit.vehicleId);
      if (veh && (holdStatuses.has(veh.status) || veh.ltoExpiryLabel === "Compliance Hold")) {
        return `${veh.plateNo} is on Compliance Hold and cannot be dispatched.`;
      }
    }
  } else if (data.vehicleSource === "pool" && data.poolProvision === "driver") {
    for (const unit of data.poolUnits) {
      const veh = unit.vehicleId
        ? options.officeVehicles.find((v) => v.id === unit.vehicleId)
        : null;
      if (veh && (holdStatuses.has(veh.status) || veh.ltoExpiryLabel === "Compliance Hold")) {
        return `${veh.plateNo} is on Compliance Hold and cannot be dispatched.`;
      }
    }
  }

  const chosenVehicleIds: number[] = [];
  const chosenDriverIds: number[] = [];

  if (data.vehicleSource === "own") {
    for (const u of data.ownUnits) {
      if (u.vehicleId > 0) chosenVehicleIds.push(u.vehicleId);
      if (u.driverId > 0) chosenDriverIds.push(u.driverId);
    }
  } else if (data.vehicleSource === "pool") {
    for (const u of data.poolUnits) {
      if (data.poolProvision === "driver" && u.vehicleId && u.vehicleId > 0) {
        chosenVehicleIds.push(u.vehicleId);
      }
      if (data.poolProvision === "vehicle" && u.driverId && u.driverId > 0) {
        chosenDriverIds.push(u.driverId);
      }
    }
  } else {
    for (const u of data.borrowedUnits) {
      if (u.driverSource === "own" && u.driverId && u.driverId > 0) {
        chosenDriverIds.push(u.driverId);
      }
    }
  }

  if (new Set(chosenVehicleIds).size !== chosenVehicleIds.length) {
    return "Duplicate vehicle selected across units in this request.";
  }
  if (new Set(chosenDriverIds).size !== chosenDriverIds.length) {
    return "Duplicate driver selected across units in this request.";
  }

  for (const drvId of chosenDriverIds) {
    const drv = options.officeDrivers.find((d) => d.id === drvId);
    if (drv?.isLicenseExpired) {
      return `Driver ${drv.fullName}'s license is expired (${drv.licenseExpiryLabel}) and cannot be assigned.`;
    }
  }

  if (chosenVehicleIds.length > 0 || chosenDriverIds.length > 0) {
    const activeReqs = await db
      .select({
        req: schema.tripRequests,
        tt: schema.tripTickets,
      })
      .from(schema.tripRequests)
      .leftJoin(schema.tripTickets, eq(schema.tripTickets.tripRequestId, schema.tripRequests.id))
      .where(
        inArray(schema.tripRequests.status, [
          "pending_office_head",
          "pending_executive",
          "pending_dispatch",
          "approved",
          "dispatched",
          "deficiency_flagged",
        ])
      );

    for (const row of activeReqs) {
      if (excludeRequestId && row.req.id === excludeRequestId) continue;
      const existingStart = toIsoDateOnly(row.req.departureDate);
      const existingEnd = toIsoDateOnly(row.req.returnDate) || existingStart;
      if (!existingStart) continue;
      const overlaps =
        data.departureDate <= existingEnd && data.returnDate >= existingStart;
      if (!overlaps) continue;

      const bookedVehId = row.tt?.vehicleId ?? row.req.requestedVehicleId;
      const bookedDrvId = row.tt?.driverId ?? row.req.requestedDriverId;
      const refLabel = row.tt?.tripTicketNumber || row.req.requestNumber;

      if (bookedVehId && chosenVehicleIds.includes(bookedVehId)) {
        const veh = options.officeVehicles.find((v) => v.id === bookedVehId);
        return `Schedule Conflict: ${veh?.plateNo || "Selected vehicle"} already has a booking (${refLabel}) overlapping ${formatDate(existingStart)}.`;
      }
      if (bookedDrvId && chosenDriverIds.includes(bookedDrvId)) {
        const drv = options.officeDrivers.find((d) => d.id === bookedDrvId);
        return `Schedule Conflict: ${drv?.fullName || "Selected driver"} is already assigned to ${refLabel} overlapping ${formatDate(existingStart)}.`;
      }
    }
  }

  return null;
}

function resolveRoRequestUnitFields(
  options: RoNewRequestOptions,
  data: RoNewRequestInput,
  idx: number,
  totalUnitsCount: number
) {
  let mappedType: "pgso_pool" | "own_vehicle" | "borrowed_unit" | "convoy" | "emergency" =
    data.isEmergency ? "emergency" : "pgso_pool";
  let requestedVehicleId: number | null = null;
  let requestedDriverId: number | null = null;
  let borrowedLendingOffice: string | null = null;
  let borrowedPlateNo: string | null = null;
  let borrowedModel: string | null = null;
  let borrowedDriverName: string | null = null;
  let agreementFileId: number | null = null;
  let orcrFileId: number | null = null;
  let driverLicenseFileId: number | null = null;
  let unitFuelLiters = "0.0";
  let unitFuelType = "Diesel";
  let purposeExtra = "";
  let vehicleText = `Unit #${idx + 1}`;
  let driverText = "Office Driver";

  if (data.vehicleSource === "own") {
    const unit = data.ownUnits[idx];
    const veh = options.officeVehicles.find((v) => v.id === unit.vehicleId);
    const drv = options.officeDrivers.find((d) => d.id === unit.driverId);
    mappedType = data.isEmergency ? "emergency" : totalUnitsCount > 1 ? "convoy" : "own_vehicle";
    requestedVehicleId = unit.vehicleId;
    requestedDriverId = unit.driverId;
    unitFuelLiters = unit.fuelLiters;
    unitFuelType = veh?.fuelType || "Diesel";
    vehicleText = veh ? `${veh.plateNo} (${veh.brand} ${veh.model})` : `Unit #${idx + 1}`;
    driverText = drv ? drv.fullName : "Office Driver";
  } else if (data.vehicleSource === "pool") {
    const unit = data.poolUnits[idx];
    mappedType = data.isEmergency
      ? "emergency"
      : totalUnitsCount > 1
        ? "convoy"
        : "pgso_pool";
    unitFuelLiters = unit.fuelLiters;

    if (data.poolProvision === "driver" && unit.vehicleId) {
      const veh = options.officeVehicles.find((v) => v.id === unit.vehicleId);
      requestedVehicleId = unit.vehicleId;
      unitFuelType = veh?.fuelType || "Diesel";
      vehicleText = veh ? `${veh.plateNo} (${veh.brand} ${veh.model})` : "Office Vehicle";
      driverText = "Pending PGSO TTP Driver Assignment";
      purposeExtra = ` [Pool Driver Only • Terrain: ${data.poolTerrain || "Standard"} • Reason: ${data.poolReason || ""}]`;
    } else if (data.poolProvision === "vehicle" && unit.driverId) {
      const drv = options.officeDrivers.find((d) => d.id === unit.driverId);
      requestedDriverId = unit.driverId;
      vehicleText = `Requested: ${unit.preferredVehicleType || "Pool Van"} (${unit.seaterCount || 8}-Seater • Pending TTP Assignment)`;
      driverText = drv ? `${drv.fullName} (Office Driver)` : "Office Driver";
      purposeExtra = ` [Pool Vehicle Only • ${unit.seaterCount || 8} seats • Terrain: ${data.poolTerrain || "Standard"} • Reason: ${data.poolReason || ""}]`;
    } else {
      vehicleText = `Requested: ${unit.preferredVehicleType || "Pool Van"} (${unit.seaterCount || 8}-Seater • Pending TTP Assignment)`;
      driverText = "Pending PGSO TTP Driver Assignment";
      purposeExtra = ` [Pool Both • ${unit.seaterCount || 8} seats${unit.cargoSpecs ? ` • Cargo: ${unit.cargoSpecs}` : ""} • Terrain: ${data.poolTerrain || "Standard"} • Reason: ${data.poolReason || ""}]`;
    }
  } else {
    const unit = data.borrowedUnits[idx];
    mappedType = data.isEmergency ? "emergency" : "borrowed_unit";
    borrowedLendingOffice = unit.lendingOffice;
    borrowedPlateNo = unit.plateNo.toUpperCase();
    borrowedModel = `${unit.model} (${unit.vehicleType})`;
    agreementFileId = unit.agreementFileId || null;
    orcrFileId = unit.orcrFileId || null;
    driverLicenseFileId = unit.driverLicenseFileId || null;
    unitFuelLiters = unit.fuelLiters;

    if (unit.driverSource === "own" && unit.driverId) {
      const drv = options.officeDrivers.find((d) => d.id === unit.driverId);
      requestedDriverId = unit.driverId;
      borrowedDriverName = drv?.fullName || null;
      driverText = drv ? `${drv.fullName} (Office Driver)` : "Office Driver";
    } else {
      borrowedDriverName = unit.externalDriverName || null;
      driverText = unit.externalDriverName || "External Driver";
    }
    vehicleText = `${borrowedPlateNo} (${unit.model} • ${unit.lendingOffice})`;
  }

  const fullPurpose = data.isEmergency
    ? `${data.purpose.trim()}${purposeExtra} [Urgent Justification: ${data.urgentReason?.trim() || ""}]`
    : `${data.purpose.trim()}${purposeExtra}`;

  return {
    mappedType,
    requestedVehicleId,
    requestedDriverId,
    borrowedLendingOffice,
    borrowedPlateNo,
    borrowedModel,
    borrowedDriverName,
    agreementFileId,
    orcrFileId,
    driverLicenseFileId,
    unitFuelLiters,
    unitFuelType,
    fullPurpose,
    vehicleText,
    driverText,
  };
}

/**
 * Saves an RO trip request batch under status "draft" so multiple requests sharing the same
 * Travel Order ("Request with Same TO") are released to PGSO simultaneously when finalized.
 */
export async function submitRoRequestAction(input: RoNewRequestInput): Promise<{
  success: boolean;
  error?: string;
  summary?: RoSubmittedBatchSummary;
}> {
  const session = await getSession();
  if (!session || (session.role !== "ro" && session.role !== "admin")) {
    return { success: false, error: "Unauthorized session." };
  }

  const parsed = roNewRequestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Please review highlighted fields.",
    };
  }

  const data = parsed.data;
  const options = await getRoNewRequestOptionsAction();

  const guardError = await validateRoRequestGuards(options, data);
  if (guardError) {
    return { success: false, error: guardError };
  }

  const prefix = options.officeShort || "RO";
  const yearShort = options.yearShort;

  const existingCountRows = await db
    .select({ id: schema.tripRequests.id })
    .from(schema.tripRequests);
  const baseSeq = Math.max(options.nextSequenceNumber, existingCountRows.length + 1);

  const passengerNames = data.officials
    .map((o) => `${o.name} (${o.designation})`)
    .join("; ");
  const passengerCount = data.officials.length;
  const travelOrderNo = data.isEmergency
    ? data.travelOrderNo?.trim() || "FOLLOW-UP TO DUE"
    : data.travelOrderNo?.trim() || "";

  const requestNumbers: string[] = [];
  const vehicleSummary: string[] = [];
  const driverSummary: string[] = [];
  let totalLiters = 0;
  let primaryFuelType = "Diesel";

  const activeUnits =
    data.vehicleSource === "own"
      ? data.ownUnits
      : data.vehicleSource === "pool"
        ? data.poolUnits
        : data.borrowedUnits;

  for (let idx = 0; idx < activeUnits.length; idx++) {
    const seqStr = String(baseSeq + idx).padStart(4, "0");
    const uniqueSuffix = Date.now().toString().slice(-3);
    const requestNumber = `${prefix}-${yearShort}-${seqStr}`;
    const candidateReqNo = existingCountRows.length > 0 ? requestNumber : `${prefix}-${yearShort}-${uniqueSuffix}${idx}`;

    // Guarantee unique request_number against existing rows
    const [collision] = await db
      .select({ id: schema.tripRequests.id })
      .from(schema.tripRequests)
      .where(eq(schema.tripRequests.requestNumber, candidateReqNo));
    const finalRequestNumber = collision
      ? `${prefix}-${yearShort}-${String((baseSeq + idx + parseInt(uniqueSuffix, 10)) % 99999).padStart(5, "0")}`
      : candidateReqNo;

    requestNumbers.push(finalRequestNumber);

    const unitResolved = resolveRoRequestUnitFields(
      options,
      data,
      idx,
      activeUnits.length
    );

    vehicleSummary.push(unitResolved.vehicleText);
    driverSummary.push(unitResolved.driverText);
    primaryFuelType = unitResolved.unitFuelType;
    totalLiters += parseFloat(unitResolved.unitFuelLiters) || 0;

    const [insertedReq] = await db
      .insert(schema.tripRequests)
      .values({
        requestNumber: finalRequestNumber,
        requestType: unitResolved.mappedType,
        officeId: options.officeId,
        requestingOffice: options.officeName,
        requesterName: options.userName,
        purpose: unitResolved.fullPurpose,
        destination: data.destination.trim(),
        departureDate: new Date(data.departureDate),
        departureTime: data.departureTime,
        returnDate: new Date(data.returnDate),
        returnTime: data.returnTime,
        passengerCount,
        passengerNames,
        requestedVehicleId: unitResolved.requestedVehicleId,
        requestedDriverId: unitResolved.requestedDriverId,
        borrowedLendingOffice: unitResolved.borrowedLendingOffice,
        borrowedPlateNo: unitResolved.borrowedPlateNo,
        borrowedModel: unitResolved.borrowedModel,
        borrowedDriverName: unitResolved.borrowedDriverName,
        travelOrderNo: data.isEmergency ? null : travelOrderNo,
        approvalMode: data.approvalMode,
        isCivilianLending: false,
        officeHeadApprovedById: options.isOfficeHead ? session.id : null,
        officeHeadApprovedAt: options.isOfficeHead ? new Date() : null,
        executiveApprovedByTitle: data.approvingAuthority || null,
        travelOrderFileId: data.travelOrderFileId || null,
        borrowedAgreementFileId: unitResolved.agreementFileId,
        borrowedOrcrFileId: unitResolved.orcrFileId,
        borrowedDriverLicenseFileId: unitResolved.driverLicenseFileId,
        estimatedFuelLiters: (parseFloat(unitResolved.unitFuelLiters) || 0).toFixed(1),
        fuelType: unitResolved.unitFuelType,
        isWalkIn: false,
        isEmergency: data.isEmergency,
        status: "draft",
      })
      .$returningId();

    if (insertedReq?.id) {
      const routingSummary = options.isOfficeHead
        ? data.approvalMode === "digital"
          ? "Auto-endorsed by Office Head → Forwarded to GO / PA"
          : "Auto-endorsed by Office Head → Forwarded to PGSO TTP"
        : data.approvalMode === "digital"
          ? "Digital Routing"
          : "Paper Routing";

      await logTripRequestActivity({
        tripRequestId: insertedReq.id,
        actionType: "submitted",
        actorName: options.userName,
        actorRole: options.isOfficeHead ? "Office Head" : "Requesting Office",
        summary: "Request Submitted",
        note: `${data.isEmergency ? "Urgent / Emergency • " : ""}${routingSummary} • ${data.destination.trim()}`,
      });
    }
  }

  revalidatePath("/dashboard");

  return {
    success: true,
    summary: {
      primaryIdentifier: requestNumbers[0],
      requestNumbers,
      travelOrderNo,
      approvalMode: data.approvalMode,
      vehicleSource: data.vehicleSource,
      poolProvision: data.poolProvision,
      isEmergency: data.isEmergency,
      destination: data.destination.trim(),
      departureDate: formatDate(data.departureDate),
      vehicleSummary,
      driverSummary,
      totalLiters,
      fuelLabel: `${totalLiters.toFixed(1)} L ${primaryFuelType}`,
    },
  };
}

async function resolveRoOfficeContext() {
  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    throw new Error("Database connection unavailable");
  }

  const session = await getSession();
  if (!session) {
    throw new Error("Unauthorized session");
  }

  const [dbUser] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, session.id));

  const officeName =
    dbUser?.capitolOffice || session.capitolOffice || "Provincial General Services Office (PGSO)";
  const officeShort = getOfficeShortcut(officeName);

  let officeId = dbUser?.officeId || null;
  if (!officeId) {
    const allOffices = await db.select().from(schema.offices);
    const matched = allOffices.find(
      (o) =>
        o.officeName.toLowerCase() === officeName.toLowerCase() ||
        (o.shortCode && o.shortCode.toLowerCase() === officeShort.toLowerCase())
    );
    officeId = matched?.id || null;
  }

  const todayStr = toIsoDateOnly(new Date());
  const activeOic = await db
    .select()
    .from(schema.officeHeadDelegations)
    .where(
      and(
        eq(schema.officeHeadDelegations.oicUserId, session.id),
        eq(schema.officeHeadDelegations.status, "active"),
        lte(schema.officeHeadDelegations.startDate, new Date(todayStr)),
        gte(schema.officeHeadDelegations.endDate, new Date(todayStr))
      )
    );
  const isPermanentHead = Boolean(dbUser?.isOfficeHead || session.isOfficeHead);
  const actingAsOic = Boolean(!isPermanentHead && activeOic.length > 0);
  const canActAsHead = isPermanentHead || actingAsOic;

  const officeWhere = officeId
    ? or(
        eq(schema.tripRequests.officeId, officeId),
        eq(schema.tripRequests.requestingOffice, officeName)
      )
    : eq(schema.tripRequests.requestingOffice, officeName);

  return {
    session,
    dbUser,
    officeId,
    officeName,
    officeShort,
    isPermanentHead,
    actingAsOic,
    canActAsHead,
    officeWhere,
  };
}

function mapRequestFilterBucket(
  reqStatus: schema.TripRequest["status"],
  ttStatus: schema.TripTicket["status"] | null
): RoRequestFilterBucket {
  if (
    reqStatus === "cancelled" ||
    ttStatus === "cancelled_pre_issuance" ||
    ttStatus === "voided_post_issuance"
  ) {
    return "cancelled";
  }
  if (reqStatus === "deficiency_flagged") {
    return "for_revision";
  }
  if (ttStatus === "liquidated_closed" || reqStatus === "liquidated") {
    return "liquidated";
  }
  if (ttStatus === "completed_awaiting_liquidation" || reqStatus === "completed") {
    return "for_liquidation";
  }
  if (
    ttStatus === "in_transit" ||
    ttStatus === "scheduled" ||
    reqStatus === "dispatched" ||
    reqStatus === "approved"
  ) {
    return "approved";
  }
  return "pending";
}

function parseHourNumber(timeStr: string | null | undefined, fallbackHour: number): number {
  if (!timeStr) return fallbackHour;
  const match = timeStr.match(/(\d{1,2}):(\d{2})/);
  if (!match) return fallbackHour;
  const h = parseInt(match[1], 10);
  return isNaN(h) ? fallbackHour : Math.max(0, Math.min(23, h));
}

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
          })
          .from(schema.tripTickets)
          .leftJoin(schema.vehicles, eq(schema.tripTickets.vehicleId, schema.vehicles.id))
          .leftJoin(schema.users, eq(schema.tripTickets.driverId, schema.users.id))
          .leftJoin(schema.risIssuances, eq(schema.risIssuances.tripTicketId, schema.tripTickets.id))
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
      Boolean(req.isEmergency)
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

    const litersNum =
      parseFloat(linked?.ris?.netIssuedLiters || req.estimatedFuelLiters || "0") || 0;
    const fuelType = linked?.ris?.fuelType || req.fuelType || "Diesel";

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
      canEdit:
        req.status === "pending_office_head" ||
        req.status === "deficiency_flagged" ||
        (req.approvalMode === "paper" && req.status === "pending_dispatch"),
      convoyPeersCount: req.travelOrderNo
        ? Math.max(0, (toSiblingCounts.get(req.travelOrderNo) || 1) - 1)
        : 0,
      ...statusMeta,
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
    parsed.data.scope === "convoy" && targetReq.travelOrderNo
      ? await db
          .select()
          .from(schema.tripRequests)
          .where(
            and(
              eq(schema.tripRequests.travelOrderNo, targetReq.travelOrderNo),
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

  for (const id of targetIds) {
    await db
      .update(schema.tripRequests)
      .set({ status: "cancelled" })
      .where(eq(schema.tripRequests.id, id));

    await logTripRequestActivity({
      tripRequestId: id,
      actionType: "cancelled",
      actorName: session.fullName,
      actorRole: "Requesting Office",
      summary: "Request Cancelled by Office",
      note: parsed.data.reason,
    });
  }

  for (const row of linkedTts) {
    await db
      .update(schema.tripTickets)
      .set({
        status: "cancelled_pre_issuance",
        cancellationReason: parsed.data.reason,
        cancelledAt: new Date(),
      })
      .where(eq(schema.tripTickets.id, row.tt.id));

    if (row.tt.driverId) {
      const remaining = await db
        .select({ id: schema.tripTickets.id })
        .from(schema.tripTickets)
        .where(
          and(
            eq(schema.tripTickets.driverId, row.tt.driverId),
            inArray(schema.tripTickets.status, ["in_transit", "scheduled"])
          )
        );
      if (remaining.length === 0) {
        await db
          .update(schema.users)
          .set({ dutyStatus: "standby" })
          .where(
            and(
              eq(schema.users.id, row.tt.driverId),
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

/**
 * Loads isolated Requesting Office fleet vehicles, office drivers,
 * and scheduled/active trip bookings for the My Fleet screen.
 */
export async function getRoFleetPageDataAction(): Promise<RoMyFleetPageData> {
  const { officeId, officeName, officeShort, officeWhere } =
    await resolveRoOfficeContext();

  const [allVehicles, allRegs, allInsurances, allDrivers, reqRows] = await Promise.all([
    db.select().from(schema.vehicles),
    db.select().from(schema.registrations),
    db.select().from(schema.insurances),
    db
      .select()
      .from(schema.users)
      .where(or(eq(schema.users.role, "driver"), eq(schema.users.isDriver, true))),
    db
      .select({
        req: schema.tripRequests,
        veh: schema.vehicles,
        drv: schema.users,
      })
      .from(schema.tripRequests)
      .leftJoin(schema.vehicles, eq(schema.tripRequests.requestedVehicleId, schema.vehicles.id))
      .leftJoin(schema.users, eq(schema.tripRequests.requestedDriverId, schema.users.id))
      .where(and(officeWhere))
      .orderBy(desc(schema.tripRequests.departureDate)),
  ]);

  const officeVehiclesRaw = allVehicles.filter(
    (v) =>
      (officeId && v.officeId === officeId) ||
      v.assignedOffice.toLowerCase() === officeName.toLowerCase() ||
      getOfficeShortcut(v.assignedOffice).toLowerCase() === officeShort.toLowerCase()
  );

  const officeDriversRaw = allDrivers.filter(
    (d) =>
      d.isActive &&
      ((officeId && d.officeId === officeId) ||
        d.capitolOffice.toLowerCase() === officeName.toLowerCase() ||
        getOfficeShortcut(d.capitolOffice).toLowerCase() === officeShort.toLowerCase())
  );

  const nonDraftReqs = reqRows.filter(
    (r) => r.req.status !== "draft" && r.req.status !== "cancelled"
  );
  const reqIds = nonDraftReqs.map((r) => r.req.id);

  const ttRows =
    reqIds.length > 0
      ? await db
          .select({
            tt: schema.tripTickets,
            veh: schema.vehicles,
            drv: schema.users,
            liq: schema.tripLiquidations,
          })
          .from(schema.tripTickets)
          .leftJoin(schema.vehicles, eq(schema.tripTickets.vehicleId, schema.vehicles.id))
          .leftJoin(schema.users, eq(schema.tripTickets.driverId, schema.users.id))
          .leftJoin(schema.tripLiquidations, eq(schema.tripLiquidations.tripTicketId, schema.tripTickets.id))
          .where(inArray(schema.tripTickets.tripRequestId, reqIds))
      : [];

  const ttByReqId = new Map<number, (typeof ttRows)[number]>();
  for (const row of ttRows) {
    ttByReqId.set(row.tt.tripRequestId, row);
  }

  const latestRegByVeh = new Map<number, schema.Registration>();
  for (const reg of allRegs) {
    latestRegByVeh.set(reg.vehicleId, reg);
  }

  const latestInsByVeh = new Map<number, schema.Insurance>();
  for (const ins of allInsurances) {
    latestInsByVeh.set(ins.vehicleId, ins);
  }

  const vehicles: RoFleetVehicleRecord[] = officeVehiclesRaw.map((v) => {
    const activeMission = ttRows.find(
      (r) =>
        r.tt.vehicleId === v.id &&
        (r.tt.status === "in_transit" || r.tt.status === "scheduled")
    );
    const totalTripsCount = ttRows.filter((r) => r.tt.vehicleId === v.id).length;
    const reg = latestRegByVeh.get(v.id);
    const ins = latestInsByVeh.get(v.id);

    const isHold =
      v.status === "unserviceable" || v.status === "condemned" || v.status === "inactive";
    const isRepair = v.status === "under_repair";
    const isOnTrip = activeMission?.tt.status === "in_transit";
    const isReserved = activeMission?.tt.status === "scheduled";

    const operationalStatus = isOnTrip
      ? "On Trip"
      : isReserved
        ? "Scheduled"
        : isRepair
          ? "Under Repair"
          : isHold
            ? "Compliance Hold"
            : "Standby";

    const operationalTone: RoFleetVehicleRecord["operationalTone"] = isHold
      ? "destructive"
      : isRepair
        ? "amber"
        : isOnTrip || isReserved
          ? "primary"
          : "emerald";

    const ltoStatusLabel =
      v.status === "exempt_active"
        ? "LTO Exempt"
        : v.status === "compliant_active"
          ? "LTO Valid"
          : v.status === "expiring_soon"
            ? "Expiring Soon"
            : "Compliance Hold";

    const gsisStatusLabel = !ins
      ? "No Policy"
      : ins.status === "expired"
        ? "GSIS Expired"
        : ins.status === "expiring_soon"
          ? "Expiring Soon"
          : ins.status === "one_time_initial"
            ? "Initial Cover"
            : "GSIS Valid";

    const gsisExpiryLabel = !ins
      ? "Not Recorded"
      : ins.expiryDate
        ? formatDate(ins.expiryDate)
        : gsisStatusLabel;

    return {
      id: v.id,
      plateNo: v.plateNo,
      brand: v.brand,
      model: v.model,
      vehicleType: v.vehicleType,
      fuelType: v.fuelType,
      operationalStatus,
      operationalTone,
      ltoStatusLabel,
      ltoExpiryLabel: reg?.expiryDate ? formatDate(reg.expiryDate) : ltoStatusLabel,
      gsisStatusLabel,
      gsisExpiryLabel,
      odometerKm: v.odometerKm || 0,
      fuelBalanceLiters: v.fuelBalanceLiters || "0.0",
      chassisNo: v.chassisNo,
      engineNo: v.engineNo,
      yearModel: v.yearModel || null,
      currentMissionLabel: activeMission
        ? `${activeMission.tt.tripTicketNumber} • ${activeMission.tt.destination}`
        : null,
      totalTripsCount,
    };
  });

  const vehicleById = new Map(allVehicles.map((v) => [v.id, v]));

  const drivers: RoFleetDriverRecord[] = officeDriversRaw.map((d) => {
    const activeMission = ttRows.find(
      (r) =>
        r.tt.driverId === d.id &&
        (r.tt.status === "in_transit" || r.tt.status === "scheduled")
    );
    const driverTrips = ttRows.filter((r) => r.tt.driverId === d.id);
    const ratings = driverTrips
      .map((r) => r.liq?.driverRatingOverall)
      .filter((val): val is number => typeof val === "number" && val > 0);
    const avgRating =
      ratings.length > 0
        ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10
        : null;

    const assignedVeh = d.assignedVehicleId ? vehicleById.get(d.assignedVehicleId) : null;

    const dutyLabel = activeMission?.tt.status === "in_transit"
      ? "On Trip"
      : d.dutyStatus === "on_leave"
        ? "On Leave"
        : d.dutyStatus === "on_duty"
          ? "On Duty"
          : "Standby";

    const dutyTone: RoFleetDriverRecord["dutyTone"] =
      d.dutyStatus === "on_leave"
        ? "amber"
        : activeMission?.tt.status === "in_transit" || d.dutyStatus === "on_duty"
          ? "primary"
          : "emerald";

    return {
      id: d.id,
      fullName: d.fullName,
      employeeId: d.employeeId,
      employmentType: d.employmentType || "Regular / Plantilla",
      dutyStatus: d.dutyStatus,
      dutyLabel,
      dutyTone,
      licenseNo: d.licenseNo || "On File",
      licenseType: d.licenseType || "Professional",
      licenseExpiryLabel: d.licenseExpiry ? formatDate(d.licenseExpiry) : "Valid",
      contactNumber: d.contactNumber || "PGSO Dispatch Line",
      assignedVehiclePlate: assignedVeh?.plateNo || null,
      currentMissionLabel: activeMission
        ? `${activeMission.tt.tripTicketNumber} • ${activeMission.tt.destination}`
        : null,
      avgRating,
      ratedTripsCount: ratings.length,
      totalTripsCount: driverTrips.length,
    };
  });

  const bookings: RoFleetBookingRecord[] = nonDraftReqs
    .map(({ req, veh, drv }) => {
      const linked = ttByReqId.get(req.id);
      if (
        linked?.tt.status === "cancelled_pre_issuance" ||
        linked?.tt.status === "voided_post_issuance"
      ) {
        return null;
      }

      const activeVeh = linked?.veh || veh;
      const activeDrv = linked?.drv || drv;
      const startIso = toIsoDateOnly(req.departureDate);
      const endIso = toIsoDateOnly(req.returnDate) || startIso;
      const startHour = parseHourNumber(req.departureTime, 8);
      const endHour = Math.max(startHour + 1, parseHourNumber(req.returnTime, 17));
      const statusMeta = mapQueueStatus(
        req.status,
        linked?.tt.status || null,
        Boolean(req.isEmergency)
      );

      return {
        id: req.id,
        identifier: linked?.tt.tripTicketNumber || req.requestNumber,
        requestNumber: req.requestNumber,
        tripTicketNumber: linked?.tt.tripTicketNumber || null,
        destination: req.destination,
        purpose: req.purpose,
        requesterName: req.requesterName,
        vehicleId: activeVeh?.id || null,
        vehicleLabel: activeVeh
          ? `${activeVeh.plateNo} • ${activeVeh.brand} ${activeVeh.model}`
          : req.borrowedPlateNo
            ? `${req.borrowedPlateNo} • ${req.borrowedModel || "Borrowed Unit"}`
            : "PGSO Pool Request",
        driverId: activeDrv?.id || null,
        driverLabel: activeDrv
          ? activeDrv.fullName
          : req.borrowedDriverName || "PGSO Pool Chauffeur",
        startDateIso: startIso,
        endDateIso: endIso,
        startHour,
        endHour,
        timeRangeLabel: `${req.departureTime || "07:30"} - ${req.returnTime || "17:00"}`,
        statusLabel: statusMeta.statusLabel,
        statusTone:
          statusMeta.statusTone === "destructive" ? "amber" : statusMeta.statusTone,
      };
    })
    .filter((b): b is RoFleetBookingRecord => Boolean(b));

  return {
    officeName,
    officeShort,
    kpis: {
      assignedUnitsCount: vehicles.length,
      standbyCount: vehicles.filter((v) => v.operationalStatus === "Standby").length,
      onTripCount: vehicles.filter(
        (v) => v.operationalStatus === "On Trip" || v.operationalStatus === "Scheduled"
      ).length,
      driversCount: drivers.length,
    },
    vehicles,
    drivers,
    bookings,
  };
}

export async function returnRoOfficeHeadAction(input: ReturnRoRequestInput) {
  const { session, officeId, officeName, canActAsHead } =
    await resolveRoOfficeContext();
  if (!canActAsHead && session.role !== "admin") {
    return {
      success: false as const,
      error: "Only the Office Head or active OIC can return staff requests.",
    };
  }

  const parsed = returnRoRequestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Enter a correction reason.",
    };
  }

  const [req] = await db
    .select()
    .from(schema.tripRequests)
    .where(eq(schema.tripRequests.id, parsed.data.requestId));

  if (!req) {
    return { success: false as const, error: "Trip request not found." };
  }

  const sameOffice =
    (officeId && req.officeId === officeId) ||
    req.requestingOffice.toLowerCase() === officeName.toLowerCase();
  if (!sameOffice && session.role !== "admin") {
    return {
      success: false as const,
      error: "You cannot modify requests from another office.",
    };
  }

  const deficiencyReasonValue = parsed.data.reasonCategory?.trim()
    ? `Returned by Office Head: ${parsed.data.reasonCategory.trim()}`
    : "Returned by Office Head";

  await db
    .update(schema.tripRequests)
    .set({
      status: "deficiency_flagged",
      deficiencyReason: deficiencyReasonValue,
      deficiencyRemarks: parsed.data.reason,
    })
    .where(eq(schema.tripRequests.id, req.id));

  await logTripRequestActivity({
    tripRequestId: req.id,
    actionType: "returned",
    actorName: session.fullName,
    actorRole: "Office Head",
    summary: "Returned for Revision by Office Head",
    flaggedItems: parseDeficiencyIssues(deficiencyReasonValue).items.map((i) => i.label),
    note: parsed.data.reason,
  });

  revalidatePath("/dashboard");
  revalidatePath("/ro/approvals");
  revalidatePath("/ro/requests");
  revalidatePath(`/ro/requests/${encodeURIComponent(req.requestNumber)}`);
  return {
    success: true as const,
    message: `${req.requestNumber} returned to ${req.requesterName} with correction notes.`,
  };
}

export async function getRoApprovalsPageDataAction(): Promise<RoApprovalsPageData> {
  const { session, dbUser, officeName, officeShort, canActAsHead, actingAsOic } =
    await resolveRoOfficeContext();

  const requestsData = await getRoRequestsPageDataAction();
  const rawReqs = await db
    .select({
      id: schema.tripRequests.id,
      officeHeadApprovedAt: schema.tripRequests.officeHeadApprovedAt,
      deficiencyReason: schema.tripRequests.deficiencyReason,
    })
    .from(schema.tripRequests)
    .where(
      dbUser?.officeId
        ? or(
            eq(schema.tripRequests.officeId, dbUser.officeId),
            eq(schema.tripRequests.requestingOffice, officeName)
          )
        : eq(schema.tripRequests.requestingOffice, officeName)
    );

  const metaMap = new Map(rawReqs.map((r) => [r.id, r]));

  const items: RoApprovalQueueItem[] = [];
  for (const r of requestsData.requests) {
    const meta = metaMap.get(r.requestId);
    let headBucket: RoApprovalQueueItem["headBucket"] | null = null;
    if (r.requestStatus === "pending_office_head") {
      headBucket = "pending";
    } else if (
      r.requestStatus === "deficiency_flagged" &&
      (r.deficiencyReason || "").toLowerCase().includes("head")
    ) {
      headBucket = "returned";
    } else if (meta?.officeHeadApprovedAt) {
      headBucket = "endorsed";
    }

    if (!headBucket) continue;
    items.push({
      ...r,
      headBucket,
      endorsedAtLabel: meta?.officeHeadApprovedAt
        ? formatDate(meta.officeHeadApprovedAt)
        : null,
    });
  }

  return {
    officeName,
    officeShort,
    userName: dbUser?.fullName || session.fullName,
    userPosition: dbUser?.position || "Office Head",
    isOfficeHead: canActAsHead || session.role === "admin",
    actingAsOic,
    signatureImageUrl: dbUser?.signatureImageId
      ? getEncryptedFileUrl(dbUser.signatureImageId, { scope: "trip_ticket_doc" })
      : null,
    items,
    counts: {
      pending: items.filter((i) => i.headBucket === "pending").length,
      endorsed: items.filter((i) => i.headBucket === "endorsed").length,
      returned: items.filter((i) => i.headBucket === "returned").length,
    },
  };
}

export async function getRoOicPageDataAction(): Promise<RoOicPageData> {
  const { session, dbUser, officeId, officeName, officeShort, isPermanentHead, canActAsHead } =
    await resolveRoOfficeContext();

  const officeUsers = await db
    .select()
    .from(schema.users)
    .where(
      and(
        eq(schema.users.isActive, true),
        officeId
          ? or(eq(schema.users.officeId, officeId), eq(schema.users.capitolOffice, officeName))
          : eq(schema.users.capitolOffice, officeName)
      )
    );

  const staffOptions = officeUsers
    .filter((u) => !u.isOfficeHead && !u.isDriver && u.id !== session.id)
    .map((u) => ({
      id: u.id,
      fullName: u.fullName,
      employeeId: u.employeeId,
      position: u.position || "Department Staff",
      isOfficeHead: Boolean(u.isOfficeHead),
    }));

  const delegationsRaw = officeId
    ? await db
        .select()
        .from(schema.officeHeadDelegations)
        .where(eq(schema.officeHeadDelegations.officeId, officeId))
        .orderBy(desc(schema.officeHeadDelegations.createdAt))
    : [];

  const userMap = new Map(officeUsers.map((u) => [u.id, u]));
  const todayStr = toIsoDateOnly(new Date());

  const delegationHistory: RoOicDelegationLogItem[] = delegationsRaw.map((d) => {
    const staff = userMap.get(d.oicUserId);
    const startIso = toIsoDateOnly(d.startDate);
    const endIso = toIsoDateOnly(d.endDate);
    const status =
      d.status !== "revoked" && endIso < todayStr && d.status !== "completed"
        ? "completed"
        : d.status;

    return {
      id: d.id,
      oicUserId: d.oicUserId,
      oicName: staff?.fullName || `Staff #${d.oicUserId}`,
      oicEmployeeId: staff?.employeeId || "OIC",
      oicPosition: staff?.position || "Officer-in-Charge",
      startDateIso: startIso,
      endDateIso: endIso,
      windowLabel: `${formatDate(d.startDate)} – ${formatDate(d.endDate)}`,
      reason: d.reason,
      status,
    };
  });

  const activeDelegation =
    delegationHistory.find(
      (d) => (d.status === "active" || d.status === "scheduled") && d.endDateIso >= todayStr
    ) || null;

  return {
    officeName,
    officeShort,
    userName: dbUser?.fullName || session.fullName,
    userPosition: dbUser?.position || "Provincial Department Head",
    isPermanentHead: isPermanentHead || session.role === "admin",
    isOfficeHead: canActAsHead || session.role === "admin",
    signatureImageId: dbUser?.signatureImageId || null,
    signatureImageUrl: dbUser?.signatureImageId
      ? getEncryptedFileUrl(dbUser.signatureImageId, { scope: "trip_ticket_doc" })
      : null,
    staffOptions,
    activeDelegation,
    delegationHistory,
  };
}

export async function appointRoOicAction(input: AppointOicInput) {
  const { session, officeId, officeName, isPermanentHead } =
    await resolveRoOfficeContext();

  if (!isPermanentHead && session.role !== "admin") {
    return {
      success: false as const,
      error: "Only the permanent Department Head can appoint an Acting OIC.",
    };
  }

  if (!officeId) {
    return {
      success: false as const,
      error: "Your office registry ID could not be resolved.",
    };
  }

  const parsed = appointOicSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Invalid delegation form values.",
    };
  }

  const todayStr = toIsoDateOnly(new Date());
  const existing = await db
    .select()
    .from(schema.officeHeadDelegations)
    .where(eq(schema.officeHeadDelegations.officeId, officeId));

  const live = existing.find(
    (d) =>
      (d.status === "active" || d.status === "scheduled") &&
      toIsoDateOnly(d.endDate) >= todayStr
  );
  if (live) {
    return {
      success: false as const,
      error:
        "An Acting OIC is already active or scheduled. Revoke the existing delegation first.",
    };
  }

  const [designee] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, parsed.data.oicUserId));

  if (!designee || !designee.isActive) {
    return { success: false as const, error: "Selected staff designee is inactive or missing." };
  }

  const sameOffice =
    designee.officeId === officeId ||
    designee.capitolOffice.toLowerCase() === officeName.toLowerCase();
  if (!sameOffice) {
    return {
      success: false as const,
      error: "Acting OIC must belong to your own department.",
    };
  }

  const status =
    parsed.data.startDate <= todayStr && parsed.data.endDate >= todayStr
      ? "active"
      : "scheduled";

  await db.insert(schema.officeHeadDelegations).values({
    officeId,
    delegatedByUserId: session.id,
    oicUserId: designee.id,
    startDate: new Date(parsed.data.startDate),
    endDate: new Date(parsed.data.endDate),
    reason: parsed.data.reason,
    status,
  });

  revalidatePath("/dashboard");
  revalidatePath("/ro/oic");
  revalidatePath("/ro/approvals");

  return {
    success: true as const,
    message: `Acting OIC appointed: ${designee.fullName} (${parsed.data.startDate} to ${parsed.data.endDate}).`,
  };
}

export async function revokeRoOicAction(input: { delegationId: number }) {
  const { session, officeId, isPermanentHead } = await resolveRoOfficeContext();
  if (!isPermanentHead && session.role !== "admin") {
    return {
      success: false as const,
      error: "Only the permanent Department Head can revoke Acting OIC authority.",
    };
  }

  const parsed = revokeOicSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false as const, error: "Invalid delegation ID." };
  }

  const [delegation] = await db
    .select()
    .from(schema.officeHeadDelegations)
    .where(eq(schema.officeHeadDelegations.id, parsed.data.delegationId));

  if (!delegation || (officeId && delegation.officeId !== officeId)) {
    return { success: false as const, error: "Delegation record not found for your office." };
  }

  await db
    .update(schema.officeHeadDelegations)
    .set({ status: "revoked", revokedAt: new Date() })
    .where(eq(schema.officeHeadDelegations.id, delegation.id));

  revalidatePath("/dashboard");
  revalidatePath("/ro/oic");
  revalidatePath("/ro/approvals");

  return {
    success: true as const,
    message: "Acting OIC delegation revoked.",
  };
}

export async function updateSignatureStampAction(input: { fileId: number | null }) {
  const session = await getSession();
  if (!session) {
    return { success: false as const, error: "Unauthorized session." };
  }

  const parsed = updateSignatureStampSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false as const, error: "Invalid signature stamp file." };
  }

  await db
    .update(schema.users)
    .set({ signatureImageId: parsed.data.fileId })
    .where(eq(schema.users.id, session.id));

  revalidatePath("/dashboard");
  revalidatePath("/ro/oic");
  revalidatePath("/go/approvals");

  return {
    success: true as const,
    message: parsed.data.fileId
      ? "Digital signature stamp saved."
      : "Reverted to text signature stamp.",
  };
}

export async function getRoRequestDetailByIdentifierAction(
  identifier: string
): Promise<RoRequestDetailViewData | null> {
  const {
    session,
    dbUser,
    officeName,
    officeShort,
    canActAsHead,
    actingAsOic,
  } = await resolveRoOfficeContext();

  const decoded = decodeURIComponent(identifier).trim();
  const requestsData = await getRoRequestsPageDataAction();
  const match = requestsData.requests.find(
    (r) =>
      r.identifier.toLowerCase() === decoded.toLowerCase() ||
      r.requestNumber.toLowerCase() === decoded.toLowerCase()
  );
  if (!match) return null;

  const [req] = await db
    .select()
    .from(schema.tripRequests)
    .where(eq(schema.tripRequests.id, match.requestId));
  if (!req) return null;

  const [settingsRows, linkedTt, fallbackVeh] = await Promise.all([
    db.select().from(schema.systemSettings),
    match.tripTicketId
      ? db
          .select({
            tt: schema.tripTickets,
            veh: schema.vehicles,
            liq: schema.tripLiquidations,
          })
          .from(schema.tripTickets)
          .leftJoin(schema.vehicles, eq(schema.tripTickets.vehicleId, schema.vehicles.id))
          .leftJoin(schema.tripLiquidations, eq(schema.tripLiquidations.tripTicketId, schema.tripTickets.id))
          .where(eq(schema.tripTickets.id, match.tripTicketId))
          .then((r) => r[0] || null)
      : Promise.resolve(null),
    req.requestedVehicleId
      ? db
          .select()
          .from(schema.vehicles)
          .where(eq(schema.vehicles.id, req.requestedVehicleId))
          .then((r) => r[0] || null)
      : Promise.resolve(null),
  ]);

  const targetDriverId = linkedTt?.tt.driverId || req.requestedDriverId || null;
  const veh = linkedTt?.veh || fallbackVeh || null;

  const [drv, regRows, insRows] = await Promise.all([
    targetDriverId
      ? db
          .select()
          .from(schema.users)
          .where(eq(schema.users.id, targetDriverId))
          .then((r) => r[0] || null)
      : Promise.resolve(null),
    veh?.id
      ? db
          .select()
          .from(schema.registrations)
          .where(eq(schema.registrations.vehicleId, veh.id))
          .orderBy(desc(schema.registrations.expiryDate), desc(schema.registrations.id))
      : Promise.resolve([]),
    veh?.id
      ? db
          .select()
          .from(schema.insurances)
          .where(eq(schema.insurances.vehicleId, veh.id))
          .orderBy(desc(schema.insurances.expiryDate), desc(schema.insurances.id))
      : Promise.resolve([]),
  ]);

  const dieselRateStr =
    settingsRows.find((s) => s.settingKey === "fuel_price_diesel")?.value || "68.50";
  const dieselRate = parseFloat(dieselRateStr) || 68.5;

  const attachments: { label: string; url: string }[] = [];
  const toUrl = getEncryptedFileUrl(req.travelOrderFileId, { scope: "trip_ticket_doc" });
  if (toUrl) attachments.push({ label: "Signed Travel Order Scan", url: toUrl });
  const moaUrl = getEncryptedFileUrl(req.borrowedAgreementFileId, { scope: "trip_ticket_doc" });
  if (moaUrl) attachments.push({ label: "Borrowed Lending Authorization / MOA", url: moaUrl });
  const orcrUrl = getEncryptedFileUrl(req.borrowedOrcrFileId, { scope: "trip_ticket_doc" });
  if (orcrUrl) attachments.push({ label: "Borrowed Vehicle LTO OR/CR", url: orcrUrl });
  const drvLicUrl = getEncryptedFileUrl(req.borrowedDriverLicenseFileId, {
    scope: "trip_ticket_doc",
  });
  if (drvLicUrl) attachments.push({ label: "External Driver License Scan", url: drvLicUrl });

  const {
    vehicleValidityLabel,
    vehicleValidityTone,
    driverValidityLabel,
    driverValidityTone,
    vehicleLtoLabel,
  } = evaluateUnitAndDriverReadiness({
    vehicle: veh,
    latestRegistration: regRows[0] || null,
    latestInsurance: insRows[0] || null,
    driver: drv,
    borrowedPlateNo: req.borrowedPlateNo,
    borrowedDriverName: req.borrowedDriverName,
  });

  const timeline: RoRequestDetailViewData["timeline"] = [
    {
      label: "Staff Submitted",
      detail: `${req.requesterName} on ${formatDate(req.createdAt)}`,
      tone: "done",
    },
    {
      label: "Office Head Sign-Off",
      detail: req.officeHeadApprovedAt
        ? `Endorsed on ${formatDate(req.officeHeadApprovedAt)}`
        : req.status === "deficiency_flagged" &&
            (req.deficiencyReason || "").toLowerCase().includes("head")
          ? `Returned by Head: ${req.deficiencyRemarks || "Correction needed"}`
          : "Pending Department Head / OIC review",
      tone: req.officeHeadApprovedAt
        ? "done"
        : req.status === "deficiency_flagged" &&
            (req.deficiencyReason || "").toLowerCase().includes("head")
          ? "error"
          : req.status === "pending_office_head"
            ? "active"
            : "pending",
    },
    {
      label: "PGSO TTP / Executive Sign-Off",
      detail: linkedTt?.tt
        ? `Issued ${linkedTt.tt.tripTicketNumber}`
        : req.executiveApprovedAt
          ? `Executive Signed (${formatDate(req.executiveApprovedAt)}) → Ready for PGSO TTP`
          : req.status === "deficiency_flagged"
            ? req.deficiencyRemarks || "Returned for correction"
            : req.status === "pending_executive"
              ? "Waiting Governor / PA executive sign-off"
              : "Waiting PGSO TTP queue",
      tone:
        linkedTt?.tt || req.executiveApprovedAt
          ? "done"
          : req.status === "deficiency_flagged"
            ? "error"
            : req.status === "pending_executive" || req.status === "pending_dispatch"
              ? "active"
              : "pending",
    },
    {
      label: "Print, Dispatch & Liquidation",
      detail: linkedTt?.liq
        ? `Liquidated on ${formatDate(linkedTt.liq.liquidatedAt)}`
        : linkedTt?.tt
          ? `Ticket ${linkedTt.tt.tripTicketNumber} (${linkedTt.tt.status.replace(/_/g, " ")})`
          : "Awaiting ticket release",
      tone: linkedTt?.liq
        ? "done"
        : linkedTt?.tt
          ? "active"
          : "pending",
    },
  ];

  const isEmergencyMissingFollowUpTo = Boolean(
    req.isEmergency &&
      req.status !== "cancelled" &&
      (!req.travelOrderNo ||
        req.travelOrderNo === "FOLLOW-UP TO DUE" ||
        req.travelOrderNo === "EMERGENCY-DISPATCH-PENDING")
  );

  return {
    ...match,
    officeName,
    officeShort,
    isOfficeHead: canActAsHead || session.role === "admin",
    actingAsOic,
    userName: dbUser?.fullName || session.fullName,
    userPosition: dbUser?.position || "Department Official",
    signatureImageUrl: dbUser?.signatureImageId
      ? getEncryptedFileUrl(dbUser.signatureImageId, { scope: "trip_ticket_doc" })
      : null,
    isEmergencyMissingFollowUpTo,
    dieselRate,
    estimatedCostPeso: match.fuelLiters * dieselRate,
    passengerNames: req.passengerNames || null,
    approvingAuthorityTitle: req.executiveApprovedByTitle || null,
    officeHeadApprovedAtLabel: req.officeHeadApprovedAt
      ? formatDate(req.officeHeadApprovedAt)
      : null,
    executiveApprovedAtLabel: req.executiveApprovedAt
      ? formatDate(req.executiveApprovedAt)
      : null,
    dispatchedAtLabel: linkedTt?.tt.createdAt ? formatDate(linkedTt.tt.createdAt) : null,
    liquidatedAtLabel: linkedTt?.liq?.liquidatedAt
      ? formatDate(linkedTt.liq.liquidatedAt)
      : null,
    createdAtLabel: formatDate(req.createdAt),
    vehicleLtoLabel,
    vehicleValidityLabel,
    vehicleValidityTone,
    driverValidityLabel,
    driverValidityTone,
    travelOrderFileUrl: toUrl,
    attachments,
    timeline,
    activityLogs: await getTripRequestActivityLogs(req.id),
  };
}

/**
 * Loads an existing editable RO trip request into the 4-step New Request wizard.
 */
export async function getRoRequestEditPayloadAction(
  identifier: string
): Promise<RoRequestEditPayload | null> {
  const { session, officeId, officeName, userName, userPosition } = await (async () => {
    const ctx = await resolveRoOfficeContext();
    return {
      ...ctx,
      userName: ctx.dbUser?.fullName || ctx.session.fullName,
      userPosition: ctx.dbUser?.position || "Department Staff",
    };
  })();

  const decoded = decodeURIComponent(identifier).trim();
  if (!decoded) return null;

  const [req] = await db
    .select()
    .from(schema.tripRequests)
    .where(eq(schema.tripRequests.requestNumber, decoded));

  if (!req) return null;

  const sameOffice =
    session.role === "admin" ||
    (officeId && req.officeId === officeId) ||
    req.requestingOffice.toLowerCase() === officeName.toLowerCase();
  if (!sameOffice) return null;

  if (
    req.status === "dispatched" ||
    req.status === "completed" ||
    req.status === "liquidated" ||
    req.status === "cancelled"
  ) {
    return null;
  }

  const options = await getRoNewRequestOptionsAction();
  const fileIds = [
    req.travelOrderFileId,
    req.borrowedAgreementFileId,
    req.borrowedOrcrFileId,
    req.borrowedDriverLicenseFileId,
  ].filter((id): id is number => typeof id === "number" && id > 0);

  const fileRows =
    fileIds.length > 0
      ? await db
          .select()
          .from(schema.files)
          .where(inArray(schema.files.id, fileIds))
      : [];
  const fileById = new Map(fileRows.map((f) => [f.id, f]));

  const buildFileMeta = (fileId: number | null): RoRequestEditFileMeta | null => {
    if (!fileId) return null;
    const f = fileById.get(fileId);
    const url = getEncryptedFileUrl(fileId, { scope: "trip_ticket_doc" });
    if (!url) return null;
    return {
      fileId,
      filename: f?.originalFilename || `Document #${fileId}`,
      url,
    };
  };

  // Parse officials list
  const officials = (req.passengerNames || "")
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const m = part.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
      if (m) {
        return { name: m[1].trim(), designation: m[2].trim() };
      }
      return { name: part, designation: "Department Staff" };
    });
  if (officials.length === 0) {
    officials.push({ name: userName, designation: userPosition });
  }

  // Strip appended bracket metadata from purpose
  let cleanPurpose = req.purpose || "";
  let urgentReason = "";
  let poolReason = "";
  let poolTerrain = "Paved National Highway / Daet Town Center";

  const urgentMatch = cleanPurpose.match(/\[Urgent Justification:\s*([^\]]*)\]/);
  if (urgentMatch) {
    urgentReason = urgentMatch[1].trim();
    cleanPurpose = cleanPurpose.replace(urgentMatch[0], "").trim();
  }
  const poolMatch = cleanPurpose.match(/\[Pool [^\]]*\]/);
  if (poolMatch) {
    const inside = poolMatch[0];
    const terrainM = inside.match(/Terrain:\s*([^•\]]+)/);
    const reasonM = inside.match(/Reason:\s*([^•\]]+)/);
    if (terrainM) poolTerrain = terrainM[1].trim();
    if (reasonM) poolReason = reasonM[1].replace(/\]$/, "").trim();
    cleanPurpose = cleanPurpose.replace(inside, "").trim();
  }

  const isBorrowed = req.requestType === "borrowed_unit" || Boolean(req.borrowedPlateNo);
  const isPool = req.requestType === "pgso_pool";
  const vehicleSource: RoNewRequestInput["vehicleSource"] = isBorrowed
    ? "borrowed"
    : isPool || !req.requestedVehicleId || !req.requestedDriverId
      ? "pool"
      : "own";

  const poolProvision: RoNewRequestInput["poolProvision"] =
    vehicleSource === "pool" && req.requestedVehicleId
      ? "driver"
      : vehicleSource === "pool" && req.requestedDriverId
        ? "vehicle"
        : "both";

  const fuelStr = String(parseFloat(req.estimatedFuelLiters || "20") || 20);
  const defaultVehId = options.officeVehicles[0]?.id ?? 0;
  const defaultDrvId = options.officeDrivers[0]?.id ?? 0;

  let borrowedModelName = req.borrowedModel || "";
  let borrowedVehType = "15-Seater Passenger Van";
  const borrowedMatch = borrowedModelName.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  if (borrowedMatch) {
    borrowedModelName = borrowedMatch[1].trim();
    borrowedVehType = borrowedMatch[2].trim();
  }

  const values: RoNewRequestInput = {
    isEmergency: Boolean(req.isEmergency),
    urgentReason,
    travelOrderNo:
      req.travelOrderNo === "FOLLOW-UP TO DUE" ? "" : req.travelOrderNo || "",
    travelOrderDateIssued: toIsoDateOnly(req.createdAt) || toIsoDateOnly(new Date()),
    approvingAuthority:
      req.executiveApprovedByTitle ||
      "Don Eduardo S. Padilla (Provincial Administrator / By Authority)",
    travelOrderFileId: req.travelOrderFileId || null,
    officials,
    destination: req.destination,
    distanceKm: 21.0,
    durationMinutes: 38,
    baselineFuelLiters: 5.3,
    purpose: cleanPurpose || req.purpose,
    departureDate: toIsoDateOnly(req.departureDate),
    departureTime: req.departureTime || "07:30",
    returnDate: toIsoDateOnly(req.returnDate),
    returnTime: req.returnTime || "17:00",
    allowanceBasis: "official_time",
    vehicleSource,
    poolProvision,
    poolReason: poolReason || cleanPurpose,
    poolTerrain,
    ownUnits: [
      {
        vehicleId: req.requestedVehicleId ?? defaultVehId,
        driverId: req.requestedDriverId ?? defaultDrvId,
        relayDriverId: null,
        fuelLiters: fuelStr,
      },
    ],
    poolUnits: [
      {
        seaterCount: 8,
        preferredVehicleType: "Passenger Van (12-15 Seaters • HiAce)",
        cargoSpecs: "",
        vehicleId:
          poolProvision === "driver"
            ? req.requestedVehicleId ?? defaultVehId
            : defaultVehId || null,
        driverId:
          poolProvision === "vehicle"
            ? req.requestedDriverId ?? defaultDrvId
            : defaultDrvId || null,
        fuelLiters: fuelStr,
      },
    ],
    borrowedUnits: [
      {
        lendingOffice: req.borrowedLendingOffice || "",
        plateNo: req.borrowedPlateNo || "",
        model: borrowedModelName,
        vehicleType: borrowedVehType,
        driverSource: req.requestedDriverId ? "own" : "external",
        driverId: req.requestedDriverId ?? (defaultDrvId || null),
        externalDriverName: req.requestedDriverId ? "" : req.borrowedDriverName || "",
        externalDriverLicense: "",
        agreementFileId: req.borrowedAgreementFileId || null,
        orcrFileId: req.borrowedOrcrFileId || null,
        driverLicenseFileId: req.borrowedDriverLicenseFileId || null,
        fuelLiters: fuelStr,
      },
    ],
    approvalMode: req.approvalMode,
  };

  const parsedDeficiency = parseDeficiencyIssues(req.deficiencyReason);

  return {
    requestId: req.id,
    requestNumber: req.requestNumber,
    status: req.status,
    deficiencyReason: req.deficiencyReason || null,
    deficiencyRemarks: req.deficiencyRemarks || null,
    flaggedItems: parsedDeficiency.items,
    flaggedSteps: parsedDeficiency.steps,
    initialStep: parsedDeficiency.firstStep,
    values,
    toScan: buildFileMeta(req.travelOrderFileId),
    borrowedFiles: {
      agreement: buildFileMeta(req.borrowedAgreementFileId),
      orcr: buildFileMeta(req.borrowedOrcrFileId),
      license: buildFileMeta(req.borrowedDriverLicenseFileId),
    },
  };
}

/**
 * Updates and resubmits an existing RO trip request via the full 4-step wizard.
 */
export async function resubmitRoFullRequestAction(
  requestId: number,
  input: RoNewRequestInput
) {
  const { session, officeId, officeName } = await resolveRoOfficeContext();
  if (session.role !== "ro" && session.role !== "admin") {
    return { success: false as const, error: "Unauthorized." };
  }

  const parsed = roNewRequestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Please review the highlighted fields.",
    };
  }

  const [req] = await db
    .select()
    .from(schema.tripRequests)
    .where(eq(schema.tripRequests.id, requestId));

  if (!req) {
    return { success: false as const, error: "Trip request not found." };
  }

  const sameOffice =
    (officeId && req.officeId === officeId) ||
    req.requestingOffice.toLowerCase() === officeName.toLowerCase();
  if (!sameOffice && session.role !== "admin") {
    return {
      success: false as const,
      error: "You do not have permission to edit another office's request.",
    };
  }

  if (
    req.status === "dispatched" ||
    req.status === "completed" ||
    req.status === "liquidated" ||
    req.status === "cancelled" ||
    (req.approvalMode === "digital" &&
      (req.status === "pending_executive" || req.status === "pending_dispatch"))
  ) {
    return {
      success: false as const,
      error:
        req.status === "pending_executive" || req.status === "pending_dispatch"
          ? "Digitally endorsed requests cannot be edited while awaiting GO / PGSO unless returned for revision."
          : "This request has already been dispatched or closed and cannot be edited.",
    };
  }

  const data = parsed.data;
  const options = await getRoNewRequestOptionsAction();
  const guardError = await validateRoRequestGuards(options, data, req.id);
  if (guardError) {
    return { success: false as const, error: guardError };
  }

  const unitResolved = resolveRoRequestUnitFields(options, data, 0, 1);
  const passengerNames = data.officials
    .map((o) => `${o.name} (${o.designation})`)
    .join("; ");
  const travelOrderNo = data.isEmergency
    ? data.travelOrderNo?.trim() || null
    : data.travelOrderNo?.trim() || null;

  const updatedReqSnapshot = {
    approvalMode: data.approvalMode,
    isEmergency: data.isEmergency,
    officeHeadApprovedAt: req.officeHeadApprovedAt,
    executiveApprovedAt: req.executiveApprovedAt,
  };
  const nextStatus =
    req.status === "deficiency_flagged" || req.status === "draft"
      ? resolveDraftNextStatus(updatedReqSnapshot)
      : req.status;

  // Capture old vehicle/driver labels and compute exact field-level changes for audit log
  let oldVehicleLabel = "PGSO Central Pool Request";
  if (req.borrowedPlateNo) {
    oldVehicleLabel = `${req.borrowedPlateNo}${req.borrowedModel ? ` (${req.borrowedModel})` : ""}`;
  } else if (req.requestedVehicleId) {
    const [oldVeh] = await db
      .select({ plateNo: schema.vehicles.plateNo, brand: schema.vehicles.brand, model: schema.vehicles.model })
      .from(schema.vehicles)
      .where(eq(schema.vehicles.id, req.requestedVehicleId));
    if (oldVeh) {
      oldVehicleLabel = `${oldVeh.plateNo} (${oldVeh.brand} ${oldVeh.model})`;
    }
  }

  let oldDriverLabel = req.borrowedDriverName || "PGSO Pool Chauffeur";
  if (req.requestedDriverId) {
    const [oldDrv] = await db
      .select({ fullName: schema.users.fullName })
      .from(schema.users)
      .where(eq(schema.users.id, req.requestedDriverId));
    if (oldDrv) {
      oldDriverLabel = oldDrv.fullName;
    }
  }

  const trimText = (val: string | null | undefined, max = 72) => {
    const clean = (val || "").replace(/\s+/g, " ").trim();
    if (!clean) return "None";
    return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
  };

  const changes: { field: string; before: string; after: string }[] = [];
  const pushDiff = (field: string, before: string, after: string) => {
    if (before.trim() !== after.trim()) {
      changes.push({ field, before, after });
    }
  };

  const oldTo = req.travelOrderNo || (req.isEmergency ? "Follow-Up Due" : "None");
  const newTo = travelOrderNo || (data.isEmergency ? "Follow-Up Due" : "None");
  pushDiff("Travel Order No.", oldTo, newTo);

  if ((req.travelOrderFileId || null) !== (data.travelOrderFileId || null)) {
    changes.push({
      field: "Travel Order Scan",
      before: req.travelOrderFileId ? "Previous file" : "None",
      after: data.travelOrderFileId ? "Updated scan attached" : "Removed",
    });
  }

  pushDiff(
    "Routing Mode",
    req.approvalMode === "digital" ? "Digital Routing" : "Paper Routing",
    data.approvalMode === "digital" ? "Digital Routing" : "Paper Routing"
  );
  pushDiff(
    "Urgent / Emergency",
    req.isEmergency ? "Yes" : "No",
    data.isEmergency ? "Yes" : "No"
  );
  pushDiff(
    "Approving Authority",
    req.executiveApprovedByTitle || "Not set",
    data.approvingAuthority || "Not set"
  );
  pushDiff("Destination", trimText(req.destination), trimText(data.destination));

  const oldSchedule = `${toIsoDateOnly(req.departureDate)} ${req.departureTime || "08:00"} – ${toIsoDateOnly(req.returnDate)} ${req.returnTime || "17:00"}`;
  const newSchedule = `${data.departureDate} ${data.departureTime} – ${data.returnDate} ${data.returnTime}`;
  pushDiff("Travel Schedule", oldSchedule, newSchedule);

  pushDiff("Purpose", trimText(req.purpose), trimText(unitResolved.fullPurpose));
  pushDiff(
    "Passengers",
    `${req.passengerCount} pax (${trimText(req.passengerNames, 44)})`,
    `${data.officials.length} pax (${trimText(passengerNames, 44)})`
  );

  if (
    (req.requestedVehicleId || null) !== (unitResolved.requestedVehicleId || null) ||
    (req.borrowedPlateNo || null) !== (unitResolved.borrowedPlateNo || null) ||
    req.requestType !== unitResolved.mappedType
  ) {
    pushDiff("Vehicle", trimText(oldVehicleLabel, 56), trimText(unitResolved.vehicleText, 56));
  }

  if (
    (req.requestedDriverId || null) !== (unitResolved.requestedDriverId || null) ||
    (req.borrowedDriverName || null) !== (unitResolved.borrowedDriverName || null)
  ) {
    pushDiff("Driver", trimText(oldDriverLabel, 56), trimText(unitResolved.driverText, 56));
  }

  const newFuelStr = `${(parseFloat(unitResolved.unitFuelLiters) || 0).toFixed(1)} L ${unitResolved.unitFuelType}`;
  const oldFuelStr = `${(parseFloat(req.estimatedFuelLiters || "0") || 0).toFixed(1)} L ${req.fuelType || "Diesel"}`;
  pushDiff("Estimated Fuel", oldFuelStr, newFuelStr);

  if (
    (req.borrowedAgreementFileId || null) !== (unitResolved.agreementFileId || null) ||
    (req.borrowedOrcrFileId || null) !== (unitResolved.orcrFileId || null) ||
    (req.borrowedDriverLicenseFileId || null) !== (unitResolved.driverLicenseFileId || null)
  ) {
    changes.push({
      field: "Borrowed Unit Docs",
      before: "Previous scans",
      after: "Updated attachments",
    });
  }

  await db
    .update(schema.tripRequests)
    .set({
      requestType: unitResolved.mappedType,
      purpose: unitResolved.fullPurpose,
      destination: data.destination.trim(),
      departureDate: new Date(data.departureDate),
      departureTime: data.departureTime,
      returnDate: new Date(data.returnDate),
      returnTime: data.returnTime,
      passengerCount: data.officials.length,
      passengerNames,
      requestedVehicleId: unitResolved.requestedVehicleId,
      requestedDriverId: unitResolved.requestedDriverId,
      borrowedLendingOffice: unitResolved.borrowedLendingOffice,
      borrowedPlateNo: unitResolved.borrowedPlateNo,
      borrowedModel: unitResolved.borrowedModel,
      borrowedDriverName: unitResolved.borrowedDriverName,
      travelOrderNo,
      approvalMode: data.approvalMode,
      executiveApprovedByTitle: data.approvingAuthority || null,
      travelOrderFileId: data.travelOrderFileId || null,
      borrowedAgreementFileId: unitResolved.agreementFileId,
      borrowedOrcrFileId: unitResolved.orcrFileId,
      borrowedDriverLicenseFileId: unitResolved.driverLicenseFileId,
      estimatedFuelLiters: (parseFloat(unitResolved.unitFuelLiters) || 0).toFixed(1),
      fuelType: unitResolved.unitFuelType,
      isEmergency: data.isEmergency,
      status: nextStatus,
      ...(req.status === "deficiency_flagged"
        ? { deficiencyReason: null, deficiencyRemarks: null }
        : {}),
    })
    .where(eq(schema.tripRequests.id, req.id));

  await logTripRequestActivity({
    tripRequestId: req.id,
    actionType: req.status === "deficiency_flagged" ? "resubmitted" : "updated",
    actorName: session.fullName,
    actorRole: "Requesting Office",
    summary:
      req.status === "deficiency_flagged"
        ? "Updated & Resubmitted by RO"
        : "Request Details Updated by RO",
    note:
      changes.length > 0
        ? `${changes.length} field${changes.length === 1 ? "" : "s"} updated`
        : "Confirmed & resubmitted without field changes",
    changes,
  });

  revalidatePath("/dashboard");
  revalidatePath("/ro/requests");
  revalidatePath("/ro/approvals");
  revalidatePath("/go/approvals");
  revalidatePath("/trip-tickets");
  revalidatePath(`/ro/requests/${encodeURIComponent(req.requestNumber)}`);

  return {
    success: true as const,
    requestNumber: req.requestNumber,
    message:
      req.status === "deficiency_flagged"
        ? `${req.requestNumber} updated and resubmitted.`
        : `${req.requestNumber} details updated.`,
  };
}
