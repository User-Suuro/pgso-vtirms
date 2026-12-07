import { and, eq, gte, inArray, lte, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { formatDate } from "@/lib/format-date";
import { getOfficeShortcut } from "@/lib/format-office";
import type { RoNewRequestInput } from "@/schemas/ro-request.schema";
import { DEFAULT_MAX_CONVOY_VEHICLES } from "@/types/settings.types";
import type {
  RoNewRequestOptions,
  RoQueueItem,
  RoRequestFilterBucket,
} from "@/types/ro.types";

export const endorseRequestSchema = z.object({
  requestId: z.number({ message: "Request ID is required" }).positive(),
});

export function toIsoDateOnly(val: unknown): string {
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

export function buildManilaDateTimeMs(
  dateVal: unknown,
  timeStr: string | null | undefined,
  fallbackTime = "08:00"
): number {
  const isoDate = toIsoDateOnly(dateVal);
  if (!isoDate) return NaN;
  const rawTime = (timeStr || fallbackTime).trim();
  const match = rawTime.match(/(\d{1,2}):(\d{2})/);
  const hh = match ? String(Math.min(23, Math.max(0, parseInt(match[1], 10)))).padStart(2, "0") : "08";
  const mm = match ? String(Math.min(59, Math.max(0, parseInt(match[2], 10)))).padStart(2, "0") : "00";
  return new Date(`${isoDate}T${hh}:${mm}:00+08:00`).getTime();
}

export function mapQueueStatus(
  reqStatus: schema.TripRequest["status"],
  ttStatus: schema.TripTicket["status"] | null,
  isEmergency: boolean,
  hasLiquidationSubmission = false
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
    if (hasLiquidationSubmission) {
      return {
        statusLabel: "Submitted to PGSO",
        statusSubtext: "Pending PGSO COA audit",
        statusTone: "amber",
        needsLiquidation: false,
        canPrint: true,
        needsRevision: false,
        canEndorse: false,
      };
    }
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
  if (ttStatus === "in_transit") {
    if (hasLiquidationSubmission) {
      return {
        statusLabel: "Submitted to PGSO",
        statusSubtext: "Pending PGSO COA audit",
        statusTone: "amber",
        needsLiquidation: false,
        canPrint: true,
        needsRevision: false,
        canEndorse: false,
      };
    }
    return {
      statusLabel: "In Transit",
      statusSubtext: "Return & submit liquidation",
      statusTone: "primary",
      needsLiquidation: true,
      canPrint: true,
      needsRevision: false,
      canEndorse: false,
    };
  }
  if (ttStatus === "scheduled") {
    if (hasLiquidationSubmission) {
      return {
        statusLabel: "Submitted to PGSO",
        statusSubtext: "Pending PGSO COA audit",
        statusTone: "amber",
        needsLiquidation: false,
        canPrint: true,
        needsRevision: false,
        canEndorse: false,
      };
    }
    return {
      statusLabel: "Approved / Scheduled",
      statusSubtext: "Return & submit liquidation",
      statusTone: "emerald",
      needsLiquidation: true,
      canPrint: true,
      needsRevision: false,
      canEndorse: false,
    };
  }
  if (reqStatus === "dispatched") {
    return {
      statusLabel: "Approved / Scheduled",
      statusSubtext: "Ready for mission",
      statusTone: "emerald",
      needsLiquidation: false,
      canPrint: true,
      needsRevision: false,
      canEndorse: false,
    };
  }
  if (
    reqStatus === "cancelled" ||
    ttStatus === "cancelled_pre_issuance" ||
    ttStatus === "voided_post_issuance"
  ) {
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

export function resolveDraftNextStatus(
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

export async function releaseOfficeDraftBatches(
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

export async function validateRoRequestGuards(
  options: RoNewRequestOptions,
  data: RoNewRequestInput,
  excludeRequestId?: number
): Promise<string | null> {
  const maxCap = Math.max(
    1,
    options.maxConvoyUnitsCap ?? DEFAULT_MAX_CONVOY_VEHICLES
  );
  const requestedUnitsCount =
    data.vehicleSource === "own"
      ? data.ownUnits.length
      : data.vehicleSource === "pool"
        ? data.poolUnits.length
        : data.borrowedUnits.length;

  if (requestedUnitsCount > maxCap) {
    return `Convoy limit exceeded: PGSO policy permits up to ${maxCap} vehicle unit${maxCap === 1 ? "" : "s"} per Travel Order.`;
  }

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
      if (u.relayDriverId && u.relayDriverId > 0) chosenDriverIds.push(u.relayDriverId);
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

  // Server-side date/time schedule overlap guard for selected vehicles and drivers
  if (chosenVehicleIds.length > 0 || chosenDriverIds.length > 0) {
    const reqStartMs = buildManilaDateTimeMs(data.departureDate, data.departureTime, "08:00");
    const reqEndMs = buildManilaDateTimeMs(
      data.returnDate || data.departureDate,
      data.returnTime,
      "17:00"
    );
    if (!Number.isNaN(reqStartMs) && !Number.isNaN(reqEndMs)) {
      const activeReqs = await db
        .select({ req: schema.tripRequests, tt: schema.tripTickets })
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
        if (
          row.tt &&
          [
            "cancelled_pre_issuance",
            "voided_post_issuance",
            "completed_awaiting_liquidation",
            "liquidated_closed",
          ].includes(row.tt.status)
        ) {
          continue;
        }
        const exStartMs = row.tt?.departureDateTime
          ? new Date(row.tt.departureDateTime).getTime()
          : buildManilaDateTimeMs(row.req.departureDate, row.req.departureTime, "08:00");
        const exEndMs = row.tt?.returnDateTime
          ? new Date(row.tt.returnDateTime).getTime()
          : buildManilaDateTimeMs(row.req.returnDate || row.req.departureDate, row.req.returnTime, "17:00");
        const overlaps =
          !Number.isNaN(exStartMs) &&
          !Number.isNaN(exEndMs) &&
          reqStartMs <= exEndMs &&
          reqEndMs >= exStartMs;
        if (!overlaps) continue;

        const vehId = row.tt?.vehicleId ?? row.req.requestedVehicleId;
        const drvId = row.tt?.driverId ?? row.req.requestedDriverId;
        const relayId = row.tt?.relayDriverId ?? null;
        if (vehId && chosenVehicleIds.includes(vehId)) {
          return `Selected vehicle is already scheduled on ${row.req.requestNumber} during these travel dates.`;
        }
        if ((drvId && chosenDriverIds.includes(drvId)) || (relayId && chosenDriverIds.includes(relayId))) {
          return `Selected driver is already scheduled on ${row.req.requestNumber} during these travel dates.`;
        }
      }
    }
  }

  const cleanToNo = (data.travelOrderNo || "").trim();
  if (!data.isEmergency && cleanToNo && cleanToNo !== "FOLLOW-UP TO DUE") {
    const matchingToReqs = await db
      .select({
        id: schema.tripRequests.id,
        officeId: schema.tripRequests.officeId,
        requestingOffice: schema.tripRequests.requestingOffice,
        status: schema.tripRequests.status,
      })
      .from(schema.tripRequests)
      .where(eq(schema.tripRequests.travelOrderNo, cleanToNo));

    const conflictingOtherOffice = matchingToReqs.find((r) => {
      if (excludeRequestId && r.id === excludeRequestId) return false;
      if (r.status === "cancelled") return false;
      const sameOffice =
        (options.officeId && r.officeId === options.officeId) ||
        r.requestingOffice.toLowerCase() === options.officeName.toLowerCase();
      return !sameOffice;
    });

    if (conflictingOtherOffice) {
      return `Travel Order "${cleanToNo}" is already registered under ${conflictingOtherOffice.requestingOffice}. Verify the Travel Order number.`;
    }

    const existingSameOfficeUnits = matchingToReqs.filter((r) => {
      if (excludeRequestId && r.id === excludeRequestId) return false;
      if (r.status === "cancelled") return false;
      return (
        (options.officeId && r.officeId === options.officeId) ||
        r.requestingOffice.toLowerCase() === options.officeName.toLowerCase()
      );
    }).length;

    if (existingSameOfficeUnits + requestedUnitsCount > maxCap) {
      return `Travel Order "${cleanToNo}" already has ${existingSameOfficeUnits} unit${existingSameOfficeUnits === 1 ? "" : "s"} requested. Adding ${requestedUnitsCount} more exceeds the PGSO policy limit of ${maxCap} vehicle unit${maxCap === 1 ? "" : "s"} per Travel Order.`;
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

    const reqRetDate = data.returnDate?.trim() || data.departureDate;
    const reqStartMs = buildManilaDateTimeMs(data.departureDate, data.departureTime, "07:30");
    const reqEndMs = buildManilaDateTimeMs(
      reqRetDate,
      data.returnTimeUponCompletion ? "23:59" : data.returnTime,
      "17:00"
    );
    const allKnownVehs = [...options.officeVehicles, ...(options.poolVehicles || [])];
    const allKnownDrvs = [...options.officeDrivers, ...(options.poolDrivers || [])];

    for (const row of activeReqs) {
      if (excludeRequestId && row.req.id === excludeRequestId) continue;
      if (
        row.tt &&
        (row.tt.paperReturnedAt ||
          [
            "cancelled_pre_issuance",
            "voided_post_issuance",
            "completed_awaiting_liquidation",
            "liquidated_closed",
          ].includes(row.tt.status))
      ) {
        continue;
      }
      const existingStart = toIsoDateOnly(row.req.departureDate);
      const existingEnd = toIsoDateOnly(row.req.returnDate) || existingStart;
      if (!existingStart) continue;

      const existStartMs = buildManilaDateTimeMs(existingStart, row.req.departureTime, "07:30");
      const existEndMs = buildManilaDateTimeMs(
        existingEnd,
        row.req.returnTimeUponCompletion ? "23:59" : row.req.returnTime,
        "17:00"
      );
      const overlaps =
        !isNaN(reqStartMs) && !isNaN(reqEndMs) && !isNaN(existStartMs) && !isNaN(existEndMs)
          ? reqStartMs < existEndMs && reqEndMs > existStartMs
          : data.departureDate <= existingEnd && reqRetDate >= existingStart;
      if (!overlaps) continue;

      const bookedVehId = row.tt?.vehicleId ?? row.req.requestedVehicleId;
      const bookedDrvId = row.tt?.driverId ?? row.req.requestedDriverId;
      const bookedRelayId = row.tt?.relayDriverId ?? null;
      const refLabel = row.tt?.tripTicketNumber || row.req.requestNumber;
      const existingRangeLabel =
        existingEnd > existingStart
          ? `${formatDate(existingStart)} – ${formatDate(existingEnd)}`
          : formatDate(existingStart);

      if (bookedVehId && chosenVehicleIds.includes(bookedVehId)) {
        const veh = allKnownVehs.find((v) => v.id === bookedVehId);
        return `Schedule Conflict: ${veh?.plateNo || "Selected vehicle"} already has a booking (${refLabel}) for ${existingRangeLabel}.`;
      }
      if (
        (bookedDrvId && chosenDriverIds.includes(bookedDrvId)) ||
        (bookedRelayId && chosenDriverIds.includes(bookedRelayId))
      ) {
        const matchedId =
          bookedDrvId && chosenDriverIds.includes(bookedDrvId)
            ? bookedDrvId
            : bookedRelayId!;
        const drv = allKnownDrvs.find((d) => d.id === matchedId);
        return `Schedule Conflict: ${drv?.fullName || "Selected driver"} is already assigned to ${refLabel} for ${existingRangeLabel}.`;
      }
    }
  }

  return null;
}

export function resolveRoRequestUnitFields(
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

    const allKnownVehicles = [...options.officeVehicles, ...(options.poolVehicles || [])];
    const allKnownDrivers = [...options.officeDrivers, ...(options.poolDrivers || [])];
    const selectedVeh = unit.vehicleId
      ? allKnownVehicles.find((v) => v.id === unit.vehicleId)
      : undefined;
    const selectedDrv = unit.driverId
      ? allKnownDrivers.find((d) => d.id === unit.driverId)
      : undefined;

    requestedVehicleId = unit.vehicleId || null;
    requestedDriverId = unit.driverId || null;
    unitFuelType = selectedVeh?.fuelType || "Diesel";
    vehicleText = selectedVeh
      ? `${selectedVeh.plateNo} (${selectedVeh.brand} ${selectedVeh.model})`
      : "PGSO Pool Vehicle (Pending PGSO Confirmation)";
    driverText = selectedDrv
      ? selectedDrv.fullName
      : "PGSO Pool Driver (Pending PGSO Confirmation)";
    if (
      data.poolReason?.trim() &&
      data.poolReason.trim().toLowerCase() !== data.purpose.trim().toLowerCase()
    ) {
      purposeExtra = ` [PGSO Pool • ${data.poolReason.trim()}]`;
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

export async function resolveRoOfficeContext() {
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
        inArray(schema.officeHeadDelegations.status, ["active", "scheduled"]),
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

export function mapRequestFilterBucket(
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

export function parseHourNumber(timeStr: string | null | undefined, fallbackHour: number): number {
  if (!timeStr) return fallbackHour;
  const match = timeStr.match(/(\d{1,2}):(\d{2})/);
  if (!match) return fallbackHour;
  const h = parseInt(match[1], 10);
  return isNaN(h) ? fallbackHour : Math.max(0, Math.min(23, h));
}
