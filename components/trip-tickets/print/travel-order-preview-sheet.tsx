"use client";

export interface TravelOrderPreviewData {
  documentType?: "travel_order" | "project_proposal" | "request_letter";
  requestingOffice: string;
  issuanceDate?: string | null;
  passengers: string[];
  destination?: string | null;
  departureDate: string;
  departureTime?: string | null;
  returnDate?: string | null;
  returnTime?: string | null;
  returnTimeUponCompletion?: boolean;
  purpose: string;
  allowanceBasis?: "official_time_only" | "per_diem";
  approvingAuthority?: string | null;
  recommendingApprover?: string | null;
  vehicleLabel?: string | null;
  driverLabel?: string | null;
}

function formatReadableDate(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso.includes("T") ? iso : `${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function getDocumentHeading(
  type?: "travel_order" | "project_proposal" | "request_letter"
): string {
  if (type === "project_proposal") return "PROJECT PROPOSAL / FUEL REQUEST";
  if (type === "request_letter") return "OFFICIAL REQUEST LETTER";
  return "TRAVEL ORDER";
}

/**
 * View-only preview of the encoded Capitol Travel Order / Supporting Document.
 * Matches the real Provincial Government of Camarines Norte bond-paper format.
 * Not meant for printing (physical TO is already prepared outside the system).
 */
export function TravelOrderPreviewSheet({
  data,
}: {
  data: TravelOrderPreviewData;
}) {
  const heading = getDocumentHeading(data.documentType);
  const depDateText = formatReadableDate(data.departureDate);
  const depText = data.departureTime
    ? `${depDateText} • ${data.departureTime}`
    : depDateText;

  const retDateText = data.returnDate
    ? formatReadableDate(data.returnDate)
    : depDateText;
  const retText = data.returnTimeUponCompletion
    ? `${retDateText} • Upon Completion`
    : data.returnTime
      ? `${retDateText} • ${data.returnTime}`
      : retDateText;

  const isPerDiem = data.allowanceBasis === "per_diem";

  return (
    <section className="relative bg-white text-slate-900 border border-slate-300 shadow-lg p-10 space-y-5 text-sm overflow-hidden select-none">
      {/* Subtle view-only watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
      >
        <span className="-rotate-24 text-3xl font-extrabold uppercase tracking-[0.2em] text-slate-900/[0.05] border-2 border-slate-900/[0.06] px-6 py-2">
          Reference Preview Only
        </span>
      </div>

      {/* Capitol Header */}
      <div className="flex items-center justify-between gap-4 pb-3 border-b-2 border-slate-800 text-center">
        <div className="size-16 rounded-full border border-slate-300 p-1 flex items-center justify-center shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.svg"
            alt="Province of Camarines Norte Seal"
            className="size-full object-contain"
          />
        </div>
        <div className="flex-1 space-y-0.5">
          <p className="text-xs font-serif">Republic of the Philippines</p>
          <h3 className="text-base font-bold uppercase tracking-wider font-serif">
            Province of Camarines Norte
          </h3>
          <h4 className="text-sm font-bold uppercase tracking-wide">
            {data.requestingOffice || "Provincial Capitol Office"}
          </h4>
        </div>
        <div className="size-16 rounded-full border border-slate-300 p-1 flex items-center justify-center shrink-0 bg-slate-50">
          <span className="text-[10px] font-bold uppercase text-slate-600 text-center leading-tight">
            Ref
            <br />
            Copy
          </span>
        </div>
      </div>

      {/* Title & Optional Issuance Date */}
      <div className="text-center space-y-1">
        <h2 className="text-lg font-extrabold uppercase tracking-widest">
          {heading}
        </h2>
        {data.issuanceDate && (
          <p className="text-xs text-slate-600 text-right">
            Date of Issuance:{" "}
            <span className="font-semibold text-slate-900">
              {formatReadableDate(data.issuanceDate)}
            </span>
          </p>
        )}
      </div>

      {/* TO: Recipients */}
      <div className="flex gap-4 items-start">
        <span className="font-bold uppercase w-12 shrink-0">TO:</span>
        <div className="space-y-0.5">
          {data.passengers.length > 0 ? (
            data.passengers.map((person, idx) => (
              <p
                key={`${person}-${idx}`}
                className={idx === 0 ? "font-bold" : "font-normal"}
              >
                {person}
              </p>
            ))
          ) : (
            <p className="text-slate-400 italic">No passengers listed</p>
          )}
        </div>
      </div>

      <p className="text-sm text-slate-800">
        You are hereby directed to undertake the following itinerary of travel,
        to wit:
      </p>

      {/* Core Travel Fields */}
      <div className="space-y-2.5 text-sm">
        <div className="grid grid-cols-[180px_1fr] gap-2 items-baseline">
          <span className="font-bold uppercase text-xs">
            Place of Destination:
          </span>
          <span className="border-b border-slate-400 pb-0.5 font-semibold">
            {data.destination?.trim() || "Not specified / Confidential"}
          </span>
        </div>
        <div className="grid grid-cols-[180px_1fr] gap-2 items-baseline">
          <span className="font-bold uppercase text-xs">
            Date of Departure:
          </span>
          <span className="border-b border-slate-400 pb-0.5">{depText}</span>
        </div>
        <div className="grid grid-cols-[180px_1fr] gap-2 items-baseline">
          <span className="font-bold uppercase text-xs">
            Date of Arrival / Time:
          </span>
          <span className="border-b border-slate-400 pb-0.5">{retText}</span>
        </div>
        <div className="grid grid-cols-[180px_1fr] gap-2 items-baseline">
          <span className="font-bold uppercase text-xs">Purpose:</span>
          <span className="border-b border-slate-400 pb-0.5">
            {data.purpose || "—"}
          </span>
        </div>
        {(data.vehicleLabel || data.driverLabel) && (
          <div className="grid grid-cols-[180px_1fr] gap-2 items-baseline">
            <span className="font-bold uppercase text-xs">
              Vehicle &amp; Driver:
            </span>
            <span className="border-b border-slate-400 pb-0.5">
              {[data.vehicleLabel, data.driverLabel].filter(Boolean).join(" • ")}
            </span>
          </div>
        )}
      </div>

      {/* Allowance Checkboxes (Exact Capitol TO Wording) */}
      <div className="space-y-2 pt-2 text-xs">
        <div className="flex items-start gap-2.5">
          <span className="size-4 border border-slate-700 inline-flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
            {isPerDiem ? "✓" : ""}
          </span>
          <span>
            By way of this directive you are entitled to collect per
            diems/allowances subject to the usual accounting and auditing rules
            and regulations and limitations of Memo #021220-02.
          </span>
        </div>
        <div className="flex items-start gap-2.5">
          <span className="size-4 border border-slate-700 inline-flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
            {!isPerDiem ? "✓" : ""}
          </span>
          <span className={!isPerDiem ? "font-bold" : ""}>
            Official time only
          </span>
        </div>
      </div>

      {/* Signatory Block */}
      <div className="pt-4 space-y-5">
        <div className="space-y-4">
          <p className="text-xs text-slate-700">Recommending Approval:</p>
          <div>
            <p className="font-bold uppercase text-xs">
              {data.recommendingApprover || "Department / Office Head"}
            </p>
            <p className="text-[11px] text-slate-600">
              {data.requestingOffice}
            </p>
          </div>
        </div>

        <div className="text-center space-y-1">
          <p className="text-xs uppercase text-slate-700">Approved:</p>
          <p className="font-bold uppercase text-sm pt-2">
            {data.approvingAuthority || "RICARTE R. PADILLA — Governor"}
          </p>
          <p className="text-[11px] text-slate-600">Approving Authority</p>
        </div>
      </div>

      <p className="text-[10px] italic text-center text-slate-500 pt-2 border-t border-slate-200">
        Reference preview generated from encoded Travel Order details (not for
        printing).
      </p>
    </section>
  );
}
