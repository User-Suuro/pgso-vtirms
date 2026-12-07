import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { formatDate } from "@/lib/format-date";
import { getOfficeShortcut } from "@/lib/format-office";
import { getEncryptedFileUrl } from "@/lib/file-security";
import type {
  GoQueueRecord,
  GoRequestCategory,
} from "@/types/go.types";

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

export function resolveSignerTitle(user: {
  fullName: string;
  position: string | null;
  capitolOffice: string;
}): string {
  if (user.position && user.position.trim().length > 0) {
    return `${user.fullName} (${user.position})`;
  }
  const officeLower = (user.capitolOffice || "").toLowerCase();
  if (officeLower.includes("administrator")) {
    return `${user.fullName} (Provincial Administrator / By Authority)`;
  }
  return `${user.fullName} (Office of the Governor)`;
}

export function classifyGoCategory(req: schema.TripRequest): GoRequestCategory {
  if (req.isCivilianLending) return "civilian";
  if (req.approvalMode === "paper") return "paper";
  const dest = `${req.destination} ${req.purpose}`.toLowerCase();
  if (
    dest.includes("legazpi") ||
    dest.includes("naga") ||
    dest.includes("manila") ||
    dest.includes("quezon") ||
    dest.includes("sorsogon") ||
    dest.includes("albay") ||
    dest.includes("region v") ||
    dest.includes("out of province")
  ) {
    return "out_of_province";
  }
  return "ris";
}

export function buildGoQueueRecords(
  reqRows: {
    req: schema.TripRequest;
    veh: schema.Vehicle | null;
    drv: schema.User | null;
  }[],
  ttMap: Map<
    number,
    {
      tt: schema.TripTicket;
      veh: schema.Vehicle | null;
      drv: schema.User | null;
      ris: schema.RisIssuance | null;
    }
  >,
  userById: Map<number, schema.User>,
  dieselRate: number
): GoQueueRecord[] {
  const results: GoQueueRecord[] = [];

  for (const { req, veh, drv } of reqRows) {
    if (req.status === "draft" || req.status === "cancelled") {
      continue;
    }

    const isPending = req.status === "pending_executive";
    const isPaperIssued =
      req.approvalMode === "paper" &&
      ["approved", "dispatched", "completed", "liquidated"].includes(req.status);
    const isSigned = Boolean(req.executiveApprovedAt) || isPaperIssued;
    const isReturnedByGo =
      req.status === "deficiency_flagged" &&
      (req.deficiencyReason || "").toLowerCase().includes("go");

    if (!isPending && !isSigned && !isReturnedByGo) {
      continue;
    }

    const bucket: GoQueueRecord["bucket"] = isPending
      ? "pending"
      : isReturnedByGo
        ? "returned"
        : "signed";

    const linked = ttMap.get(req.id);
    const activeVeh = linked?.veh || veh;
    const activeDrv = linked?.drv || drv;
    const officeHeadUser = req.officeHeadApprovedById
      ? userById.get(req.officeHeadApprovedById)
      : null;

    const category = classifyGoCategory(req);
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

    let statusLabel = "Pending RIS Sign-Off";
    let statusTone: GoQueueRecord["statusTone"] = "amber";
    if (bucket === "returned") {
      statusLabel = "Disapproved / Returned";
      statusTone = "destructive";
    } else if (bucket === "signed") {
      statusLabel = req.isCivilianLending
        ? "Memo Verified"
        : isPaperIssued && !req.executiveApprovedAt
          ? "Paper • PGSO Issued"
          : "Signed RIS • To PGSO";
      statusTone = "emerald";
    } else if (req.isCivilianLending) {
      statusLabel = "Verify GO Memo";
      statusTone = "destructive";
    } else if (category === "out_of_province") {
      statusLabel = "Out-of-Province RIS";
      statusTone = "amber";
    } else if (req.approvalMode === "paper") {
      statusLabel = "Paper • Log Receipt";
      statusTone = "amber";
    }

    results.push({
      id: req.id,
      requestId: req.id,
      identifier: linked?.tt.tripTicketNumber || req.requestNumber,
      requestNumber: req.requestNumber,
      tripTicketNumber: linked?.tt.tripTicketNumber || null,
      travelOrderNo:
        req.travelOrderNo || (req.isEmergency ? "FOLLOW-UP TO DUE" : "Pending TO"),
      travelOrderGroupId: req.travelOrderGroupId || null,
      requestingOffice: req.requestingOffice,
      officeShort: getOfficeShortcut(req.requestingOffice),
      requesterName: req.requesterName,
      officeHeadName: officeHeadUser?.fullName || null,
      destination: req.destination,
      purpose: req.purpose,
      departureDateIso: toIsoDateOnly(req.departureDate),
      departureDateLabel: formatDate(req.departureDate),
      departureTimeLabel: `${req.departureTime || "07:30"} - ${req.returnTime || "17:00"}`,
      returnDateIso: toIsoDateOnly(req.returnDate || req.departureDate),
      returnDateLabel: formatDate(req.returnDate || req.departureDate),
      returnTimeLabel: req.returnTime || "17:00",
      vehicleLabel: activeVeh
        ? `${activeVeh.plateNo} • ${activeVeh.brand} ${activeVeh.model}`
        : req.borrowedPlateNo
          ? `${req.borrowedPlateNo} • ${req.borrowedModel || "Borrowed Unit"}`
          : "PGSO Central Pool",
      driverLabel: activeDrv
        ? activeDrv.fullName
        : req.borrowedDriverName || "PGSO Pool Chauffeur",
      fuelLabel: `${litersNum.toFixed(1)} L ${fuelType}`,
      fuelLiters: litersNum,
      estimatedCostPeso: litersNum * dieselRate,
      risNetIssuedNote,
      approvalMode: req.approvalMode,
      isCivilianLending: Boolean(req.isCivilianLending),
      isEmergency: Boolean(req.isEmergency),
      category,
      bucket,
      statusLabel,
      statusTone,
      requestStatus: req.status,
      ticketStatus: linked?.tt.status || null,
      executiveApprovedAtLabel: req.executiveApprovedAt
        ? `${formatDate(req.executiveApprovedAt)} | ${new Date(
            req.executiveApprovedAt
          ).toLocaleTimeString("en-US", {
            hour: "numeric",
            minute: "2-digit",
            hour12: true,
            timeZone: "Asia/Manila",
          })}`
        : null,
      executiveApprovedByTitle: req.executiveApprovedByTitle || null,
      deficiencyRemarks: req.deficiencyRemarks || null,
      hasMemoAttachment: Boolean(req.goEndorsementMemoFileId),
      hasToAttachment: Boolean(req.travelOrderFileId),
    });
  }

  return results;
}

export async function resolveGoContext() {
  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    throw new Error("Database connection unavailable");
  }

  const session = await getSession();
  if (!session || (session.role !== "go" && session.role !== "admin")) {
    throw new Error("Unauthorized executive session");
  }

  const [dbUser, settingsRows, allUsers, reqRows, ttRows] = await Promise.all([
    db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, session.id))
      .then((rows) => rows[0]),
    db.select().from(schema.systemSettings),
    db.select().from(schema.users),
    db
      .select({
        req: schema.tripRequests,
        veh: schema.vehicles,
        drv: schema.users,
      })
      .from(schema.tripRequests)
      .leftJoin(schema.vehicles, eq(schema.tripRequests.requestedVehicleId, schema.vehicles.id))
      .leftJoin(schema.users, eq(schema.tripRequests.requestedDriverId, schema.users.id))
      .orderBy(desc(schema.tripRequests.createdAt)),
    db
      .select({
        tt: schema.tripTickets,
        veh: schema.vehicles,
        drv: schema.users,
        ris: schema.risIssuances,
      })
      .from(schema.tripTickets)
      .leftJoin(schema.vehicles, eq(schema.tripTickets.vehicleId, schema.vehicles.id))
      .leftJoin(schema.users, eq(schema.tripTickets.driverId, schema.users.id))
      .leftJoin(schema.risIssuances, eq(schema.risIssuances.tripTicketId, schema.tripTickets.id)),
  ]);

  const dieselRateStr =
    settingsRows.find((s) => s.settingKey === "fuel_price_diesel")?.value || "68.50";
  const dieselRate = parseFloat(dieselRateStr) || 68.5;

  const ttMap = new Map<
    number,
    {
      tt: schema.TripTicket;
      veh: schema.Vehicle | null;
      drv: schema.User | null;
      ris: schema.RisIssuance | null;
    }
  >();
  for (const row of ttRows) {
    ttMap.set(row.tt.tripRequestId, row);
  }

  const userById = new Map(allUsers.map((u) => [u.id, u]));
  const items = buildGoQueueRecords(reqRows, ttMap, userById, dieselRate);

  const userName = dbUser?.fullName || session.fullName;
  const userPosition = dbUser?.position || "Provincial Administrator • GO / PA";
  const signerTitleLabel = resolveSignerTitle({
    fullName: userName,
    position: dbUser?.position || null,
    capitolOffice: dbUser?.capitolOffice || session.capitolOffice,
  });

  return {
    session,
    dbUser,
    userName,
    userPosition,
    signerTitleLabel,
    signatureImageId: dbUser?.signatureImageId || null,
    signatureImageUrl: dbUser?.signatureImageId
      ? getEncryptedFileUrl(dbUser.signatureImageId, { scope: "trip_ticket_doc" })
      : null,
    dieselRate,
    items,
    reqRows,
    ttMap,
    userById,
  };
}
