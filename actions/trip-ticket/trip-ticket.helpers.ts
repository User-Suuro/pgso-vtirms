import { eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getEncryptedFileUrl } from "@/lib/file-security";
import { DEFAULT_NEXT_RIS_COUNTER } from "@/types/settings.types";
import type { ConvoyUnitSummary } from "@/types/trip-ticket.types";

export function toISODateOnly(val: unknown): string {
  if (!val) return "";
  if (val instanceof Date) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, "0");
    const d = String(val.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  const str = String(val).trim();
  const dateMatch = str.match(/^\d{4}-\d{2}-\d{2}/);
  if (dateMatch) return dateMatch[0];
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, "0");
    const d = String(parsed.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return str;
}

export function parseTripDateTime(
  dateVal: unknown,
  timeVal?: string | null,
  fallbackTime = "08:00"
): Date {
  const dateIso = toISODateOnly(dateVal);
  if (!dateIso) return new Date();
  const rawTime = (timeVal || fallbackTime).trim();
  const ampmMatch = rawTime.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  let hhmm = rawTime;
  if (ampmMatch) {
    let h = parseInt(ampmMatch[1], 10);
    const m = ampmMatch[2];
    const period = ampmMatch[3].toUpperCase();
    if (period === "PM" && h < 12) h += 12;
    if (period === "AM" && h === 12) h = 0;
    hhmm = `${String(h).padStart(2, "0")}:${m}`;
  }
  const candidate = new Date(`${dateIso}T${hhmm.slice(0, 5)}:00`);
  if (!isNaN(candidate.getTime())) return candidate;
  const fallback = new Date(dateIso);
  return !isNaN(fallback.getTime()) ? fallback : new Date();
}

export async function getFileMeta(fileId: number | null | undefined) {
  if (!fileId) return { id: null, filename: null, url: null };
  const [f] = await db.select().from(schema.files).where(eq(schema.files.id, fileId));
  if (!f) return { id: null, filename: null, url: null };
  return {
    id: f.id,
    filename: f.originalFilename,
    url: getEncryptedFileUrl(f.id, { scope: "trip_ticket_doc" }),
  };
}

/**
 * Allocates the next unique RIS sequence number using both system_settings and
 * the maximum existing ris_sequence_no, then persists next_ris_counter.
 */
export async function allocateNextRisSequence(): Promise<number> {
  const [counterSetting] = await db
    .select()
    .from(schema.systemSettings)
    .where(eq(schema.systemSettings.settingKey, "next_ris_counter"));

  const [maxRow] = await db
    .select({
      maxSeq: sql<number | null>`MAX(CASE WHEN ${schema.risIssuances.risSequenceNo} < 1000000 THEN ${schema.risIssuances.risSequenceNo} ELSE NULL END)`,
    })
    .from(schema.risIssuances);

  const fromSetting = counterSetting
    ? parseInt(counterSetting.value, 10) || DEFAULT_NEXT_RIS_COUNTER
    : DEFAULT_NEXT_RIS_COUNTER;
  const fromDbMax = (Number(maxRow?.maxSeq) || 0) + 1;
  let nextSeq = Math.max(fromSetting, fromDbMax, DEFAULT_NEXT_RIS_COUNTER);

  while (true) {
    const [collision] = await db
      .select({ id: schema.risIssuances.id })
      .from(schema.risIssuances)
      .where(eq(schema.risIssuances.risSequenceNo, nextSeq));
    if (!collision) break;
    nextSeq += 1;
  }

  const nextCounterValue = String(nextSeq + 1);
  if (counterSetting) {
    await db
      .update(schema.systemSettings)
      .set({ value: nextCounterValue })
      .where(eq(schema.systemSettings.settingKey, "next_ris_counter"));
  } else {
    await db.insert(schema.systemSettings).values({
      settingKey: "next_ris_counter",
      value: nextCounterValue,
      description: "Next sequential Requisition & Issue Slip (RIS) control number",
    });
  }

  return nextSeq;
}

export function buildManilaDateTimeMs(
  dateVal: Date | string | null | undefined,
  timeVal: string | null | undefined,
  fallbackClock = "08:00"
): number {
  const iso = toISODateOnly(dateVal);
  if (!iso) return 0;
  const rawClock = (timeVal || fallbackClock).trim();
  const match = rawClock.match(/^(\d{1,2}):(\d{2})/);
  const hh = match ? String(Math.min(23, Number(match[1]))).padStart(2, "0") : fallbackClock.slice(0, 2);
  const mm = match ? String(Math.min(59, Number(match[2]))).padStart(2, "0") : fallbackClock.slice(3, 5);
  return new Date(`${iso}T${hh}:${mm}:00+08:00`).getTime();
}

export function doManilaTimeWindowsOverlap(
  aStartMs: number,
  aEndMs: number,
  bStartMs: number,
  bEndMs: number
): boolean {
  if (!aStartMs || !bStartMs) return false;
  const safeAEnd = aEndMs >= aStartMs ? aEndMs : aStartMs + 60 * 60 * 1000;
  const safeBEnd = bEndMs >= bStartMs ? bEndMs : bStartMs + 60 * 60 * 1000;
  return aStartMs < safeBEnd && safeAEnd > bStartMs;
}

const PLACEHOLDER_TRAVEL_ORDER_LABELS = new Set([
  "emergency-dispatch-pending",
  "follow-up to due",
  "signed to attached",
  "to attached",
  "attached",
  "n/a",
  "none",
  "pending",
]);

export function isRealTravelOrderNo(val: string | null | undefined): boolean {
  const clean = (val || "").trim();
  if (!clean) return false;
  return !PLACEHOLDER_TRAVEL_ORDER_LABELS.has(clean.toLowerCase());
}

/**
 * Retrieves sibling convoy units sharing the same hidden travelOrderGroupId
 * (falling back to travelOrderNo for legacy records with a real TO number).
 */
export async function getConvoyUnitsForTravelOrder(
  travelOrderNo: string | null | undefined,
  currentRequestId: number,
  travelOrderGroupId?: string | null
): Promise<ConvoyUnitSummary[]> {
  const cleanGroup = (travelOrderGroupId || "").trim();
  const cleanTo = (travelOrderNo || "").trim();
  const hasValidTo = isRealTravelOrderNo(cleanTo);

  if (!cleanGroup && !hasValidTo) return [];

  const rawSiblings = await db
    .select({
      req: schema.tripRequests,
      veh: schema.vehicles,
    })
    .from(schema.tripRequests)
    .leftJoin(schema.vehicles, eq(schema.tripRequests.requestedVehicleId, schema.vehicles.id))
    .where(
      cleanGroup
        ? eq(schema.tripRequests.travelOrderGroupId, cleanGroup)
        : eq(schema.tripRequests.travelOrderNo, cleanTo)
    )
    .orderBy(schema.tripRequests.id);

  const siblings = rawSiblings.filter((s) => s.req.status !== "draft");
  if (siblings.length <= 1) return [];

  const reqIds = siblings.map((s) => s.req.id);
  const linkedTts = await db
    .select({
      tt: schema.tripTickets,
      veh: schema.vehicles,
      ris: schema.risIssuances,
      liq: schema.tripLiquidations,
    })
    .from(schema.tripTickets)
    .leftJoin(schema.vehicles, eq(schema.tripTickets.vehicleId, schema.vehicles.id))
    .leftJoin(schema.risIssuances, eq(schema.risIssuances.tripTicketId, schema.tripTickets.id))
    .leftJoin(schema.tripLiquidations, eq(schema.tripLiquidations.tripTicketId, schema.tripTickets.id))
    .where(inArray(schema.tripTickets.tripRequestId, reqIds));

  return siblings.map(({ req, veh }) => {
    const matched = linkedTts.find((item) => item.tt.tripRequestId === req.id);
    const activeVeh = matched?.veh || veh;
    const vehicleLabel = activeVeh
      ? `${activeVeh.plateNo} — ${activeVeh.brand} ${activeVeh.model}`
      : req.borrowedPlateNo
        ? `${req.borrowedPlateNo} — ${req.borrowedModel || "Borrowed Unit"}`
        : "Awaiting PGSO Pool Assignment";
    const identifier = matched?.tt.tripTicketNumber || req.requestNumber;

    return {
      id: req.id,
      identifier,
      requestNumber: req.requestNumber,
      tripTicketNumber: matched?.tt.tripTicketNumber || null,
      requestType: req.requestType,
      isWalkIn: Boolean(req.isWalkIn),
      vehicleLabel,
      risNumber: matched?.ris?.risNumber || null,
      ticketStatus: matched?.tt.status || null,
      hasLiquidation: Boolean(matched?.liq?.id),
      href: matched?.tt.tripTicketNumber
        ? `/trip-tickets/${encodeURIComponent(matched.tt.tripTicketNumber)}`
        : `/trip-tickets/dispatch/${encodeURIComponent(req.requestNumber)}`,
      isCurrent: req.id === currentRequestId,
    };
  });
}
