"use server";

import { and, desc, eq, gte, inArray, lte, or } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { formatDate } from "@/lib/format-date";
import { getOfficeShortcut } from "@/lib/format-office";
import { getEncryptedFileUrl } from "@/lib/file-security";
import type {
  RoDashboardData,
  RoFleetUnit,
  RoQueueItem,
} from "@/types/ro.types";
import {
  mapQueueStatus,
  mapRequestFilterBucket,
  releaseOfficeDraftBatches,
  toIsoDateOnly,
} from "./ro.helpers";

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
        inArray(schema.officeHeadDelegations.status, ["active", "scheduled"]),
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
      Boolean(req.isEmergency),
      Boolean(linked?.liq)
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
      const effectiveOicStatus =
        liveOic.status === "scheduled" && toIsoDateOnly(liveOic.startDate) <= todayStr
          ? "active"
          : liveOic.status;
      activeOicSummary = {
        id: liveOic.id,
        oicName: oicUser.fullName,
        oicEmployeeId: oicUser.employeeId,
        windowLabel: `${formatDate(liveOic.startDate)} – ${formatDate(liveOic.endDate)}`,
        reason: liveOic.reason,
        status: effectiveOicStatus,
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
