"use client";

export interface RisSlipUnitItem {
  id: string;
  inputId?: string;
  risNoLabel?: string;
  plateNo: string;
  vehicleModel?: string;
  driverName: string;
  fuelType?: string;
  fuelLiters: string;
  onFuelLitersChange?: (val: string) => void;
  onFuelFocus?: () => void;
  onFuelBlur?: () => void;
  fuelError?: string;
  noFuelNeeded?: boolean;
  onNoFuelNeededChange?: (val: boolean) => void;
  showNoFuelToggle?: boolean;
}

interface InteractiveRisSheetProps {
  officeName: string;
  officeCode?: string;
  dateLabel: string;
  destination: string;
  purpose: string;
  chargeTo?: string;
  poNumber?: string;
  onPoNumberChange?: (val: string) => void;
  remarks?: string;
  units: RisSlipUnitItem[];
  readOnly?: boolean;
  watermarkText?: string;
  requestedByName?: string | null;
  requestedByDesignation?: string | null;
  requestedBySignatureUrl?: string | null;
  isRequestedByDigitallySigned?: boolean;
  requestedBySignedAtLabel?: string | null;
  executiveSignatureUrl?: string | null;
  executiveApprovedByName?: string | null;
  executiveApprovedAtLabel?: string | null;
  issuedBySignatureUrl?: string | null;
  isIssuedByDigitallySigned?: boolean;
  issuedBySignedAtLabel?: string | null;
}

/**
 * True A4 portrait bond-paper container (860px x 1216px, exact 1:1.414 A4 ratio)
 * that fits up to TWO physical Capitol Requisition and Issue Slips (top & bottom)
 * on a single A4 sheet, matching `requsition and issue slip.jpg`.
 */
export function InteractiveRisSheet({
  officeName,
  officeCode = "PGSO",
  dateLabel,
  destination,
  purpose,
  chargeTo,
  poNumber = "",
  onPoNumberChange,
  remarks = "",
  units,
  readOnly = false,
  watermarkText = "PREVIEW",
  requestedByName = null,
  requestedByDesignation = null,
  requestedBySignatureUrl = null,
  isRequestedByDigitallySigned = false,
  requestedBySignedAtLabel = null,
  executiveSignatureUrl = null,
  executiveApprovedByName = null,
  executiveApprovedAtLabel = null,
  issuedBySignatureUrl = null,
  isIssuedByDigitallySigned = false,
  issuedBySignedAtLabel = null,
}: InteractiveRisSheetProps) {
  const cleanOfficeCode = (chargeTo || officeCode || "PGSO").trim();
  const visibleUnits = units.slice(0, 2);
  const cleanRequestedByName = (requestedByName || "")
    .replace(/\s*\(Acting Head\)\s*$/i, "")
    .trim();
  const displayRequestedByName = cleanRequestedByName || "ENGR. EDEN F. BORJA";
  const displayRequestedByDesignation =
    requestedByDesignation ||
    (requestedByName
      ? /acting head/i.test(requestedByName)
        ? "Acting Office Head (OIC)"
        : /eden\s+f\.?\s+borja/i.test(cleanRequestedByName)
          ? "Provincial General Services Officer"
          : "Requisitioning Office Head"
      : "Provincial General Services Officer");
  const hasRequestedBySign = Boolean(
    requestedBySignatureUrl || (isRequestedByDigitallySigned && cleanRequestedByName)
  );
  const hasExecutiveSign = Boolean(executiveSignatureUrl || executiveApprovedByName);
  const isProvincialAdminSign = Boolean(
    executiveApprovedByName &&
      /administrator|by authority|\bpa\b|don eduardo/i.test(executiveApprovedByName)
  );
  const isGovernorDirect = hasExecutiveSign && !isProvincialAdminSign;
  const hasIssuedBySign = Boolean(issuedBySignatureUrl || isIssuedByDigitallySigned);

  const renderSlip = (unit: RisSlipUnitItem) => (
    <div className="w-full flex flex-col bg-white border-2 border-slate-900">
      {/* Compact Official Title Header (matching requsition and issue slip.jpg) */}
      <div className="text-center py-2.5 print:py-1.5 px-4 border-b border-slate-900 leading-tight">
        <h3 className="text-base font-extrabold uppercase tracking-[0.1em] text-slate-900">
          REQUISITION AND ISSUE SLIP
        </h3>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-800 mt-0.5">
          PROVINCIAL GOVERNMENT OF CAMARINES NORTE
        </p>
      </div>

      {/* Metadata Grid */}
      <table className="w-full table-fixed border-collapse text-[11px] border-b border-slate-900">
        <tbody>
          <tr>
            <td className="border-r border-b border-slate-900 px-2 py-1 w-[28%] whitespace-nowrap">
              <span className="font-semibold">Division :</span>{" "}
              <span className="font-semibold text-slate-900">{cleanOfficeCode}</span>
              {!readOnly && onPoNumberChange ? (
                <>
                  {" - "}
                  <input
                    type="text"
                    value={poNumber}
                    onChange={(e) => onPoNumberChange(e.target.value)}
                    placeholder="PO No."
                    className="w-20 border-b border-slate-500 bg-blue-50/40 focus:bg-white focus:outline-none px-1 text-[10px] font-mono text-slate-900"
                  />
                </>
              ) : poNumber ? (
                <span className="font-mono text-slate-800"> - {poNumber}</span>
              ) : null}
            </td>
            <td className="border-r border-b border-slate-900 px-2 py-1 w-[27%] whitespace-nowrap">
              <span className="font-semibold">Responsibility Center :</span>{" "}
              <span className="font-bold text-slate-900">{cleanOfficeCode}</span>
            </td>
            <td className="border-r border-b border-slate-900 px-2 py-1 w-[25%] whitespace-nowrap">
              <span className="font-semibold">RIS No. :</span>{" "}
              <span className="italic font-semibold text-slate-800">
                {unit.risNoLabel || "Pending PGSO"}
              </span>
            </td>
            <td className="border-b border-slate-900 px-2 py-1 w-[20%] whitespace-nowrap">
              <span className="font-semibold">Date :</span>{" "}
              <span>{dateLabel || "—"}</span>
            </td>
          </tr>
          <tr>
            <td className="border-r border-slate-900 px-2 py-1 text-[10px] leading-tight truncate">
              <span className="font-semibold">Office :</span>{" "}
              <span className="font-medium text-slate-900">{officeName}</span>
            </td>
            <td className="border-r border-slate-900 px-2.5 py-1">
              <span className="font-semibold">Code :</span>{" "}
              <span className="font-mono font-semibold text-slate-900">761</span>
            </td>
            <td className="border-r border-slate-900 px-2.5 py-1">
              <span className="font-semibold">SAI No. :</span>
            </td>
            <td className="px-2.5 py-1">
              <span className="font-semibold">Date :</span>
            </td>
          </tr>
        </tbody>
      </table>

      {/* Main Requisition / Issuance Table */}
      <table className="w-full border-collapse text-[11px]">
        <thead>
          <tr className="bg-slate-50/70 font-bold text-center">
            <th colSpan={4} className="border-r border-b border-slate-900 py-1">
              Requisition
            </th>
            <th colSpan={2} className="border-b border-slate-900 py-1">
              Issuance
            </th>
          </tr>
          <tr className="bg-slate-50/50 font-semibold text-center text-[10px]">
            <th className="border-r border-b border-slate-900 py-1 px-1.5 w-[10%]">
              Stock No.
            </th>
            <th className="border-r border-b border-slate-900 py-1 px-1.5 w-[8%]">
              Unit
            </th>
            <th className="border-r border-b border-slate-900 py-1 px-2 w-[42%]">
              Description
            </th>
            <th className="border-r border-b border-slate-900 py-1 px-1.5 w-[16%]">
              Quantity
            </th>
            <th className="border-r border-b border-slate-900 py-1 px-1.5 w-[11%]">
              Quantity
            </th>
            <th className="border-b border-slate-900 py-1 px-1.5 w-[13%]">Remarks</th>
          </tr>
        </thead>
        <tbody>
          <tr className="align-top h-[136px] print:h-[108px]">
            {/* Stock No. */}
            <td className="border-r border-b border-slate-900 p-2 text-center">&nbsp;</td>

            {/* Unit */}
            <td className="border-r border-b border-slate-900 p-2 pt-6 text-center font-semibold">
              {unit.noFuelNeeded ? "—" : "Ltrs."}
            </td>

            {/* Description (Exact match: Fuel type + Plate No. only) */}
            <td className="border-r border-b border-slate-900 px-4 py-4">
              <div className="space-y-4">
                <div className="text-center">
                  <p className="text-sm font-bold text-slate-900">
                    {unit.noFuelNeeded ? "No Fuel Requested" : unit.fuelType || "Diesel"}
                  </p>
                </div>

                <div className="flex items-baseline gap-2 max-w-[260px] mx-auto pt-2">
                  <span className="font-semibold text-[11px] shrink-0">Plate No.</span>
                  <div className="flex-1 border-b border-slate-900 pb-0.5 text-center font-mono font-bold text-xs text-slate-900">
                    {unit.plateNo || "TBD"}
                  </div>
                </div>
              </div>
            </td>

            {/* Requisition Quantity (Required > 0 L per Sir Victor — 0L not allowed on RIS) */}
            <td className="border-r border-b border-slate-900 p-2.5 pt-6 text-center">
              {readOnly ? (
                <span className="font-mono font-bold text-sm text-slate-900">
                  {unit.fuelLiters || "—"}
                </span>
              ) : (
                <div className="space-y-1.5 flex flex-col items-center">
                  <input
                    id={unit.inputId}
                    name={unit.inputId}
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="5000"
                    value={unit.fuelLiters}
                    onChange={(e) => unit.onFuelLitersChange?.(e.target.value)}
                    onWheel={(e) => e.currentTarget.blur()}
                    onFocus={() => unit.onFuelFocus?.()}
                    onBlur={() => unit.onFuelBlur?.()}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        e.currentTarget.blur();
                      }
                    }}
                    placeholder="Qty *"
                    aria-invalid={Boolean(unit.fuelError)}
                    className={`w-full border rounded-[2px] h-8 px-2 text-center font-mono font-bold text-xs focus:outline-none focus:ring-2 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                      unit.fuelError
                        ? "border-destructive bg-rose-50/70 focus:ring-destructive/30"
                        : "border-primary/70 bg-blue-50/50 focus:bg-white focus:ring-primary/30"
                    }`}
                  />

                  {unit.fuelError && (
                    <p className="text-[9px] text-destructive font-medium leading-tight">
                      {unit.fuelError}
                    </p>
                  )}
                </div>
              )}
            </td>

            {/* Issuance Quantity (Blank for Gas Station) */}
            <td className="border-r border-b border-slate-900 p-2 text-center">&nbsp;</td>

            {/* Remarks */}
            <td className="border-b border-slate-900 p-2 pt-7 text-center text-[10px] text-slate-600">
              {remarks || ""}
            </td>
          </tr>
        </tbody>
      </table>

      {/* Purpose Row (aligned inside bordered table) */}
      <table className="w-full border-collapse text-[11px] border-b border-slate-900">
        <tbody>
          <tr>
            <td className="border-r border-slate-900 px-2.5 py-1.5 font-bold w-[15%]">
              Purpose
            </td>
            <td className="px-3 py-1.5 font-medium text-slate-900">
              {purpose || "Official Government Business"}
            </td>
          </tr>
        </tbody>
      </table>

      {/* Signatory Grid (matching requsition and issue slip.jpg) */}
      <table className="w-full border-collapse text-[10px] text-center">
        <thead>
          <tr className="border-b border-slate-900">
            <th className="border-r border-slate-900 py-1 px-2 w-[15%] text-left font-normal">
              &nbsp;
            </th>
            <th className="border-r border-slate-900 py-1 px-2 w-[23%] font-bold">
              Requested by:
            </th>
            <th className="border-r border-slate-900 py-1 px-2 w-[26%] font-bold">
              Approved by:
            </th>
            <th className="border-r border-slate-900 py-1 px-2 w-[18%] font-bold">
              Issued by:
            </th>
            <th className="py-1 px-2 w-[18%] font-bold">Received by:</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-slate-900 h-7">
            <td className="border-r border-slate-900 px-2 text-left font-semibold">
              Signature
            </td>
            <td className="border-r border-slate-900 px-1 align-bottom pb-0.5 relative overflow-visible">
              {hasRequestedBySign ? (
                requestedBySignatureUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={requestedBySignatureUrl}
                    alt="Requested by digital signature"
                    className="h-11 w-auto max-w-none object-contain pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[62%] z-10"
                  />
                ) : (
                  <span className="italic font-semibold text-[11px] text-primary leading-none block truncate">
                    {cleanRequestedByName}
                  </span>
                )
              ) : (
                "\u00A0"
              )}
              {hasRequestedBySign && requestedBySignedAtLabel && (
                <span className="block text-[9px] text-slate-600 leading-none relative z-0">
                  {requestedBySignedAtLabel}
                </span>
              )}
            </td>
            <td className="border-r border-slate-900 px-1 align-bottom pb-0.5 relative overflow-visible">
              {hasExecutiveSign && isGovernorDirect ? (
                executiveSignatureUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={executiveSignatureUrl}
                    alt="Executive digital signature"
                    className="h-11 w-auto max-w-none object-contain pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[62%] z-10"
                  />
                ) : (
                  <span className="italic font-semibold text-[11px] text-primary leading-none block truncate">
                    {executiveApprovedByName}
                  </span>
                )
              ) : (
                "\u00A0"
              )}
              {hasExecutiveSign && isGovernorDirect && executiveApprovedAtLabel && (
                <span className="block text-[9px] text-slate-600 leading-none relative z-0">
                  {executiveApprovedAtLabel}
                </span>
              )}
            </td>
            <td className="border-r border-slate-900 px-1 align-bottom pb-0.5 relative overflow-visible">
              {hasIssuedBySign ? (
                issuedBySignatureUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={issuedBySignatureUrl}
                    alt="Issued by digital signature"
                    className="h-11 w-auto max-w-none object-contain pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[62%] z-10"
                  />
                ) : (
                  <span className="italic font-semibold text-[11px] text-primary leading-none block truncate">
                    Maricel G. Basquiñas
                  </span>
                )
              ) : (
                "\u00A0"
              )}
              {hasIssuedBySign && issuedBySignedAtLabel && (
                <span className="block text-[9px] text-slate-600 leading-none relative z-0">
                  {issuedBySignedAtLabel}
                </span>
              )}
            </td>
            <td>&nbsp;</td>
          </tr>
          <tr className="border-b border-slate-900 h-6">
            <td className="border-r border-slate-900 px-2 text-left font-semibold">
              Printed Name
            </td>
            <td className="border-r border-slate-900 px-1.5 font-bold uppercase text-slate-900">
              {displayRequestedByName}
            </td>
            <td className="border-r border-slate-900 px-1.5 font-bold uppercase text-slate-900">
              RICARTE R. PADILLA
            </td>
            <td className="border-r border-slate-900 px-1.5 font-bold uppercase text-slate-900">
              MARICEL G. BASQUIÑAS
            </td>
            <td className="px-1.5 font-bold uppercase text-slate-900 truncate">
              {unit.driverName || "Assigned Driver"}
            </td>
          </tr>
          <tr className="border-b border-slate-900 h-6">
            <td className="border-r border-slate-900 px-2 text-left font-semibold">
              Designation
            </td>
            <td className="border-r border-slate-900 px-1.5 text-slate-700">
              {displayRequestedByDesignation}
            </td>
            <td className="border-r border-slate-900 px-1.5 text-slate-700">
              Governor
            </td>
            <td className="border-r border-slate-900 px-1.5 text-slate-700">
              SAO (Supply Officer IV)
            </td>
            <td className="px-1.5 text-slate-700">Operator/Driver</td>
          </tr>
          <tr className="h-6">
            <td rowSpan={3} className="border-r border-slate-900">&nbsp;</td>
            <td rowSpan={3} className="border-r border-slate-900">&nbsp;</td>
            <td className="border-r border-b border-slate-900 px-1.5 py-1 text-[9px] text-slate-700 text-center align-middle">
              By: Authority of the Governor:
            </td>
            <td rowSpan={3} className="border-r border-slate-900">&nbsp;</td>
            <td rowSpan={3}>&nbsp;</td>
          </tr>
          <tr className="h-7">
            <td className="border-r border-b border-slate-900 px-1 align-bottom pb-0.5 relative overflow-visible">
              {hasExecutiveSign && !isGovernorDirect ? (
                executiveSignatureUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={executiveSignatureUrl}
                    alt="Executive digital signature"
                    className="h-11 w-auto max-w-none object-contain pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[62%] z-10"
                  />
                ) : (
                  <span className="italic font-semibold text-[11px] text-primary">
                    {executiveApprovedByName}
                  </span>
                )
              ) : (
                "\u00A0"
              )}
              {hasExecutiveSign && !isGovernorDirect && executiveApprovedAtLabel && (
                <span className="block text-[9px] text-slate-600 leading-none relative z-0">
                  {executiveApprovedAtLabel}
                </span>
              )}
            </td>
          </tr>
          <tr className="h-auto">
            <td className="border-r border-slate-900 px-1.5 py-1 text-center leading-tight">
              <p className="font-bold uppercase text-slate-900 text-[10px]">
                DON EDUARDO S. PADILLA
              </p>
              <p className="text-[9px] text-slate-700">
                Provincial Administrator
              </p>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );

  return (
    <div
      style={{
        width: "860px",
        height: "1216px",
        display: "grid",
        gridTemplateRows: "608px 608px",
      }}
      className="a4-ris-sheet relative bg-white text-slate-900 border border-slate-300 shadow-lg print:shadow-none print:border-none rounded-sm mx-auto max-w-full text-xs overflow-hidden"
    >
      {/* Subtle Diagonal Watermark (visible on normal monitors, non-blocking) */}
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

      {/* Exact Midpoint Cut Line at 50% (608px) when 2 slips are present */}
      {visibleUnits.length > 1 && (
        <div
          style={{
            position: "absolute",
            top: "50%",
            transform: "translateY(-50%)",
          }}
          className="left-8 right-8 print:left-4 print:right-4 z-10 flex items-center gap-2 select-none pointer-events-none"
        >
          <div className="flex-1 border-t border-dashed border-slate-400" />
          <span className="text-[9px] uppercase tracking-widest text-slate-400 font-medium bg-white px-2">
            Cut Here
          </span>
          <div className="flex-1 border-t border-dashed border-slate-400" />
        </div>
      )}

      {/* Exact 50% Top Half (608px) — Slip #1 vertically centered inside its own half */}
      <div className="relative z-10 h-full px-8 print:px-4 flex items-center print:items-start print:pt-2 justify-center">
        {visibleUnits[0] && renderSlip(visibleUnits[0])}
      </div>

      {/* Exact 50% Bottom Half (608px) — Slip #2 vertically centered inside its own half (blank if only 1 slip) */}
      <div className="relative z-10 h-full px-8 print:px-4 flex items-center justify-center">
        {visibleUnits[1] ? renderSlip(visibleUnits[1]) : null}
      </div>
    </div>
  );
}
