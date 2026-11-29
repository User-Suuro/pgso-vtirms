"use client";

import { CaretLeft, Download, Printer } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { exportCsvAndOpenPrintTab } from "@/lib/export-print";
import { toast } from "@/lib/toast";
import type { VehicleWithDetails } from "@/types/vehicle.types";
import type { IrpReportId } from "./irp-reports-hub";

interface IrpPrintableReportProps {
  reportId: IrpReportId;
  vehicles: VehicleWithDetails[];
  onBack: () => void;
}

const REPORT_TITLES: Record<IrpReportId, string> = {
  compliance: "Fleet Registration & Insurance Compliance Report",
  "monthly-action": "Monthly Fleet Renewal & Action Plan Report",
  "gsis-valuation": "Annual GSIS Fleet Coverage & Asset Valuation Report",
  "grounding-log": "Vehicle Grounding & Non-Compliance Summary",
};

function formatPeso(val: string | number | null | undefined): string {
  const num = Number(String(val ?? "0").replace(/[^0-9.]/g, "")) || 0;
  return `₱${num.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function IrpPrintableReport({
  reportId,
  vehicles,
  onBack,
}: IrpPrintableReportProps) {
  const todayLabel = new Date().toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  const pgcnUnits = vehicles.filter((v) => v.ownershipType === "pgcn_owned");
  const donatedOrLeased = vehicles.filter((v) => v.ownershipType !== "pgcn_owned");

  const isExpiredOrGrounded = (v: VehicleWithDetails) => {
    const isExempt = v.status === "exempt_active" || v.ownershipType === "donated";
    const regExp =
      !isExempt &&
      (v.latestRegistration?.status === "expired" ||
        (v.latestRegistration?.daysRemaining !== undefined &&
          v.latestRegistration.daysRemaining <= 0));
    const insExp =
      v.latestInsurance?.status === "expired" ||
      (v.latestInsurance?.daysRemaining !== undefined &&
        v.latestInsurance.daysRemaining <= 0);
    return (
      regExp ||
      insExp ||
      v.status === "under_repair" ||
      v.status === "unserviceable" ||
      v.status === "condemned" ||
      v.status === "inactive"
    );
  };

  const isExpiringSoon = (v: VehicleWithDetails) => {
    const regSoon =
      v.latestRegistration?.status === "expiring_soon" ||
      (v.latestRegistration?.daysRemaining !== undefined &&
        v.latestRegistration.daysRemaining > 0 &&
        v.latestRegistration.daysRemaining <= 60);
    const insSoon =
      v.latestInsurance?.status === "expiring_soon" ||
      (v.latestInsurance?.daysRemaining !== undefined &&
        v.latestInsurance.daysRemaining > 0 &&
        v.latestInsurance.daysRemaining <= 60);
    return regSoon || insSoon;
  };

  const groundedUnits = vehicles.filter(isExpiredOrGrounded);
  const dueForRenewalUnits = vehicles.filter(
    (v) => isExpiredOrGrounded(v) || isExpiringSoon(v)
  );
  const insuredUnits = vehicles.filter((v) => Boolean(v.latestInsurance));

  function handleExportCsv() {
    const headers = [
      "Plate No",
      "Make / Model",
      "Assigned Office",
      "Status",
      "LTO Expiry",
      "LTO Amount",
      "GSIS Policy No",
      "GSIS Expiry",
      "GSIS Amount",
    ];
    const rows = vehicles.map((v) => [
      v.plateNo,
      `${v.brand} ${v.model}`,
      v.assignedOffice,
      v.status,
      v.latestRegistration?.expiryDate || "Exempt/None",
      v.latestRegistration?.ltoAmount || "0",
      v.latestInsurance?.policyNo || "None",
      v.latestInsurance?.expiryDate || "None",
      v.latestInsurance?.gsisAmount || "0",
    ]);

    const { openedPrintTab } = exportCsvAndOpenPrintTab({
      filename: `pgso-irp-${reportId}.csv`,
      title: REPORT_TITLES[reportId],
      subtitle: `${vehicles.length} Provincial Fleet Units`,
      headers,
      rows,
      orientation: "landscape",
    });

    if (openedPrintTab) {
      toast.success("Report Preview Opened", {
        description: `Opened ${REPORT_TITLES[reportId]} preview in a new tab with Download PDF and Download CSV options.`,
      });
    } else {
      toast.info("Pop-ups Blocked", {
        description: "Allow pop-ups for this site to open the report preview tab.",
      });
    }
  }

  return (
    <div className="space-y-4">
      {/* Action Bar */}
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onBack}
          className="h-9 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
        >
          <CaretLeft className="size-3.5" />
          <span>Back to Reports Hub</span>
        </Button>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            className="h-9 px-3.5 text-xs font-semibold gap-1.5 cursor-pointer"
          >
            <Download className="size-3.5" />
            <span>Export Preview</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => window.print()}
            className="h-9 px-4 text-xs font-semibold gap-1.5 cursor-pointer"
          >
            <Printer className="size-3.5" />
            <span>Print Official Report</span>
          </Button>
        </div>
      </div>

      {/* Printable Official Document Sheet */}
      <div className="bg-white rounded-xl border border-border p-6 sm:p-10 shadow-xs space-y-8 max-w-5xl mx-auto text-slate-900">
        {/* Official Header */}
        <div className="text-center space-y-1 pb-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Republic of the Philippines
          </p>
          <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wide">
            Provincial General Services Office (PGSO)
          </h2>
          <p className="text-xs text-slate-500">
            Provincial Capitol Complex, Daet, Camarines Norte
          </p>
          <h3 className="text-base sm:text-lg font-black uppercase tracking-wider pt-3 text-slate-900">
            {REPORT_TITLES[reportId]}
          </h3>
          <p className="text-xs font-mono text-slate-500">
            As of {todayLabel} • Reference No.: PGSO-IRP-{reportId.toUpperCase()}
          </p>
          <div className="w-full h-0.5 bg-slate-900 mt-4" />
        </div>

        {/* Report Body by Type */}
        {reportId === "compliance" && (
          <>
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                I. Fleet Compliance Summary Statistics
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border border-slate-900">
                  <thead className="bg-slate-100 font-bold border-b border-slate-900">
                    <tr className="divide-x divide-slate-900">
                      <th className="p-2.5">Category</th>
                      <th className="p-2.5 text-center">Total Units</th>
                      <th className="p-2.5 text-center">Compliant / Active</th>
                      <th className="p-2.5 text-center">Expiring Soon</th>
                      <th className="p-2.5 text-center">Grounded / Expired</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900 font-medium">
                    <tr className="divide-x divide-slate-900">
                      <td className="p-2.5">PGCN Owned Fleet</td>
                      <td className="p-2.5 text-center font-mono">{pgcnUnits.length}</td>
                      <td className="p-2.5 text-center font-mono">
                        {
                          pgcnUnits.filter(
                            (v) => !isExpiredOrGrounded(v) && !isExpiringSoon(v)
                          ).length
                        }
                      </td>
                      <td className="p-2.5 text-center font-mono">
                        {pgcnUnits.filter(isExpiringSoon).length}
                      </td>
                      <td className="p-2.5 text-center font-mono text-rose-700">
                        {pgcnUnits.filter(isExpiredOrGrounded).length}
                      </td>
                    </tr>
                    <tr className="divide-x divide-slate-900">
                      <td className="p-2.5">Donated / Leased Units</td>
                      <td className="p-2.5 text-center font-mono">{donatedOrLeased.length}</td>
                      <td className="p-2.5 text-center font-mono">
                        {
                          donatedOrLeased.filter(
                            (v) => !isExpiredOrGrounded(v) && !isExpiringSoon(v)
                          ).length
                        }
                      </td>
                      <td className="p-2.5 text-center font-mono">
                        {donatedOrLeased.filter(isExpiringSoon).length}
                      </td>
                      <td className="p-2.5 text-center font-mono text-rose-700">
                        {donatedOrLeased.filter(isExpiredOrGrounded).length}
                      </td>
                    </tr>
                    <tr className="divide-x divide-slate-900 font-bold bg-slate-50">
                      <td className="p-2.5 uppercase">Total Provincial Fleet</td>
                      <td className="p-2.5 text-center font-mono">{vehicles.length}</td>
                      <td className="p-2.5 text-center font-mono text-emerald-700">
                        {
                          vehicles.filter(
                            (v) => !isExpiredOrGrounded(v) && !isExpiringSoon(v)
                          ).length
                        }
                      </td>
                      <td className="p-2.5 text-center font-mono text-amber-700">
                        {vehicles.filter(isExpiringSoon).length}
                      </td>
                      <td className="p-2.5 text-center font-mono text-rose-700">
                        {groundedUnits.length}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                II. Grounded &amp; Critical Units (Dispatch Lockout Active)
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border border-slate-900">
                  <thead className="bg-slate-100 font-bold border-b border-slate-900">
                    <tr className="divide-x divide-slate-900">
                      <th className="p-2.5">Plate No.</th>
                      <th className="p-2.5">Make / Model</th>
                      <th className="p-2.5">Assigned Office</th>
                      <th className="p-2.5">Status / LTO</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900">
                    {groundedUnits.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="p-4 text-center text-slate-500">
                          No grounded or expired units currently flagged.
                        </td>
                      </tr>
                    ) : (
                      groundedUnits.map((v) => (
                        <tr key={v.id} className="divide-x divide-slate-900">
                          <td className="p-2.5 font-mono font-bold">{v.plateNo}</td>
                          <td className="p-2.5">
                            {v.brand} {v.model}
                          </td>
                          <td className="p-2.5">{v.assignedOffice}</td>
                          <td className="p-2.5 text-rose-700 font-semibold">
                            {v.status === "under_repair"
                              ? "Under Repair"
                              : `Expired (${v.latestRegistration?.expiryDate || "Pending"})`}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {reportId === "monthly-action" && (
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              I. Vehicles Due for LTO / GSIS Renewal &amp; Estimated Budget
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border border-slate-900">
                <thead className="bg-slate-100 font-bold border-b border-slate-900">
                  <tr className="divide-x divide-slate-900">
                    <th className="p-2.5">Plate No.</th>
                    <th className="p-2.5">Make / Model</th>
                    <th className="p-2.5">Assigned Office</th>
                    <th className="p-2.5">LTO Expiry</th>
                    <th className="p-2.5 text-right">Est. LTO MVUC</th>
                    <th className="p-2.5 text-right">Est. GSIS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900">
                  {dueForRenewalUnits.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-4 text-center text-slate-500">
                        No vehicles currently within the 60-day renewal action window.
                      </td>
                    </tr>
                  ) : (
                    dueForRenewalUnits.map((v) => (
                      <tr key={v.id} className="divide-x divide-slate-900">
                        <td className="p-2.5 font-mono font-bold">{v.plateNo}</td>
                        <td className="p-2.5">
                          {v.brand} {v.model}
                        </td>
                        <td className="p-2.5">{v.assignedOffice}</td>
                        <td className="p-2.5 font-mono">
                          {v.latestRegistration?.expiryDate || "Pending"}
                        </td>
                        <td className="p-2.5 text-right font-mono">
                          {formatPeso(v.latestRegistration?.ltoAmount || "3200")}
                        </td>
                        <td className="p-2.5 text-right font-mono">
                          {formatPeso(v.latestInsurance?.gsisAmount || "7400")}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {reportId === "gsis-valuation" && (
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              I. Active GSIS Fleet Insurance Coverage &amp; Premium Allocations
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border border-slate-900">
                <thead className="bg-slate-100 font-bold border-b border-slate-900">
                  <tr className="divide-x divide-slate-900">
                    <th className="p-2.5">Plate No.</th>
                    <th className="p-2.5">Vehicle Unit</th>
                    <th className="p-2.5">Policy No.</th>
                    <th className="p-2.5">Expiry Date</th>
                    <th className="p-2.5 text-right">GSIS Premium</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900">
                  {insuredUnits.map((v) => (
                    <tr key={v.id} className="divide-x divide-slate-900">
                      <td className="p-2.5 font-mono font-bold">{v.plateNo}</td>
                      <td className="p-2.5">
                        {v.brand} {v.model} ({v.yearModel})
                      </td>
                      <td className="p-2.5 font-mono">{v.latestInsurance?.policyNo || "N/A"}</td>
                      <td className="p-2.5 font-mono">
                        {v.latestInsurance?.expiryDate || "One-Time / Perpetual"}
                      </td>
                      <td className="p-2.5 text-right font-mono">
                        {formatPeso(v.latestInsurance?.gsisAmount || "7400")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {reportId === "grounding-log" && (
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              I. Grounded, Inactive, Unserviceable &amp; Non-Compliant Fleet Units
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border border-slate-900">
                <thead className="bg-slate-100 font-bold border-b border-slate-900">
                  <tr className="divide-x divide-slate-900">
                    <th className="p-2.5">Plate No.</th>
                    <th className="p-2.5">Make / Model</th>
                    <th className="p-2.5">Assigned Office</th>
                    <th className="p-2.5">Fleet Status</th>
                    <th className="p-2.5">Compliance Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900">
                  {groundedUnits.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-4 text-center text-slate-500">
                        All registered vehicles are currently cleared and compliant.
                      </td>
                    </tr>
                  ) : (
                    groundedUnits.map((v) => (
                      <tr key={v.id} className="divide-x divide-slate-900">
                        <td className="p-2.5 font-mono font-bold">{v.plateNo}</td>
                        <td className="p-2.5">
                          {v.brand} {v.model}
                        </td>
                        <td className="p-2.5">{v.assignedOffice}</td>
                        <td className="p-2.5 font-mono">{v.status}</td>
                        <td className="p-2.5 text-slate-600">
                          {v.latestRegistration?.remarks ||
                            v.latestInsurance?.remarks ||
                            "Blocked from TTP dispatch until renewed"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Official Signatory Footer */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 pt-6 border-t border-slate-300 text-xs">
          <div className="space-y-6">
            <p className="text-slate-500 uppercase font-semibold">Prepared By:</p>
            <div className="border-t border-slate-900 pt-1.5 w-64">
              <p className="font-bold uppercase">Insurance &amp; Registration Personnel</p>
              <p className="text-slate-500">Provincial General Services Office (PGSO)</p>
            </div>
          </div>
          <div className="space-y-6">
            <p className="text-slate-500 uppercase font-semibold">Certified Correct:</p>
            <div className="border-t border-slate-900 pt-1.5 w-64">
              <p className="font-bold uppercase">PGSO Department Head</p>
              <p className="text-slate-500">Provincial Capitol Complex, Daet</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
