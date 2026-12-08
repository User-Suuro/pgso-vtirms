"use server";

import { revalidatePath } from "next/cache";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { formatDate } from "@/lib/format-date";
import { getOfficeShortcut } from "@/lib/format-office";
import { getEncryptedFileUrl } from "@/lib/file-security";
import { getGroupableTravelOrderKey } from "@/lib/convoy-grouping";
import { evaluateUnitAndDriverReadiness } from "@/lib/fleet-readiness";
import { parseDeficiencyIssues } from "@/lib/deficiency-issues";
import {
  getTripRequestActivityLogs,
  logTripRequestActivity,
} from "@/lib/trip-request-activity";
import {
  roNewRequestSchema,
  type RoNewRequestInput,
} from "@/schemas/ro-request.schema";
import type {
  RoRequestDetailViewData,
  RoRequestEditFileMeta,
  RoRequestEditPayload,
} from "@/types/ro.types";
import {
  resolveDraftNextStatus,
  resolveRoOfficeContext,
  resolveRoRequestUnitFields,
  toIsoDateOnly,
  validateRoRequestGuards,
} from "./ro.helpers";
import { getRoRequestsPageDataAction } from "./requests.actions";
import { getRoNewRequestOptionsAction } from "./new-request.actions";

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
            ris: schema.risIssuances,
          })
          .from(schema.tripTickets)
          .leftJoin(schema.vehicles, eq(schema.tripTickets.vehicleId, schema.vehicles.id))
          .leftJoin(schema.tripLiquidations, eq(schema.tripLiquidations.tripTicketId, schema.tripTickets.id))
          .leftJoin(schema.risIssuances, eq(schema.risIssuances.tripTicketId, schema.tripTickets.id))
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

  const approverIds = Array.from(
    new Set(
      [
        req.officeHeadApprovedById,
        req.executiveApprovedById,
        linkedTt?.ris?.issuedByUserId,
      ].filter((id): id is number => typeof id === "number" && id > 0)
    )
  );

  const [drv, regRows, insRows, approverRows, activityLogs, stopRows] = await Promise.all([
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
    approverIds.length > 0
      ? db.select().from(schema.users).where(inArray(schema.users.id, approverIds))
      : Promise.resolve([]),
    getTripRequestActivityLogs(req.id),
    linkedTt?.tt.id
      ? db
          .select()
          .from(schema.itineraryStops)
          .where(eq(schema.itineraryStops.tripTicketId, linkedTt.tt.id))
          .orderBy(schema.itineraryStops.id)
      : Promise.resolve([]),
  ]);

  const approverMap = new Map(approverRows.map((u) => [u.id, u]));
  const headUser = req.officeHeadApprovedById
    ? approverMap.get(req.officeHeadApprovedById) || null
    : null;
  const execUser = req.executiveApprovedById
    ? approverMap.get(req.executiveApprovedById) || null
    : null;
  const ttpUser = linkedTt?.ris?.issuedByUserId
    ? approverMap.get(linkedTt.ris.issuedByUserId) || null
    : null;

  const endorsedLog = activityLogs.find((l) => l.actionType === "endorsed");
  const execLog = activityLogs.find((l) => l.actionType === "executive_approved");
  const dispatchedLog = activityLogs.find((l) => l.actionType === "dispatched");

  const officeHeadApproverName =
    headUser?.fullName ||
    endorsedLog?.actorName ||
    (req.officeHeadApprovedAt && req.approvalMode === "paper"
      ? "Verified Wet-Ink Department Signatory"
      : null);
  const officeHeadApproverRole = headUser
    ? headUser.isOfficeHead
      ? "Office Head"
      : "Acting Head"
    : endorsedLog?.actorRole || (req.officeHeadApprovedAt ? "Office Head" : null);

  const executiveApproverName =
    execUser?.fullName ||
    execLog?.actorName ||
    (req.executiveApprovedAt ? req.executiveApprovedByTitle : null) ||
    null;

  const ttpDispatchedByName =
    ttpUser?.fullName ||
    dispatchedLog?.actorName ||
    (linkedTt?.tt ? "PGSO Trip Ticket Officer" : null);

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

  const isReturnedByHead =
    req.status === "deficiency_flagged" &&
    (req.deficiencyReason || "").toLowerCase().includes("head");
  const isReturnedByGo =
    req.status === "deficiency_flagged" &&
    ((req.deficiencyReason || "").toLowerCase().includes("go") ||
      (req.deficiencyReason || "").toLowerCase().includes("governor") ||
      (req.deficiencyReason || "").toLowerCase().includes("executive"));
  const isReturnedByPgso =
    req.status === "deficiency_flagged" && !isReturnedByHead && !isReturnedByGo;

  const isPaperHeadVerified =
    req.approvalMode === "paper" &&
    (Boolean(linkedTt?.tt) ||
      Boolean(linkedTt?.tt.signedCopyReceivedAt) ||
      req.status === "pending_dispatch" ||
      req.status === "approved" ||
      req.status === "dispatched" ||
      req.status === "liquidated");

  const timeline: RoRequestDetailViewData["timeline"] = [
    {
      label: "Staff Submitted",
      detail: `${req.requesterName} on ${formatDate(req.createdAt)}`,
      tone: "done",
    },
    {
      label: "Office Head Sign-Off",
      detail: req.officeHeadApprovedAt
        ? `Endorsed${officeHeadApproverName ? ` by ${officeHeadApproverName}` : ""} on ${formatDate(req.officeHeadApprovedAt)}`
        : isPaperHeadVerified
          ? "Wet-ink paper signature verified on dispatch"
          : isReturnedByHead
            ? `Returned by Head: ${req.deficiencyRemarks || "Correction needed"}`
            : "Pending Department Head / Acting Head review",
      tone:
        req.officeHeadApprovedAt || isPaperHeadVerified
          ? "done"
          : isReturnedByHead
            ? "error"
            : req.status === "pending_office_head"
              ? "active"
              : "pending",
    },
    {
      label: "Executive Sign-Off",
      detail:
        req.executiveApprovedAt || linkedTt?.tt
          ? `Signed${executiveApproverName ? ` by ${executiveApproverName}` : ""}${req.executiveApprovedAt ? ` on ${formatDate(req.executiveApprovedAt)}` : ""}`
          : isReturnedByGo
            ? `Returned by GO / PA: ${req.deficiencyRemarks || "Correction needed"}`
            : req.approvalMode === "paper"
              ? "Wet-ink paper signature verified on dispatch"
              : "Waiting Governor / PA executive sign-off",
      tone:
        req.executiveApprovedAt || linkedTt?.tt
          ? "done"
          : isReturnedByGo
            ? "error"
            : req.status === "pending_executive"
              ? "active"
              : "pending",
    },
    {
      label: "PGSO Dispatch & RIS",
      detail: linkedTt?.tt
        ? `Issued ${linkedTt.tt.tripTicketNumber}${ttpDispatchedByName ? ` by ${ttpDispatchedByName}` : ""}`
        : isReturnedByPgso
          ? req.deficiencyRemarks || "Returned by PGSO TTP for correction"
          : req.status === "pending_dispatch" || req.status === "approved"
            ? "Waiting PGSO TTP verification & RIS numbering"
            : "Awaiting prior approvals",
      tone: linkedTt?.tt
        ? "done"
        : isReturnedByPgso
          ? "error"
          : req.status === "pending_dispatch" || req.status === "approved"
            ? "active"
            : "pending",
    },
    {
      label: "Post-Trip Liquidation",
      detail: linkedTt?.liq
        ? `Liquidated on ${formatDate(linkedTt.liq.liquidatedAt)}`
        : linkedTt?.tt
          ? `Ticket ${linkedTt.tt.tripTicketNumber} (${linkedTt.tt.status.replace(/_/g, " ")}) — submit odometer & fuel`
          : "Greyed out until trip ticket is dispatched",
      tone:
        linkedTt?.liq ||
        linkedTt?.tt.status === "liquidated_closed" ||
        req.status === "liquidated"
          ? "done"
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

  const groupKey = getGroupableTravelOrderKey(
    match.travelOrderGroupId || match.travelOrderNo
  );
  const convoySiblings = groupKey
    ? requestsData.requests.filter(
        (r) =>
          getGroupableTravelOrderKey(r.travelOrderGroupId || r.travelOrderNo) ===
          groupKey
      )
    : [];
  const convoyUnits: RoRequestDetailViewData["convoyUnits"] =
    convoySiblings.length > 1
      ? convoySiblings.map((sib) => ({
          id: String(sib.id),
          identifier: sib.identifier,
          vehicleLabel: sib.vehicleLabel,
          driverLabel: sib.driverLabel,
          statusLabel: sib.statusLabel,
          statusTone: sib.statusTone,
          isCurrent: sib.requestId === match.requestId,
          href: `/ro/requests/${encodeURIComponent(sib.identifier)}`,
        }))
      : [];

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
    officeHeadApproverName,
    officeHeadApproverRole,
    officeHeadSignatureUrl:
      req.approvalMode === "digital" && headUser?.signatureImageId
        ? getEncryptedFileUrl(headUser.signatureImageId, { scope: "trip_ticket_doc" })
        : null,
    executiveApproverName,
    executiveSignatureUrl:
      req.approvalMode === "digital" && execUser?.signatureImageId
        ? getEncryptedFileUrl(execUser.signatureImageId, { scope: "trip_ticket_doc" })
        : null,
    ttpDispatchedByName,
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
    additionalTravelOrder: req.additionalTravelOrderNo
      ? {
          travelOrderNo: req.additionalTravelOrderNo,
          fileId: req.additionalTravelOrderFileId ?? null,
          fileName: `Additional_TO_${req.additionalTravelOrderNo}`,
          fileUrl: req.additionalTravelOrderFileId
            ? getEncryptedFileUrl(req.additionalTravelOrderFileId, { scope: "trip_ticket_doc" })
            : null,
          reason: req.additionalTravelOrderReason || null,
          addedAt: req.additionalTravelOrderAddedAt
            ? formatDate(req.additionalTravelOrderAddedAt)
            : null,
        }
      : null,
    signedTtFileUrl: getEncryptedFileUrl(
      req.tripTicketFileId ||
        linkedTt?.tt.tripTicketFileId ||
        linkedTt?.tt.physicalTicketFileId,
      { scope: "trip_ticket_doc" }
    ),
    signedRisFileUrl: getEncryptedFileUrl(
      req.risFileId || linkedTt?.tt.risFileId,
      { scope: "trip_ticket_doc" }
    ),
    vehiclePlateNo: veh?.plateNo || req.borrowedPlateNo || null,
    vehicleBrandModel: veh
      ? `${veh.brand} ${veh.model}`.trim()
      : req.borrowedModel || null,
    vehicleIsInsured: Boolean(
      insRows[0]?.expiryDate && new Date(insRows[0].expiryDate).getTime() >= Date.now()
    ),
    vehicleIsRegistered: Boolean(
      regRows[0]?.expiryDate && new Date(regRows[0].expiryDate).getTime() >= Date.now()
    ),
    vehicleOdometerKm: veh?.odometerKm ?? null,
    vehicleTankBalanceLiters: veh?.fuelBalanceLiters ?? null,
    vehicleOfficeCode: veh?.assignedOffice
      ? getOfficeShortcut(veh.assignedOffice)
      : req.borrowedPlateNo
        ? "Borrowed"
        : null,
    driverLicenseNo: drv?.licenseNo || null,
    driverOfficeCode: drv?.capitolOffice
      ? getOfficeShortcut(drv.capitolOffice)
      : req.borrowedDriverName
        ? "External"
        : null,
    fuelType:
      linkedTt?.ris?.fuelType ||
      req.fuelType ||
      veh?.fuelType ||
      "diesel",
    risSequenceNo: linkedTt?.ris?.risSequenceNo ?? null,
    risDepotSource: linkedTt?.ris?.depotSource ?? null,
    risIssuedAtLabel: linkedTt?.ris?.issuedAt
      ? formatDate(linkedTt.ris.issuedAt)
      : null,
    chargeTo: req.chargeTo || linkedTt?.tt.chargeTo || officeShort,
    attachments,
    timeline,
    activityLogs,
    itineraryStops: stopRows.map((s) => ({
      travelDateTime: [
        s.tripDate ? String(s.tripDate).slice(0, 10) : "",
        (s.departureTime || "").trim(),
      ]
        .filter(Boolean)
        .join(" "),
      origin: (s.fromPlace || "").trim(),
      destination: (s.toPlace || "").trim(),
      distanceKm: Number(s.kmsTravelled || 0),
    })),
    liquidationPreview: linkedTt?.liq
      ? {
          startingOdometer: linkedTt.liq.startingOdometer,
          endingOdometer: linkedTt.liq.endingOdometer,
          totalDistanceKm: Math.max(
            0,
            linkedTt.liq.endingOdometer - linkedTt.liq.startingOdometer
          ),
          actualFuelConsumedLiters: linkedTt.liq.actualFuelConsumedLiters || "0",
          fuelCost: linkedTt.liq.fuelCost || null,
          remarks: linkedTt.liq.remarks || null,
        }
      : null,
    convoyUnits,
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

  if (req.status !== "deficiency_flagged") {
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
    vehicleSource === "pool"
      ? "both"
      : "both";

  const parsedFuel = parseFloat(req.estimatedFuelLiters || "0");
  const isNoFuel = !Number.isFinite(parsedFuel) || parsedFuel <= 0;
  const fuelStr = isNoFuel ? "0" : String(parsedFuel);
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
    documentType:
      req.documentType === "project_proposal" || req.documentType === "request_letter"
        ? req.documentType
        : "travel_order",
    isEmergency: Boolean(req.isEmergency),
    urgentReason,
    travelOrderNo:
      req.travelOrderNo === "FOLLOW-UP TO DUE" ? "" : req.travelOrderNo || "",
    travelOrderDateIssued:
      toIsoDateOnly(req.issuanceDate) ||
      toIsoDateOnly(req.createdAt) ||
      toIsoDateOnly(new Date()),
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
    returnTimeUponCompletion: Boolean(req.returnTimeUponCompletion),
    allowanceBasis:
      req.allowanceBasis === "per_diem" ? "per_diems" : "official_time",
    chargeTo: req.chargeTo || options.officeShort || options.officeName,
    remarks: req.remarks || "",
    vehicleSource,
    poolProvision,
    poolReason: poolReason || "",
    poolTerrain,
    ownUnits: [
      {
        vehicleId: req.requestedVehicleId ?? defaultVehId,
        driverId: req.requestedDriverId ?? defaultDrvId,
        relayDriverId: null,
        fuelLiters: fuelStr,
        noFuelNeeded: isNoFuel,
      },
    ],
    poolUnits: [
      {
        seaterCount: 8,
        preferredVehicleType: "Passenger Van (12-15 Seaters • HiAce)",
        cargoSpecs: "",
        vehicleId: req.requestedVehicleId ?? (defaultVehId || null),
        driverId: req.requestedDriverId ?? (defaultDrvId || null),
        fuelLiters: fuelStr,
        noFuelNeeded: isNoFuel,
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
        noFuelNeeded: isNoFuel,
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

  if (req.status !== "deficiency_flagged") {
    return {
      success: false as const,
      error: "Submitted requests cannot be edited unless returned for revision.",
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
  let nextStatus: typeof schema.tripRequests.$inferSelect.status = req.status;
  if (req.status === "deficiency_flagged") {
    if (data.approvalMode === "paper") {
      nextStatus = "pending_dispatch";
    } else {
      const existingLogs = await getTripRequestActivityLogs(req.id);
      const lastReturnLog = existingLogs.find((l) => l.actionType === "returned");
      const actorRoleLower = (lastReturnLog?.actorRole || "").toLowerCase();
      const reasonLower = (req.deficiencyReason || "").toLowerCase();

      if (actorRoleLower.includes("office head") || reasonLower.includes("head")) {
        nextStatus = "pending_office_head";
      } else if (
        actorRoleLower.includes("go / pa") ||
        actorRoleLower.includes("executive") ||
        reasonLower.includes("go / pa") ||
        reasonLower.includes("governor") ||
        reasonLower.includes("executive")
      ) {
        nextStatus = "pending_executive";
      } else if (actorRoleLower.includes("pgso") || Boolean(req.deficiencyReason)) {
        nextStatus = "pending_dispatch";
      } else {
        nextStatus = resolveDraftNextStatus(updatedReqSnapshot);
      }
    }
  } else if (req.status === "draft") {
    nextStatus = resolveDraftNextStatus(updatedReqSnapshot);
  }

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
      departureDate: new Date(`${data.departureDate}T12:00:00`),
      departureTime: data.departureTime,
      returnDate: new Date(`${data.returnDate}T12:00:00`),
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
      chargeTo: data.chargeTo?.trim() || null,
      remarks: data.remarks?.trim() || null,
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
