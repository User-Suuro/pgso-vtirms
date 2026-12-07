"use client";

import { useEffect, useState } from "react";
import { ArrowCounterClockwise, Check, Plus, Trash } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { ItineraryDateTimeCell } from "./itinerary-date-time-cell";

function sanitizeDecimalInput(raw: string, maxDecimals = 2): string {
  const cleaned = raw.replace(/[^\d.]/g, "");
  const dotIdx = cleaned.indexOf(".");
  if (dotIdx === -1) {
    return cleaned.replace(/^0+(?=\d)/, "");
  }
  const intPart = cleaned.slice(0, dotIdx).replace(/^0+(?=\d)/, "") || "0";
  const decPart = cleaned.slice(dotIdx + 1).replace(/\./g, "").slice(0, maxDecimals);
  return `${intPart}.${decPart}`;
}

function KmsCellInput({
  value,
  onChange,
}: {
  value: number;
  onChange: (num: number) => void;
}) {
  const [draft, setDraft] = useState<string>(value === 0 ? "" : String(value));
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setDraft(value === 0 ? "" : String(value));
    }
  }, [value, isFocused]);

  return (
    <input
      type="text"
      inputMode="decimal"
      value={draft}
      placeholder="0"
      onFocus={() => setIsFocused(true)}
      onBlur={() => {
        setIsFocused(false);
        const num = parseFloat(draft);
        setDraft(!Number.isNaN(num) && num > 0 ? String(num) : "");
      }}
      onChange={(e) => {
        const sanitized = sanitizeDecimalInput(e.target.value, 1);
        setDraft(sanitized);
        const parsed = parseFloat(sanitized);
        onChange(Number.isNaN(parsed) ? 0 : parsed);
      }}
      className="w-full text-[10px] text-center font-mono bg-blue-50/80 border border-blue-300 focus:border-primary focus:bg-white rounded outline-none px-0.5 h-5"
    />
  );
}

export interface InteractivePassenger {
  name: string;
  designation?: string;
}

export interface InteractiveItineraryStop {
  travelDateTime?: string;
  origin: string;
  destination: string;
  distanceKm: number;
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
  poNumber?: string;
  onPoNumberChange?: (val: string) => void;
  fuelQuantityHint?: string;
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
  headSignatureUrl?: string | null;
  isHeadDigitallySigned?: boolean;
  headSignedAtLabel?: string | null;
  readOnly?: boolean;
  watermarkText?: string;
  // Liquidation interactive props (optional)
  liquidationEditable?: boolean;
  fuelEditable?: boolean;
  fuelConsumedEditable?: boolean;
  fuelUnitPrice?: string;
  onFuelUnitPriceChange?: (val: string) => void;
  fuelAmount?: string;
  onFuelAmountChange?: (val: string) => void;
  itineraryStops?: InteractiveItineraryStop[];
  onItineraryStopChange?: (
    index: number,
    patch: Partial<InteractiveItineraryStop>
  ) => void;
  onAddItineraryStop?: () => void;
  onRemoveItineraryStop?: (index: number) => void;
  startOdometer?: string;
  onStartOdometerChange?: (val: string) => void;
  endOdometer?: string;
  onEndOdometerChange?: (val: string) => void;
  tankPriorBalance?: string;
  tankIssuedOnStock?: string;
  tankTotalFuel?: string;
  actualFuelConsumed?: string;
  onActualFuelConsumedChange?: (val: string) => void;
  totalDistanceKm?: number;
  tankEndingBalance?: string;
  hasBrokenOdometer?: boolean;
  onHasBrokenOdometerChange?: (val: boolean) => void;
  brokenOdometerRemarks?: string;
  onBrokenOdometerRemarksChange?: (val: string) => void;
  isFuelOverTank?: boolean;
  canEditTankBalance?: boolean;
  showTankBalanceNote?: boolean;
  onTankPriorBalanceChange?: (val: string) => void;
  tankBalanceNote?: string;
  onTankBalanceNoteChange?: (val: string) => void;
  canUndo?: boolean;
  onUndo?: () => void;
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
  poNumber = "",
  onPoNumberChange,
  fuelQuantityHint = "",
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
  headSignatureUrl = null,
  isHeadDigitallySigned = false,
  headSignedAtLabel = null,
  readOnly = false,
  watermarkText = "PREVIEW",
  liquidationEditable = false,
  fuelEditable = true,
  fuelConsumedEditable,
  fuelUnitPrice = "",
  onFuelUnitPriceChange,
  fuelAmount = "",
  onFuelAmountChange,
  itineraryStops = [],
  onItineraryStopChange,
  onAddItineraryStop,
  onRemoveItineraryStop,
  startOdometer = "",
  onStartOdometerChange,
  endOdometer = "",
  onEndOdometerChange,
  tankPriorBalance = "",
  tankIssuedOnStock = "",
  tankTotalFuel = "",
  actualFuelConsumed = "",
  onActualFuelConsumedChange,
  totalDistanceKm = 0,
  tankEndingBalance = "",
  hasBrokenOdometer = false,
  onHasBrokenOdometerChange,
  brokenOdometerRemarks = "",
  onBrokenOdometerRemarksChange,
  isFuelOverTank = false,
  canEditTankBalance = false,
  showTankBalanceNote = false,
  onTankPriorBalanceChange,
  tankBalanceNote = "",
  onTankBalanceNoteChange,
  canUndo = false,
  onUndo,
}: InteractiveTripTicketSheetProps) {
  const rightLogo =
    officeLogoUrl && officeLogoUrl !== "/logo.svg"
      ? officeLogoUrl
      : "/web-app-manifest-512x512.png";
  const canAddMorePassengers = passengers.length < maxPassengers;
  const canEditFuelConsumed = fuelConsumedEditable ?? fuelEditable;

  return (
    <div
      style={
        liquidationEditable
          ? { minHeight: "1120px" }
          : { width: "860px", minHeight: "1216px" }
      }
      className={`a4-tt-sheet relative bg-white text-slate-900 border border-slate-300 shadow-lg rounded-sm mx-auto ${
        liquidationEditable ? "w-full max-w-[980px]" : "max-w-full"
      } p-6 sm:p-10 flex flex-col justify-between text-xs overflow-hidden`}
    >
      {liquidationEditable && (
        <div className="mb-4 px-3 py-2 rounded-lg border border-blue-200 bg-blue-50/70 text-[11px] text-blue-900 flex items-center justify-between gap-2 flex-wrap">
          <span className="font-semibold">
            Digital Trip Ticket (Liquidation Form)
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-blue-700">
              {fuelEditable
                ? "Fields highlighted in blue are editable (Amount, Itinerary, Odometer, Fuel Consumed, Remarks)"
                : canEditFuelConsumed
                  ? "Fields highlighted in blue are editable (Itinerary, Odometer, Fuel Consumed, Remarks)"
                  : "Fields highlighted in blue are editable (Itinerary, Odometer, Remarks)"}
            </span>
            {canUndo && onUndo && (
              <button
                type="button"
                onClick={onUndo}
                title="Undo last edit"
                className="inline-flex items-center gap-1 h-6 px-2 rounded border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer transition-colors"
              >
                <ArrowCounterClockwise className="size-3" />
                <span>Undo</span>
              </button>
            )}
          </div>
        </div>
      )}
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
      <div className="relative z-10 space-y-5 print:space-y-3.5">
        {/* Official Capitol Header with Both Seals */}
        <div className="flex items-center justify-center gap-5 print:gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/camarines-norte-seal.jpg"
            alt="Province of Camarines Norte Official Seal"
            className="size-16 print:size-14 object-contain shrink-0 rounded-full"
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

          <div className="size-16 print:size-14 shrink-0 rounded-full overflow-hidden flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={rightLogo}
              alt="Office Seal"
              className={`size-full object-contain ${
                rightLogo === "/web-app-manifest-512x512.png" ? "scale-[1.16]" : ""
              }`}
            />
          </div>
        </div>

        {/* Document Title */}
        <div className="text-center pt-1 print:pt-0">
          <h3 className="text-lg print:text-base font-extrabold uppercase tracking-[0.14em] underline underline-offset-4 text-slate-900">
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

        {/* 3 Boxed Header Fields: TRIP TICKET NO. | PLATE NO. | CHARGE TO / PO NUMBER */}
        <div className="grid grid-cols-3 gap-3 items-stretch text-[11px]">
          <div className="flex items-center gap-2">
            <span className="font-bold uppercase shrink-0">TRIP TICKET NO.</span>
            <div className="flex-1 border border-slate-800 min-h-[44px] px-2 flex items-center justify-center text-[11px]">
              {tripTicketNo ? (
                <span className="font-mono font-bold text-slate-900">{tripTicketNo}</span>
              ) : (
                <span className="text-slate-400 italic">Auto-assigned</span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-bold uppercase shrink-0">PLATE NO.</span>
            <div className="flex-1 border border-slate-800 min-h-[44px] px-2 flex items-center justify-center font-bold font-mono text-slate-900">
              {plateNo || "TBD"}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex flex-col justify-between text-right shrink-0 min-h-[44px] py-1">
              <span className="font-bold uppercase text-[10px] leading-tight">
                CHARGE TO
              </span>
              <span className="font-bold uppercase text-[9px] leading-tight text-slate-700">
                PO NUMBER
              </span>
            </div>
            <div className="flex-1 border border-slate-800 min-h-[44px] flex flex-col divide-y divide-slate-800 overflow-hidden">
              <div className="p-0.5 flex items-center justify-center min-h-[24px]">
                {readOnly ? (
                  <span className="font-semibold text-slate-900 truncate text-[11px] px-1">
                    {chargeTo || officeName}
                  </span>
                ) : (
                  <input
                    id="walkin-field-chargeTo"
                    type="text"
                    value={chargeTo}
                    onChange={(e) => onChargeToChange?.(e.target.value)}
                    placeholder={officeName}
                    className="w-full bg-blue-50/80 border border-blue-300 focus:border-primary focus:bg-white rounded focus:outline-none px-1.5 h-5 text-[11px] font-semibold text-slate-900 text-center"
                  />
                )}
              </div>
              <div className="p-0.5 flex items-center justify-center min-h-[24px]">
                {!onPoNumberChange ? (
                  <span className="text-[10px] font-mono text-slate-700 truncate px-1">
                    {poNumber || "\u00A0"}
                  </span>
                ) : (
                  <input
                    type="text"
                    value={poNumber}
                    onChange={(e) => onPoNumberChange?.(e.target.value)}
                    placeholder="PO #"
                    className="w-full bg-blue-50/80 border border-blue-300 focus:border-primary focus:bg-white rounded focus:outline-none px-1.5 h-5 text-[10px] font-mono text-slate-800 text-center"
                  />
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Fuel Table */}
        <table className="w-full border-collapse border border-slate-800 text-center text-xs">
          <thead>
            <tr className="font-bold text-[10px] uppercase">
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
                {fuelLiters ? (
                  fuelLiters
                ) : fuelQuantityHint ? (
                  <span className="text-[10px] font-sans italic text-slate-500">
                    {fuelQuantityHint}
                  </span>
                ) : (
                  "\u00A0"
                )}
              </td>
              <td className="border border-slate-800 py-1.5 px-2">
                {fuelLiters ? "ltrs" : "\u00A0"}
              </td>
              <td className="border border-slate-800 py-1.5 px-2 font-semibold">
                {fuelLiters ? fuelType : "\u00A0"}
              </td>
              <td className="border border-slate-800 py-1 px-1">
                <span className="font-mono text-xs text-slate-600">
                  {fuelEditable && fuelUnitPrice ? `₱ ${fuelUnitPrice}` : "\u00A0"}
                </span>
              </td>
              <td className="border border-slate-800 py-1 px-1">
                {liquidationEditable && fuelEditable ? (
                  <input
                    type="text"
                    inputMode="decimal"
                    value={fuelAmount}
                    onChange={(e) =>
                      onFuelAmountChange?.(sanitizeDecimalInput(e.target.value, 2))
                    }
                    placeholder="0.00"
                    className="w-full text-center font-mono text-xs font-semibold bg-blue-50/80 focus:bg-white border border-blue-300 focus:border-primary rounded px-1 h-7 outline-none"
                  />
                ) : (
                  <span className="font-mono text-xs text-slate-500">
                    {fuelEditable ? fuelAmount || "\u00A0" : "\u00A0"}
                  </span>
                )}
              </td>
            </tr>
          </tbody>
        </table>

        {/* DESTINATION, PURPOSE, PASSENGERS */}
        <div className="space-y-3 print:space-y-2 text-xs pt-1 print:pt-0">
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

            {readOnly ? (() => {
              const displayPassengers =
                passengers.length > 0
                  ? passengers
                  : [{ name: "" }, { name: "" }, { name: "" }];
              const count = displayPassengers.length;
              const gridClass =
                count > 12
                  ? "grid-cols-5 gap-x-2.5 gap-y-1.5 pt-1"
                  : count > 6
                    ? "grid-cols-4 gap-x-3 gap-y-2 pt-1"
                    : count > 3
                      ? "grid-cols-3 gap-x-5 gap-y-2.5 pt-1.5"
                      : "grid-cols-3 gap-x-6 gap-y-3 pt-2 print:pt-1";
              const nameClass =
                count > 12
                  ? "min-h-[15px] text-[9.5px] leading-tight"
                  : count > 6
                    ? "min-h-[16px] text-[10px] leading-tight"
                    : count > 3
                      ? "min-h-[17px] text-[11px]"
                      : "min-h-[18px]";
              const labelClass =
                count > 12
                  ? "text-[8px]"
                  : count > 6
                    ? "text-[8.5px]"
                    : count > 3
                      ? "text-[9px]"
                      : "text-[10px]";
              return (
                <div className={`grid ${gridClass} text-center`}>
                  {displayPassengers.map((p, idx) => (
                    <div key={idx} className="min-w-0">
                      <div
                        className={`border-b border-slate-800 pb-0.5 font-semibold text-slate-900 truncate ${nameClass}`}
                        title={p.name || undefined}
                      >
                        {p.name}
                      </div>
                      <span className={`${labelClass} text-slate-600 block`}>
                        Name &amp; Signature
                      </span>
                    </div>
                  ))}
                </div>
              );
            })() : (
              <div className="grid grid-cols-3 gap-3">
                {passengers.map((p, idx) => (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={p.name}
                        onChange={(e) => onPassengerChange?.(idx, { name: e.target.value })}
                        placeholder={`Passenger ${idx + 1} full name`}
                        className="w-full border border-blue-300 focus:border-primary bg-blue-50/80 focus:bg-white rounded focus:outline-none px-2 h-8 text-xs font-medium text-slate-900 placeholder:text-slate-400"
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
        <div id="tt-itinerary-section" className="space-y-1.5 pt-2 print:pt-1 rounded-md">
          <div className="flex items-center justify-between gap-2">
            <span className="w-20 hidden sm:inline-block" />
            <p className="text-center font-bold uppercase tracking-wider text-xs text-slate-900">
              ITINERARY OF TRAVEL
            </p>
            <div className="w-24 flex justify-end">
              {liquidationEditable && onAddItineraryStop && (
                <Button
                  id="tt-add-leg-btn"
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onAddItineraryStop}
                  className="h-7 px-2 text-[10px] bg-white text-slate-800 border-slate-300 hover:bg-slate-100 cursor-pointer transition-all duration-300"
                >
                  <Plus className="size-3 mr-1" />
                  Add Leg
                </Button>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(() => {
              const sides: Array<Array<{ stopIndex: number; stop: InteractiveItineraryStop; isTall: boolean } | null>> = [[], []];
              const usedSlots = [0, 0];

              itineraryStops.forEach((stop, stopIndex) => {
                const isTall =
                  (stop.origin || "").length > 22 ||
                  (stop.destination || "").length > 22;
                const needed = isTall ? 2 : 1;
                const sideIdx =
                  usedSlots[0] + needed <= 8 ? 0 : 1;
                sides[sideIdx].push({ stopIndex, stop, isTall });
                usedSlots[sideIdx] += needed;
              });

              for (let s = 0; s < 2; s++) {
                while (usedSlots[s] < 8) {
                  sides[s].push(null);
                  usedSlots[s] += 1;
                }
              }

              return [0, 1].map((side) => (
                <table
                  key={side}
                  className="w-full table-fixed border-collapse border border-slate-800 text-center text-[10px]"
                >
                  <thead>
                    <tr className="font-semibold">
                      <th rowSpan={2} className="border border-slate-800 p-1 w-[24%]">
                        Date &amp; Time of Travel
                      </th>
                      <th colSpan={2} className="border border-slate-800 p-1 w-[58%]">
                        PLACE
                      </th>
                      <th rowSpan={2} className="border border-slate-800 p-1 w-[18%]">
                        Kms. Travelled
                      </th>
                    </tr>
                    <tr className="font-semibold">
                      <th className="border border-slate-800 p-0.5 w-[29%]">From</th>
                      <th className="border border-slate-800 p-0.5 w-[29%]">To</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sides[side].map((entry, rIdx) => {
                      const stop = entry?.stop;
                      const stopIndex = entry?.stopIndex ?? -1;
                      const isTall = Boolean(entry?.isTall);
                      return (
                        <tr key={rIdx} className={isTall ? "h-12" : "h-6"}>
                          <td className="border border-slate-800 p-0.5 align-middle">
                            {liquidationEditable && stop ? (
                              <ItineraryDateTimeCell
                                id={stopIndex === 0 ? "tt-itinerary-first-input" : undefined}
                                value={stop.travelDateTime || ""}
                                onChange={(nextVal) =>
                                  onItineraryStopChange?.(stopIndex, {
                                    travelDateTime: nextVal,
                                  })
                                }
                              />
                            ) : (
                              stop?.travelDateTime || "\u00A0"
                            )}
                          </td>
                          <td className="border border-slate-800 p-0.5 align-middle leading-tight">
                            {liquidationEditable && stop ? (
                              isTall ? (
                                <textarea
                                  rows={2}
                                  value={stop.origin}
                                  onChange={(e) =>
                                    onItineraryStopChange?.(stopIndex, {
                                      origin: e.target.value,
                                    })
                                  }
                                  placeholder="From"
                                  className="w-full text-[10px] text-center leading-tight bg-blue-50/80 border border-blue-300 focus:border-primary focus:bg-white rounded outline-none px-0.5 py-0.5 resize-none block"
                                />
                              ) : (
                                <input
                                  type="text"
                                  value={stop.origin}
                                  onChange={(e) =>
                                    onItineraryStopChange?.(stopIndex, {
                                      origin: e.target.value,
                                    })
                                  }
                                  placeholder="From"
                                  className="w-full text-[10px] text-center bg-blue-50/80 border border-blue-300 focus:border-primary focus:bg-white rounded outline-none px-0.5 h-5"
                                />
                              )
                            ) : (
                              stop?.origin || "\u00A0"
                            )}
                          </td>
                          <td className="border border-slate-800 p-0.5 align-middle leading-tight">
                            {liquidationEditable && stop ? (
                              isTall ? (
                                <textarea
                                  rows={2}
                                  value={stop.destination}
                                  onChange={(e) =>
                                    onItineraryStopChange?.(stopIndex, {
                                      destination: e.target.value,
                                    })
                                  }
                                  placeholder="To"
                                  className="w-full text-[10px] text-center leading-tight bg-blue-50/80 border border-blue-300 focus:border-primary focus:bg-white rounded outline-none px-0.5 py-0.5 resize-none block"
                                />
                              ) : (
                                <input
                                  type="text"
                                  value={stop.destination}
                                  onChange={(e) =>
                                    onItineraryStopChange?.(stopIndex, {
                                      destination: e.target.value,
                                    })
                                  }
                                  placeholder="To"
                                  className="w-full text-[10px] text-center bg-blue-50/80 border border-blue-300 focus:border-primary focus:bg-white rounded outline-none px-0.5 h-5"
                                />
                              )
                            ) : (
                              stop?.destination || "\u00A0"
                            )}
                          </td>
                          <td className="border border-slate-800 p-0.5 align-middle">
                            {liquidationEditable && stop ? (
                              <div className="flex items-center justify-center gap-0.5">
                                <KmsCellInput
                                  value={stop.distanceKm}
                                  onChange={(num) =>
                                    onItineraryStopChange?.(stopIndex, {
                                      distanceKm: num,
                                    })
                                  }
                                />
                                {itineraryStops.length > 1 && onRemoveItineraryStop && (
                                  <button
                                    type="button"
                                    onClick={() => onRemoveItineraryStop(stopIndex)}
                                    className="text-slate-400 hover:text-destructive cursor-pointer shrink-0"
                                    title="Remove leg"
                                  >
                                    <Trash className="size-3" />
                                  </button>
                                )}
                              </div>
                            ) : stop ? (
                              `${stop.distanceKm}`
                            ) : (
                              "\u00A0"
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ));
            })()}
          </div>
        </div>

        {/* Odometer & Fuel Tank Summary */}
        <div id="tt-odometer-section" className="space-y-3 print:space-y-2 pt-1 print:pt-0 text-[11px] rounded-md">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div className="flex items-center gap-2 min-w-0">
              <span className="italic text-slate-700 shrink-0">
                Odometer readings, if any: At beginning of trip:
              </span>
              {liquidationEditable ? (
                <input
                  type="number"
                  min={0}
                  readOnly={hasBrokenOdometer}
                  value={hasBrokenOdometer ? "" : startOdometer}
                  onChange={(e) => onStartOdometerChange?.(e.target.value)}
                  placeholder={hasBrokenOdometer ? "" : "Start odo"}
                  className={`min-w-0 flex-1 border h-7 px-2 font-mono text-xs outline-none ${
                    hasBrokenOdometer
                      ? "border-slate-300 bg-slate-100 text-slate-400 cursor-not-allowed"
                      : "border-blue-300 focus:border-primary bg-blue-50/80 focus:bg-white"
                  }`}
                />
              ) : (
                <div className="min-w-0 flex-1 border border-slate-800 h-6 px-2 flex items-center font-mono">
                  {hasBrokenOdometer ? "" : startOdometer}
                </div>
              )}
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <span className="italic text-slate-700 shrink-0">At end of trip:</span>
              {liquidationEditable ? (
                <input
                  id="tt-ending-odometer-input"
                  type="number"
                  min={0}
                  readOnly={hasBrokenOdometer}
                  value={hasBrokenOdometer ? "" : endOdometer}
                  onChange={(e) => onEndOdometerChange?.(e.target.value)}
                  placeholder={hasBrokenOdometer ? "" : "Ending odo"}
                  className={`min-w-0 flex-1 border h-7 px-2 font-mono text-xs outline-none ${
                    hasBrokenOdometer
                      ? "border-slate-300 bg-slate-100 text-slate-400 cursor-not-allowed"
                      : "border-blue-300 focus:border-primary bg-blue-50/80 focus:bg-white"
                  }`}
                />
              ) : (
                <div className="min-w-0 flex-1 border border-slate-800 h-6 px-2 flex items-center font-mono">
                  {hasBrokenOdometer ? "" : endOdometer}
                </div>
              )}
            </div>
          </div>

          {liquidationEditable && (
            <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50/70 px-3 py-2">
              <button
                type="button"
                role="checkbox"
                aria-checked={hasBrokenOdometer}
                onClick={() => onHasBrokenOdometerChange?.(!hasBrokenOdometer)}
                className="inline-flex items-center gap-2 cursor-pointer text-[11px] font-medium text-slate-800 text-left"
              >
                <span
                  className={`size-4 rounded-[5px] border flex items-center justify-center shrink-0 transition-colors ${
                    hasBrokenOdometer
                      ? "bg-blue-600 border-blue-600 text-white"
                      : "border-slate-400 bg-white"
                  }`}
                >
                  {hasBrokenOdometer && <Check className="size-3" weight="bold" />}
                </span>
                <span>Broken / Damaged Odometer (use itinerary distance instead)</span>
              </button>
              {hasBrokenOdometer && (
                <input
                  type="text"
                  value={brokenOdometerRemarks}
                  onChange={(e) => onBrokenOdometerRemarksChange?.(e.target.value)}
                  placeholder="Explain broken odometer / how distance was verified..."
                  className="w-full border border-blue-300 focus:border-primary bg-blue-50/80 focus:bg-white rounded px-2 h-7 text-[11px] text-slate-900 outline-none"
                />
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <table className="w-full border-collapse text-[11px]">
              <tbody>
                <tr>
                  <td className="py-0.5 pr-2 font-semibold w-40">Balance in Tank</td>
                  <td className="border border-slate-800 h-6 px-2 text-center font-mono">
                    {liquidationEditable && canEditTankBalance ? (
                      <input
                        type="text"
                        inputMode="decimal"
                        value={tankPriorBalance.replace(/\s*L$/i, "")}
                        onChange={(e) => onTankPriorBalanceChange?.(e.target.value)}
                        className="w-20 text-center font-mono text-xs font-semibold bg-blue-50/80 border border-blue-300 focus:bg-white rounded h-5 outline-none"
                      />
                    ) : (
                      tankPriorBalance || "\u00A0"
                    )}
                  </td>
                </tr>
                <tr>
                  <td className="py-0.5 pr-2 font-semibold">Issued on Stock</td>
                  <td className="border border-slate-800 h-6 px-2 text-center font-mono">
                    {tankIssuedOnStock || "\u00A0"}
                  </td>
                </tr>
                <tr>
                  <td className="py-0.5 pr-2 font-semibold">Total Fuel in Tank</td>
                  <td className="border border-slate-800 h-6 px-2 text-center font-mono font-semibold">
                    {tankTotalFuel || "\u00A0"}
                  </td>
                </tr>
              </tbody>
            </table>

            <table className="w-full border-collapse text-[11px]">
              <tbody>
                <tr>
                  <td className="py-0.5 pr-2 font-semibold w-48">
                    Less: Total Kms./Fuel Consumed
                  </td>
                  <td className="border border-slate-800 h-6 px-1 text-center font-mono">
                    {liquidationEditable && canEditFuelConsumed ? (
                      <div className="flex items-center justify-center gap-1">
                        <span className="text-[10px] text-slate-500">
                          {totalDistanceKm} km /
                        </span>
                        <input
                          id="tt-fuel-consumed-input"
                          type="text"
                          inputMode="decimal"
                          value={actualFuelConsumed}
                          onChange={(e) =>
                            onActualFuelConsumedChange?.(
                              sanitizeDecimalInput(e.target.value, 2)
                            )
                          }
                          placeholder="0.0"
                          className={`w-16 text-center font-mono text-xs font-semibold outline-none h-5 rounded ${
                            isFuelOverTank
                              ? "bg-rose-50 border border-rose-500 text-rose-700"
                              : "bg-blue-50/80 border border-blue-300 focus:bg-white"
                          }`}
                        />
                        <span className="text-[10px] text-slate-500">L</span>
                      </div>
                    ) : liquidationEditable ? (
                      <span className="text-[11px] text-slate-700">
                        {totalDistanceKm} km
                      </span>
                    ) : (
                      actualFuelConsumed || "\u00A0"
                    )}
                  </td>
                </tr>
                <tr>
                  <td className="py-0.5 pr-2 font-semibold">Ending Balance</td>
                  <td className="border border-slate-800 h-6 px-2 text-center font-mono font-semibold">
                    {tankEndingBalance || "\u00A0"}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {liquidationEditable && canEditTankBalance && showTankBalanceNote && (
            <div className="flex items-center gap-2 pt-1">
              <span className="text-[10px] font-semibold text-slate-600 shrink-0">
                Tank Balance Note:
              </span>
              <input
                type="text"
                value={tankBalanceNote}
                onChange={(e) => onTankBalanceNoteChange?.(e.target.value)}
                placeholder="Reason for tank balance adjustment (e.g. borrowed unit had 15 L on hand, unlogged trip)..."
                className="flex-1 border border-blue-300 focus:border-primary bg-blue-50/80 focus:bg-white rounded px-2 h-7 text-[11px] text-slate-900 outline-none"
              />
            </div>
          )}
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
                className="flex-1 border border-blue-300 focus:border-primary bg-blue-50/80 focus:bg-white rounded focus:outline-none px-2 h-7 text-xs text-slate-900 placeholder:text-slate-400"
              />
            )}
          </div>
        )}
      </div>

      {/* Bottom Certification & 3 Side-by-Side Signatories Aligned at Bottom of A4 Sheet */}
      <div className="relative z-10 pt-8 print:pt-4 mt-auto space-y-6 print:space-y-4">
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
              ? "items-start text-center pt-2"
              : "grid grid-cols-3 gap-6 items-start text-center pt-2"
          }
        >
          {/* 1. Editable Requestor */}
          <div className="flex flex-col justify-start min-w-0">
            <span className="text-[10px] font-semibold text-slate-600 uppercase mb-1 block">
              Requested by:
            </span>
            <div className="h-8" />
            {readOnly ? (
              <div className="border-b border-slate-800 pb-0.5 font-bold uppercase text-xs text-slate-900 min-h-[20px] flex items-end justify-center truncate">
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
                className={`w-full border rounded bg-blue-50/80 focus:bg-white focus:outline-none px-2 h-7 text-xs font-bold uppercase text-center text-slate-900 placeholder:normal-case placeholder:font-normal placeholder:text-slate-400 ${
                  requestorError
                    ? "border-destructive bg-rose-50/70"
                    : "border-blue-300 focus:border-primary"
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
          <div className="flex flex-col justify-start min-w-0">
            <span className="text-[10px] font-semibold text-slate-600 uppercase mb-1 block">
              Certified by:
            </span>
            <div className="h-8" />
            <div className="border-b border-slate-800 pb-0.5 font-bold uppercase text-xs text-slate-900 min-h-[20px] flex items-end justify-center truncate">
              {driverName || "Assigned Driver"}
            </div>
            <span className="text-[10px] text-slate-600 mt-1 block">
              {relayDriverName ? "Driver 1" : "Driver"}
            </span>
          </div>

          {/* 2b. Relief / Second Driver (when 2 drivers in one vehicle — 20/30/30/20 split) */}
          {relayDriverName && (
            <div className="flex flex-col justify-start min-w-0">
              <span className="text-[10px] font-semibold text-slate-600 uppercase mb-1 block">
                Certified by:
              </span>
              <div className="h-8" />
              <div className="border-b border-slate-800 pb-0.5 font-bold uppercase text-xs text-slate-900 min-h-[20px] flex items-end justify-center truncate">
                {relayDriverName}
              </div>
              <span className="text-[10px] text-slate-600 mt-1 block">Driver 2</span>
            </div>
          )}

          {/* 3. Approved: Requisitioning Office Head */}
          <div className="flex flex-col justify-start min-w-0">
            <span className="text-[10px] font-semibold text-slate-600 uppercase mb-1 block">
              Approved:
            </span>
            <div className="h-8 flex items-end justify-center relative overflow-visible">
              {headSignatureUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={headSignatureUrl}
                  alt="Office Head digital signature"
                  className="h-12 w-auto max-w-none object-contain pointer-events-none absolute left-1/2 bottom-[-6px] -translate-x-1/2 z-10"
                />
              ) : isHeadDigitallySigned && headSignatory ? (
                <span className="italic font-semibold text-sm text-primary leading-none pb-0.5 truncate">
                  {headSignatory}
                </span>
              ) : null}
            </div>
            <div className="border-b border-slate-800 pb-0.5 font-bold uppercase text-xs text-slate-900 min-h-[20px] flex items-end justify-center truncate">
              {headSignatory || ""}
            </div>
            <span className="text-[10px] text-slate-600 mt-1 block">
              Requisitioning Office Head
            </span>
            {isHeadDigitallySigned && headSignedAtLabel && (
              <span className="text-[8.5px] font-mono text-slate-500 mt-0.5 block">
                {headSignedAtLabel}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
