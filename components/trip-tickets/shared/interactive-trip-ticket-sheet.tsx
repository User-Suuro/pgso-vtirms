"use client";

import { Plus, Trash } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";

export interface InteractivePassenger {
  name: string;
  designation?: string;
}

interface InteractiveTripTicketSheetProps {
  officeName: string;
  officeShort?: string;
  officeLogoUrl?: string | null;
  tripTicketNo?: string;
  issuanceDateLabel: string;
  plateNo: string;
  vehicleModel?: string;
  driverName: string;
  relayDriverName?: string | null;
  fuelType?: string;
  fuelLiters?: string;
  destination: string;
  purpose: string;
  chargeTo: string;
  onChargeToChange?: (val: string) => void;
  requestorName: string;
  onRequestorNameChange?: (val: string) => void;
  requestorError?: string;
  passengers: InteractivePassenger[];
  maxPassengers?: number;
  onPassengerChange?: (index: number, patch: Partial<InteractivePassenger>) => void;
  onAddPassenger?: () => void;
  onRemovePassenger?: (index: number) => void;
  remarks?: string;
  onRemarksChange?: (val: string) => void;
  headSignatory?: string;
  readOnly?: boolean;
  watermarkText?: string;
}

/**
 * True A4 bond-paper (794px x 1123px) Provincial Government of Camarines Norte — PGSO Driver's Trip Ticket
 * modeled directly after the physical Capitol form (`trip ticket (2).jpg`).
 */
export function InteractiveTripTicketSheet({
  officeName,
  officeLogoUrl,
  tripTicketNo,
  issuanceDateLabel,
  plateNo,
  driverName,
  relayDriverName,
  fuelType = "Diesel",
  fuelLiters,
  destination,
  purpose,
  chargeTo,
  onChargeToChange,
  requestorName,
  onRequestorNameChange,
  requestorError,
  passengers,
  maxPassengers = 15,
  onPassengerChange,
  onAddPassenger,
  onRemovePassenger,
  remarks = "",
  onRemarksChange,
  headSignatory,
  readOnly = false,
  watermarkText = "PREVIEW",
}: InteractiveTripTicketSheetProps) {
  const rightLogo = officeLogoUrl || "/logo.svg";
  const canAddMorePassengers = passengers.length < maxPassengers;

  return (
    <div
      style={{ width: "860px", minHeight: "1216px" }}
      className="a4-tt-sheet relative bg-white text-slate-900 border border-slate-300 shadow-lg rounded-sm mx-auto max-w-full p-8 sm:p-11 flex flex-col justify-between text-xs overflow-hidden"
    >
      {/* Subtle Diagonal Watermark */}
      {watermarkText && (
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-20"
        >
          <span
            style={{
              transform: "rotate(-30deg)",
              fontSize: watermarkText.length > 10 ? "52px" : "88px",
              fontWeight: 900,
              letterSpacing: "0.24em",
              color: "rgba(15, 23, 42, 0.13)",
              whiteSpace: "nowrap",
            }}
          >
            {watermarkText}
          </span>
        </div>
      )}

      {/* Top & Body Content */}
      <div className="relative z-10 space-y-5">
        {/* Official Capitol Header with Both Seals */}
        <div className="flex items-center justify-center gap-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/camarines-norte-seal.jpg"
            alt="Province of Camarines Norte Official Seal"
            className="size-16 object-contain shrink-0 rounded-full"
          />

          <div className="text-center leading-tight space-y-0.5">
            <p className="text-[11px] font-medium text-slate-800">
              Republic of the Philippines
            </p>
            <p className="text-sm font-bold uppercase tracking-wide text-slate-900">
              PROVINCE OF CAMARINES NORTE
            </p>
            <p className="text-[11px] text-slate-800">Daet</p>
            <p className="text-xs font-bold uppercase tracking-wide text-slate-900 pt-0.5">
              PROVINCIAL GENERAL SERVICES OFFICE
            </p>
            <p className="text-[10px] text-slate-600">
              Tel. No. (054)721-3877/440-2865/Telefax No. (054)571-2737
            </p>
          </div>

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={rightLogo}
            alt="Office Seal"
            className="size-16 object-contain shrink-0 rounded-full"
          />
        </div>

        {/* Document Title */}
        <div className="text-center pt-1">
          <h3 className="text-lg font-extrabold uppercase tracking-[0.14em] underline underline-offset-4 text-slate-900">
            TRIP TICKET
          </h3>
        </div>

        {/* Date of Issuance */}
        <div className="flex justify-end items-center gap-2 text-xs">
          <span className="font-bold uppercase text-[11px] text-slate-800">
            DATE OF ISSUANCE:
          </span>
          <span className="border-b border-slate-800 px-3 min-w-[130px] text-center font-medium">
            {issuanceDateLabel || "—"}
          </span>
        </div>

        {/* 3 Boxed Header Fields: TRIP TICKET NO. | PLATE NO. | CHARGE TO */}
        <div className="grid grid-cols-3 gap-3 items-center text-[11px]">
          <div className="flex items-center gap-2">
            <span className="font-bold uppercase shrink-0">TRIP TICKET NO.</span>
            <div className="flex-1 border border-slate-800 h-8 px-2 flex items-center justify-center text-[11px]">
              {tripTicketNo ? (
                <span className="font-mono font-bold text-slate-900">{tripTicketNo}</span>
              ) : (
                <span className="text-slate-400 italic">Auto-assigned</span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-bold uppercase shrink-0">PLATE NO.</span>
            <div className="flex-1 border border-slate-800 h-8 px-2 flex items-center justify-center font-bold font-mono text-slate-900">
              {plateNo || "TBD"}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-bold uppercase shrink-0">CHARGE TO</span>
            {readOnly ? (
              <div className="flex-1 border border-slate-800 h-8 px-2 flex items-center justify-center font-semibold text-slate-900 truncate">
                {chargeTo || officeName}
              </div>
            ) : (
              <input
                id="walkin-field-chargeTo"
                type="text"
                value={chargeTo}
                onChange={(e) => onChargeToChange?.(e.target.value)}
                placeholder={officeName}
                className="flex-1 min-w-0 border border-primary/70 bg-blue-50/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/30 h-8 px-2 text-xs font-semibold text-slate-900 text-center rounded-[2px]"
              />
            )}
          </div>
        </div>

        {/* Fuel Table */}
        <table className="w-full border-collapse border border-slate-800 text-center text-xs">
          <thead>
            <tr className="bg-slate-100 font-bold text-[10px] uppercase">
              <th className="border border-slate-800 py-1.5 px-2 w-20">QTY</th>
              <th className="border border-slate-800 py-1.5 px-2 w-16">UNIT</th>
              <th className="border border-slate-800 py-1.5 px-2">ITEM DESCRIPTION</th>
              <th className="border border-slate-800 py-1.5 px-2 w-24">UNIT PRICE</th>
              <th className="border border-slate-800 py-1.5 px-2 w-24">AMOUNT</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-slate-800 py-1.5 px-2 font-mono font-semibold">
                {fuelLiters ? fuelLiters : "—"}
              </td>
              <td className="border border-slate-800 py-1.5 px-2">ltrs</td>
              <td className="border border-slate-800 py-1.5 px-2 font-semibold">{fuelType}</td>
              <td className="border border-slate-800 py-1.5 px-2">&nbsp;</td>
              <td className="border border-slate-800 py-1.5 px-2">&nbsp;</td>
            </tr>
          </tbody>
        </table>

        {/* DESTINATION, PURPOSE, PASSENGERS */}
        <div className="space-y-3 text-xs pt-1">
          <div className="flex items-baseline gap-3">
            <span className="font-bold uppercase text-[11px] w-28 shrink-0">DESTINATION</span>
            <div className="flex-1 border-b border-slate-800 pb-0.5 font-medium text-slate-900">
              {destination || "As Authorized (Confidential)"}
            </div>
          </div>

          <div className="flex items-baseline gap-3">
            <span className="font-bold uppercase text-[11px] w-28 shrink-0">PURPOSE</span>
            <div className="flex-1 border-b border-slate-800 pb-0.5 font-medium text-slate-900">
              {purpose || "—"}
            </div>
          </div>

          {/* PASSENGERS ONLY (Strictly capped at vehicle seating capacity!) */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-bold uppercase text-[11px]">PASSENGERS</span>
                {!readOnly && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                    {passengers.filter((p) => p.name.trim()).length} / {maxPassengers} max seats
                  </span>
                )}
              </div>

              {!readOnly && onAddPassenger && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!canAddMorePassengers}
                  onClick={onAddPassenger}
                  title={
                    canAddMorePassengers
                      ? "Add another passenger"
                      : `Maximum seating capacity (${maxPassengers}) reached`
                  }
                  className="h-7 px-2.5 text-[11px] bg-white text-slate-800 border-slate-300 hover:bg-slate-100 cursor-pointer disabled:opacity-50"
                >
                  <Plus className="size-3 mr-1" />
                  {canAddMorePassengers ? "Add Passenger" : "Max Seats Reached"}
                </Button>
              )}
            </div>

            {readOnly ? (
              <div className="grid grid-cols-3 gap-x-6 gap-y-4 pt-2 text-center">
                {(passengers.length > 0
                  ? passengers
                  : [{ name: "" }, { name: "" }, { name: "" }]
                ).map((p, idx) => (
                  <div key={idx}>
                    <div className="border-b border-slate-800 pb-0.5 min-h-[18px] font-semibold text-slate-900">
                      {p.name}
                    </div>
                    <span className="text-[10px] text-slate-600">Name &amp; Signature</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-3">
                {passengers.map((p, idx) => (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={p.name}
                        onChange={(e) => onPassengerChange?.(idx, { name: e.target.value })}
                        placeholder={`Passenger ${idx + 1} full name`}
                        className="w-full border-b border-slate-800 focus:border-primary bg-blue-50/40 focus:bg-white focus:outline-none px-2 h-8 text-xs font-medium text-slate-900 placeholder:text-slate-400"
                      />
                      {passengers.length > 1 && onRemovePassenger && (
                        <button
                          type="button"
                          onClick={() => onRemovePassenger(idx)}
                          className="p-1 text-slate-400 hover:text-destructive cursor-pointer shrink-0"
                          title="Remove passenger"
                        >
                          <Trash className="size-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="text-[10px] text-slate-500 text-center">
                      Name &amp; Signature
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ITINERARY OF TRAVEL */}
        <div className="space-y-1.5 pt-2">
          <p className="text-center font-bold uppercase tracking-wider text-xs text-slate-900">
            ITINERARY OF TRAVEL
          </p>
          <div className="grid grid-cols-2 gap-3">
            {[0, 1].map((side) => (
              <table
                key={side}
                className="w-full border-collapse border border-slate-800 text-center text-[10px]"
              >
                <thead>
                  <tr className="bg-slate-50 font-semibold">
                    <th rowSpan={2} className="border border-slate-800 p-1 w-[26%]">
                      Date &amp; Time of Travel
                    </th>
                    <th colSpan={2} className="border border-slate-800 p-1">
                      PLACE
                    </th>
                    <th rowSpan={2} className="border border-slate-800 p-1 w-[18%]">
                      Kms. Travelled
                    </th>
                  </tr>
                  <tr className="bg-slate-50 font-semibold">
                    <th className="border border-slate-800 p-0.5">From</th>
                    <th className="border border-slate-800 p-0.5">To</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: 8 }).map((_, rIdx) => (
                    <tr key={rIdx} className="h-5">
                      <td className="border border-slate-800">&nbsp;</td>
                      <td className="border border-slate-800">&nbsp;</td>
                      <td className="border border-slate-800">&nbsp;</td>
                      <td className="border border-slate-800">&nbsp;</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ))}
          </div>
        </div>

        {/* Odometer & Fuel Tank Summary */}
        <div className="space-y-3 pt-1 text-[11px]">
          <div className="grid grid-cols-2 gap-3 items-center">
            <div className="flex items-center gap-2">
              <span className="italic text-slate-700 shrink-0">
                Odometer readings, if any: At beginning of trip:
              </span>
              <div className="flex-1 border border-slate-800 h-6" />
            </div>
            <div className="flex items-center gap-2">
              <span className="italic text-slate-700 shrink-0">At end of trip:</span>
              <div className="flex-1 border border-slate-800 h-6" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <table className="w-full border-collapse text-[11px]">
              <tbody>
                <tr>
                  <td className="py-0.5 pr-2 font-semibold w-40">Balance in Tank</td>
                  <td className="border border-slate-800 h-6 px-2 text-center">&nbsp;</td>
                </tr>
                <tr>
                  <td className="py-0.5 pr-2 font-semibold">Issued on Stock</td>
                  <td className="border border-slate-800 h-6 px-2 text-center">&nbsp;</td>
                </tr>
                <tr>
                  <td className="py-0.5 pr-2 font-semibold">Total Fuel in Tank</td>
                  <td className="border border-slate-800 h-6 px-2 text-center">&nbsp;</td>
                </tr>
              </tbody>
            </table>

            <table className="w-full border-collapse text-[11px]">
              <tbody>
                <tr>
                  <td className="py-0.5 pr-2 font-semibold w-48">
                    Less: Total Kms./Fuel Consumed
                  </td>
                  <td className="border border-slate-800 h-6 px-2 text-center">&nbsp;</td>
                </tr>
                <tr>
                  <td className="py-0.5 pr-2 font-semibold">Ending Balance</td>
                  <td className="border border-slate-800 h-6 px-2 text-center">&nbsp;</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Optional Remarks */}
        {(!readOnly || remarks.trim()) && (
          <div className="flex items-baseline gap-3 pt-1">
            <span className="font-bold uppercase text-[11px] w-24 shrink-0">REMARKS</span>
            {readOnly ? (
              <div className="flex-1 border-b border-slate-800 pb-0.5 text-xs text-slate-800">
                {remarks}
              </div>
            ) : (
              <input
                type="text"
                value={remarks}
                onChange={(e) => onRemarksChange?.(e.target.value)}
                placeholder="Optional trip remarks or instructions..."
                className="flex-1 border-b border-slate-400 focus:border-primary bg-blue-50/30 focus:bg-white focus:outline-none px-2 h-7 text-xs text-slate-900 placeholder:text-slate-400"
              />
            )}
          </div>
        )}
      </div>

      {/* Bottom Certification & 3 Side-by-Side Signatories Aligned at Bottom of A4 Sheet */}
      <div className="relative z-10 pt-8 mt-auto space-y-6">
        <p className="text-center italic text-[11px] text-slate-700 max-w-xl mx-auto">
          This is to certify that the above stated vehicle/equipment is in good running condition and the record of travel/schedule pertaining thereto is correct.
        </p>

        <div
          style={
            relayDriverName
              ? { display: "grid", gridTemplateColumns: "2fr 3fr 3fr 2fr", gap: "16px" }
              : undefined
          }
          className={
            relayDriverName
              ? "items-end text-center pt-2"
              : "grid grid-cols-3 gap-6 items-end text-center pt-2"
          }
        >
          {/* 1. Editable Requestor */}
          <div className="flex flex-col justify-end min-w-0">
            <span className="text-[10px] font-semibold text-slate-600 uppercase mb-4 block">
              Requested by:
            </span>
            {readOnly ? (
              <div className="border-b border-slate-800 pb-0.5 font-bold uppercase text-xs text-slate-900 min-h-[20px] truncate">
                {requestorName}
              </div>
            ) : (
              <input
                id="walkin-field-requestor"
                type="text"
                value={requestorName}
                aria-invalid={Boolean(requestorError)}
                onChange={(e) => onRequestorNameChange?.(e.target.value)}
                placeholder="Requestor full name *"
                className={`w-full border-b bg-blue-50/50 focus:bg-white focus:outline-none px-2 h-7 text-xs font-bold uppercase text-center text-slate-900 placeholder:normal-case placeholder:font-normal placeholder:text-slate-400 ${
                  requestorError
                    ? "border-destructive bg-rose-50/70"
                    : "border-slate-800 focus:border-primary"
                }`}
              />
            )}
            <span className="text-[10px] text-slate-600 mt-1 block">Requestor</span>
            {requestorError && (
              <span className="text-[10px] text-destructive font-medium mt-0.5 block">
                {requestorError}
              </span>
            )}
          </div>

          {/* 2. Certified by Driver (or Driver 1 when 2 drivers assigned) */}
          <div className="flex flex-col justify-end min-w-0">
            <span className="text-[10px] font-semibold text-slate-600 uppercase mb-4 block">
              Certified by:
            </span>
            <div className="border-b border-slate-800 pb-0.5 font-bold uppercase text-xs text-slate-900 min-h-[28px] flex items-end justify-center truncate">
              {driverName || "Assigned Driver"}
            </div>
            <span className="text-[10px] text-slate-600 mt-1 block">
              {relayDriverName ? "Driver 1" : "Driver"}
            </span>
          </div>

          {/* 2b. Relief / Second Driver (when 2 drivers in one vehicle — 20/30/30/20 split) */}
          {relayDriverName && (
            <div className="flex flex-col justify-end min-w-0">
              <span className="text-[10px] font-semibold text-slate-600 uppercase mb-4 block">
                Certified by:
              </span>
              <div className="border-b border-slate-800 pb-0.5 font-bold uppercase text-xs text-slate-900 min-h-[28px] flex items-end justify-center truncate">
                {relayDriverName}
              </div>
              <span className="text-[10px] text-slate-600 mt-1 block">Driver 2</span>
            </div>
          )}

          {/* 3. Approved: Requisitioning Office Head */}
          <div className="flex flex-col justify-end min-w-0">
            <span className="text-[10px] font-semibold text-slate-600 uppercase mb-4 block">
              Approved:
            </span>
            <div className="border-b border-slate-800 pb-0.5 font-bold uppercase text-xs text-slate-900 min-h-[28px] flex items-end justify-center truncate">
              {headSignatory || ""}
            </div>
            <span className="text-[10px] text-slate-600 mt-1 block">
              Requisitioning Office Head
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
