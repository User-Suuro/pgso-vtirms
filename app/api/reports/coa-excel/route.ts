import { NextResponse, type NextRequest } from "next/server";
import ExcelJS from "exceljs";
import { getSession } from "@/lib/auth";
import { getCoaComplianceReportAction } from "@/actions/coa-report.actions";
import type { CoaFuelLedgerRow, CoaTripDetailEntry } from "@/types/coa-report.types";

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin" },
  left: { style: "thin" },
  bottom: { style: "thin" },
  right: { style: "thin" },
};

function sanitizeSheetName(raw: string, used: Set<string>): string {
  const cleaned = raw.replace(/[\\/*?:[\]]/g, " ").trim().slice(0, 28) || "Vehicle";
  let candidate = cleaned;
  let counter = 2;
  while (used.has(candidate.toLowerCase())) {
    candidate = `${cleaned.slice(0, 25)} ${counter}`;
    counter++;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

function formatTripDateRange(startIso: string, endIso: string): string {
  const s = new Date(`${startIso}T12:00:00`);
  const e = new Date(`${endIso}T12:00:00`);
  if (Number.isNaN(s.getTime())) return startIso;
  const sMonth = s.toLocaleDateString("en-US", { month: "short" });
  const sDay = s.getDate();
  const sYear = s.getFullYear();
  if (Number.isNaN(e.getTime()) || startIso === endIso) {
    return `${sMonth}. ${sDay}, ${sYear}`;
  }
  const eMonth = e.toLocaleDateString("en-US", { month: "short" });
  const eDay = e.getDate();
  const eYear = e.getFullYear();
  if (sMonth === eMonth && sYear === eYear) {
    return `${sMonth}. ${sDay}-${eDay}, ${sYear}`;
  }
  return `${sMonth}. ${sDay} - ${eMonth}. ${eDay}, ${eYear}`;
}

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "ttp")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const report = searchParams.get("report") || "appendix_g";
  const month = searchParams.get("month") || "all";
  const office = searchParams.get("office") || "all";
  const startDate = searchParams.get("startDate") || "";
  const endDate = searchParams.get("endDate") || "";
  const plateFilter = (searchParams.get("plate") || "").trim().toLowerCase();

  const data = await getCoaComplianceReportAction();

  const filteredTrips = (data.tripEntries || []).filter((e) => {
    if (month !== "all" && e.monthKey !== month) return false;
    if (office !== "all" && e.officeCode !== office) return false;
    if (startDate && e.dateIso < startDate) return false;
    if (endDate && e.dateIso > endDate) return false;
    if (plateFilter && e.plateNo.toLowerCase() !== plateFilter) return false;
    return true;
  });

  const periodLabel =
    startDate || endDate
      ? `${startDate || "Start"} to ${endDate || "Present"}`
      : month === "all"
        ? "All Fiscal Periods"
        : data.availableMonths.find((m) => m.value === month)?.label || month;

  const officeFullName =
    office === "all"
      ? "ALL PROVINCIAL OFFICES"
      : data.availableOffices.find((o) => o.code === office)?.name || office;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "PGSO-VTIRMS";
  workbook.created = new Date();

  if (report === "appendix_f") {
    // Group trips by vehicle plateNo
    const byPlate = new Map<string, CoaTripDetailEntry[]>();
    for (const trip of filteredTrips) {
      const list = byPlate.get(trip.plateNo) || [];
      list.push(trip);
      byPlate.set(trip.plateNo, list);
    }

    const usedNames = new Set<string>();
    const entries = Array.from(byPlate.entries()).sort(([a], [b]) => a.localeCompare(b));

    if (entries.length === 0) {
      const ws = workbook.addWorksheet("No Trips Found");
      ws.getCell("A1").value = "No vehicle trips found for the selected period and office filter.";
    }

    for (const [plateNo, trips] of entries) {
      trips.sort((a, b) => a.dateIso.localeCompare(b.dateIso));
      const sheetName = sanitizeSheetName(plateNo, usedNames);
      const ws = workbook.addWorksheet(sheetName, {
        pageSetup: {
          paperSize: 9, // A4
          orientation: "portrait",
          fitToPage: true,
          fitToWidth: 1,
          fitToHeight: 1,
        },
      });

      ws.columns = [
        { width: 20 }, // A: Date
        { width: 24 }, // B: Trip Ticket No. / RIS No.
        { width: 16 }, // C: Distance Travelled (km)
        { width: 16 }, // D: Fuel Consumed (L)
        { width: 13 }, // E: Oil Used (L)
        { width: 13 }, // F: Grease Used
        { width: 26 }, // G: Remarks
      ];

      const uniqueDrivers = Array.from(
        new Set(trips.flatMap((t) => t.driverNames).filter(Boolean))
      );
      const driverLabel = uniqueDrivers.length > 0 ? uniqueDrivers.join(" / ") : "—";
      const sheetOffice =
        office === "all"
          ? trips[0]?.officeName || "PROVINCIAL GENERAL SERVICES OFFICE"
          : officeFullName;

      // Header Block (matching Appendix F)
      ws.mergeCells("A1:G1");
      ws.getCell("A1").value = "Appendix F";
      ws.getCell("A1").alignment = { horizontal: "right" };
      ws.getCell("A1").font = { name: "Calibri", size: 10, italic: true };

      const centerLines = [
        { row: 2, text: "Republic of the Philippines", bold: false, size: 11 },
        { row: 3, text: "Province of Camarines Norte", bold: false, size: 11 },
        { row: 4, text: "DAET", bold: false, size: 11 },
        { row: 5, text: sheetOffice.toUpperCase(), bold: true, size: 11 },
        { row: 7, text: "MONTHLY REPORT OF OFFICIAL TRAVELS", bold: true, size: 12 },
        { row: 8, text: "(To be accomplished for each motor vehicle)", bold: false, size: 10 },
      ];
      for (const line of centerLines) {
        ws.mergeCells(`A${line.row}:G${line.row}`);
        const cell = ws.getCell(`A${line.row}`);
        cell.value = line.text;
        cell.alignment = { horizontal: "center", vertical: "middle" };
        cell.font = { name: "Calibri", size: line.size, bold: line.bold };
      }

      // Metadata rows (Row 10 & 11)
      ws.getCell("A10").value = "Vehicle Plate No.:";
      ws.getCell("A10").font = { name: "Calibri", size: 10, bold: true };
      ws.mergeCells("B10:C10");
      ws.getCell("B10").value = `${plateNo} (${trips[0]?.vehicleLabel || ""})`;
      ws.getCell("B10").font = { name: "Calibri", size: 10, bold: true };

      ws.getCell("E10").value = "Period Covered:";
      ws.getCell("E10").font = { name: "Calibri", size: 10, bold: true };
      ws.mergeCells("F10:G10");
      ws.getCell("F10").value = periodLabel;
      ws.getCell("F10").font = { name: "Calibri", size: 10, bold: true };

      ws.getCell("E11").value = "Driver's Name:";
      ws.getCell("E11").font = { name: "Calibri", size: 10, bold: true };
      ws.mergeCells("F11:G11");
      ws.getCell("F11").value = driverLabel.toUpperCase();
      ws.getCell("F11").font = { name: "Calibri", size: 10, bold: true };
      ws.getCell("F11").alignment = { wrapText: true };

      // Table Header (Rows 13-14)
      ws.mergeCells("A13:A14");
      ws.getCell("A13").value = "DATE";
      ws.mergeCells("B13:B14");
      ws.getCell("B13").value = "Trip Ticket No. /\nRequisition Slip No.";
      ws.getCell("C13").value = "Distance Travelled";
      ws.getCell("C14").value = "(in Kms.)";
      ws.getCell("D13").value = "Fuel Consumed";
      ws.getCell("D14").value = "(in liters)";
      ws.getCell("E13").value = "Oil Used";
      ws.getCell("E14").value = "(in liters)";
      ws.mergeCells("F13:F14");
      ws.getCell("F13").value = "Grease Used";
      ws.mergeCells("G13:G14");
      ws.getCell("G13").value = "REMARKS";

      for (const r of [13, 14]) {
        ws.getRow(r).height = 20;
        for (let c = 1; c <= 7; c++) {
          const cell = ws.getRow(r).getCell(c);
          cell.font = { name: "Calibri", size: 10, bold: true };
          cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
          cell.border = THIN_BORDER;
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFF3F4F6" },
          };
        }
      }

      // Trip rows (minimum 12 rows so printed sheet looks clean & consistent)
      const dataStartRow = 15;
      const totalRows = Math.max(12, trips.length);
      for (let i = 0; i < totalRows; i++) {
        const r = dataStartRow + i;
        const trip = trips[i];
        const row = ws.getRow(r);
        row.height = 19;

        if (trip) {
          row.getCell(1).value = formatTripDateRange(trip.dateIso, trip.returnDateIso);
          row.getCell(2).value = trip.tripTicketRef;
          row.getCell(3).value = trip.distanceKm;
          row.getCell(4).value = trip.litersConsumed;
          row.getCell(5).value = "";
          row.getCell(6).value = "";
          row.getCell(7).value = trip.remarks || "";
        }

        for (let c = 1; c <= 7; c++) {
          const cell = row.getCell(c);
          cell.font = { name: "Calibri", size: 10 };
          cell.border = THIN_BORDER;
          cell.alignment = {
            horizontal: c === 3 || c === 4 ? "right" : c === 7 ? "left" : "center",
            vertical: "middle",
            wrapText: c === 7,
          };
          if (c === 3 && trip) cell.numFmt = "#,##0";
          if (c === 4 && trip) cell.numFmt = "0.0";
        }
      }

      const dataEndRow = dataStartRow + totalRows - 1;
      const totalsRowNum = dataEndRow + 1;
      const totRow = ws.getRow(totalsRowNum);
      totRow.height = 22;
      totRow.getCell(1).value = "Totals:";
      totRow.getCell(3).value = { formula: `SUM(C${dataStartRow}:C${dataEndRow})` };
      totRow.getCell(4).value = { formula: `SUM(D${dataStartRow}:D${dataEndRow})` };
      totRow.getCell(3).numFmt = "#,##0";
      totRow.getCell(4).numFmt = "0.0";

      for (let c = 1; c <= 7; c++) {
        const cell = totRow.getCell(c);
        cell.font = { name: "Calibri", size: 10, bold: true };
        cell.border = THIN_BORDER;
        cell.alignment = {
          horizontal: c === 3 || c === 4 ? "right" : "left",
          vertical: "middle",
        };
      }

      // Certification & Signatures
      const certRow = totalsRowNum + 2;
      ws.mergeCells(`A${certRow}:G${certRow}`);
      ws.getCell(`A${certRow}`).value =
        "I hereby certify to the correctness of the above statement and that the motor vehicle was used on strictly official business only.";
      ws.getCell(`A${certRow}`).font = { name: "Calibri", size: 10, italic: true };
      ws.getCell(`A${certRow}`).alignment = { wrapText: true };
      ws.getRow(certRow).height = 28;

      const sigDriverRow = certRow + 3;
      ws.mergeCells(`E${sigDriverRow}:G${sigDriverRow}`);
      ws.getCell(`E${sigDriverRow}`).value = driverLabel.toUpperCase();
      ws.getCell(`E${sigDriverRow}`).font = { name: "Calibri", size: 10, bold: true };
      ws.getCell(`E${sigDriverRow}`).alignment = { horizontal: "center", wrapText: true };
      ws.getCell(`E${sigDriverRow}`).border = { bottom: { style: "thin" } };

      ws.mergeCells(`E${sigDriverRow + 1}:G${sigDriverRow + 1}`);
      ws.getCell(`E${sigDriverRow + 1}`).value = "Driver(s)";
      ws.getCell(`E${sigDriverRow + 1}`).font = { name: "Calibri", size: 10 };
      ws.getCell(`E${sigDriverRow + 1}`).alignment = { horizontal: "center" };

      const approvedRow = sigDriverRow + 2;
      ws.getCell(`A${approvedRow}`).value = "Approved:";
      ws.getCell(`A${approvedRow}`).font = { name: "Calibri", size: 10 };

      ws.mergeCells(`A${approvedRow + 3}:C${approvedRow + 3}`);
      ws.getCell(`A${approvedRow + 3}`).border = { bottom: { style: "thin" } };
      ws.mergeCells(`A${approvedRow + 4}:C${approvedRow + 4}`);
      ws.getCell(`A${approvedRow + 4}`).value = "Chief of Office / Dept. / Division Chief";
      ws.getCell(`A${approvedRow + 4}`).font = { name: "Calibri", size: 10 };
      ws.getCell(`A${approvedRow + 4}`).alignment = { horizontal: "center" };

      const noteRow = approvedRow + 6;
      ws.mergeCells(`A${noteRow}:G${noteRow + 1}`);
      ws.getCell(`A${noteRow}`).value =
        "Note: This report should be accomplished in triplicate, the original of which supported by the originals of duly accomplished Driver's Record of Travel (Form A) should be submitted, thru the Administrative Officer or his equivalent, to the Auditor concerned. (see Commission on Audit Circular No. 75-6)";
      ws.getCell(`A${noteRow}`).font = { name: "Calibri", size: 9, italic: true };
      ws.getCell(`A${noteRow}`).alignment = { wrapText: true, vertical: "top" };
    }

    const buffer = await workbook.xlsx.writeBuffer();
    const shortPeriod =
      month !== "all"
        ? month
        : startDate || endDate
          ? `${startDate || "start"}_to_${endDate || "now"}`
          : "All";
    const platePart = plateFilter
      ? `-${plateFilter.replace(/[^A-Za-z0-9]+/g, "").toUpperCase()}`
      : "";
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="Vehicle-Travels${platePart}-${shortPeriod}.xlsx"`,
      },
    });
  }

  // Otherwise: Appendix G — Report of Fuel Consumption
  const ws = workbook.addWorksheet("Monthly report Appendix G", {
    pageSetup: {
      paperSize: 9, // A4
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
    },
  });

  ws.columns = [
    { width: 20 }, // A: Type of vehicle
    { width: 14 }, // B: Plate No.
    { width: 11 }, // C: Number of Cylinder
    { width: 13 }, // D: Odometer Beginning
    { width: 13 }, // E: Odometer Ending
    { width: 15 }, // F: Total Distance Travelled (A)
    { width: 14 }, // G: Total Fuel Used (B)
    { width: 14 }, // H: Distance Traveled per liter C=(A/B)
    { width: 13 }, // I: Normal Km/L (D)
    { width: 16 }, // J: Total liters + 10% Allowance E=(A/D)(1.1)
    { width: 12 }, // K: Excess (B-E)
    { width: 28 }, // L: Remarks
  ];

  // Header Block (matching Appendix G)
  ws.mergeCells("A1:L1");
  ws.getCell("A1").value = "Appendix G";
  ws.getCell("A1").alignment = { horizontal: "right" };
  ws.getCell("A1").font = { name: "Calibri", size: 10, italic: true };

  const headerLines = [
    { row: 2, text: "Republic of the Philippines", bold: false, size: 11 },
    { row: 3, text: "Province of Camarines Norte", bold: false, size: 11 },
    { row: 4, text: "Daet", bold: false, size: 11 },
    { row: 6, text: officeFullName, bold: true, size: 12 },
    { row: 7, text: "(Name of Office/Division)", bold: false, size: 10 },
    {
      row: 9,
      text: `REPORT OF FUEL CONSUMPTION FOR THE PERIOD: ${periodLabel.toUpperCase()}`,
      bold: true,
      size: 12,
    },
  ];
  for (const line of headerLines) {
    ws.mergeCells(`A${line.row}:L${line.row}`);
    const cell = ws.getCell(`A${line.row}`);
    cell.value = line.text;
    cell.alignment = { horizontal: "center", vertical: "middle" };
    cell.font = { name: "Calibri", size: line.size, bold: line.bold };
  }

  // Table Headers (Rows 11-12)
  ws.mergeCells("A11:A12");
  ws.getCell("A11").value = "Type of Vehicle";
  ws.mergeCells("B11:B12");
  ws.getCell("B11").value = "Plate No.";
  ws.mergeCells("C11:C12");
  ws.getCell("C11").value = "Number of\nCylinder";
  ws.mergeCells("D11:E11");
  ws.getCell("D11").value = "ODOMETER READING";
  ws.getCell("D12").value = "Beginning";
  ws.getCell("E12").value = "Ending";
  ws.getCell("F11").value = "Total Distance\nTravelled";
  ws.getCell("F12").value = "A";
  ws.getCell("G11").value = "Total Fuel\nUsed (L)";
  ws.getCell("G12").value = "B";
  ws.getCell("H11").value = "Distance Traveled\nper Liter";
  ws.getCell("H12").value = "C = (A ÷ B)";
  ws.getCell("I11").value = "Normal Km.\nper Liter";
  ws.getCell("I12").value = "D";
  ws.getCell("J11").value = "Total Liters Plus\n10% Allowance";
  ws.getCell("J12").value = "E = (A ÷ D) × 1.1";
  ws.getCell("K11").value = "Excess";
  ws.getCell("K12").value = "(B - E)";
  ws.mergeCells("L11:L12");
  ws.getCell("L11").value = "Remarks";

  ws.getRow(11).height = 30;
  ws.getRow(12).height = 20;
  for (const r of [11, 12]) {
    for (let c = 1; c <= 12; c++) {
      const cell = ws.getRow(r).getCell(c);
      cell.font = { name: "Calibri", size: 9.5, bold: true };
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      cell.border = THIN_BORDER;
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF3F4F6" },
      };
    }
  }

  // Aggregate filtered trips by vehicle plate for Appendix G
  const aggMap = new Map<string, CoaFuelLedgerRow>();
  for (const e of filteredTrips) {
    const existing = aggMap.get(e.plateNo);
    if (existing) {
      existing.distanceKm += e.distanceKm;
      existing.litersConsumed = Number((existing.litersConsumed + e.litersConsumed).toFixed(1));
      existing.tripCount += 1;
      if (e.hasOdometerOverride) existing.odometerDamaged = true;
      if (
        e.startingOdometer !== null &&
        (existing.beginningOdometer === null || e.startingOdometer < existing.beginningOdometer)
      ) {
        existing.beginningOdometer = e.startingOdometer;
      }
      if (
        e.endingOdometer !== null &&
        (existing.endingOdometer === null || e.endingOdometer > existing.endingOdometer)
      ) {
        existing.endingOdometer = e.endingOdometer;
      }
      if (e.remarks && !existing.remarks.includes(e.remarks)) {
        existing.remarks = existing.remarks ? `${existing.remarks}; ${e.remarks}` : e.remarks;
      }
    } else {
      const baseLedger = data.fuelLedger.find((f) => f.plateNo === e.plateNo);
      aggMap.set(e.plateNo, {
        id: `G-${e.plateNo}`,
        plateNo: e.plateNo,
        vehicleLabel: e.vehicleLabel,
        vehicleType: e.vehicleType,
        fuelType: e.fuelType,
        officeCode: e.officeCode,
        officeName: e.officeName,
        risRef: e.risRef,
        tripTicketRef: e.tripTicketRef,
        monthKey: e.monthKey,
        monthLabel: e.monthLabel,
        earliestDateIso: e.dateIso,
        latestDateIso: e.dateIso,
        beginningOdometer: e.startingOdometer,
        endingOdometer: e.endingOdometer,
        odometerDamaged: e.hasOdometerOverride,
        normalKmPerLiter: baseLedger?.normalKmPerLiter || 8,
        litersConsumed: e.litersConsumed,
        distanceKm: e.distanceKm,
        tripCount: 1,
        driverNames: [...e.driverNames],
        routeNote: e.routeNote,
        remarks: e.remarks,
      });
    }
  }

  const gRows = Array.from(aggMap.values()).sort((a, b) =>
    a.plateNo.localeCompare(b.plateNo)
  );

  const startRow = 13;
  gRows.forEach((item, idx) => {
    const r = startRow + idx;
    const row = ws.getRow(r);
    row.height = 20;

    const hasNumericOdo =
      !item.odometerDamaged &&
      item.beginningOdometer !== null &&
      item.endingOdometer !== null &&
      item.endingOdometer >= item.beginningOdometer;

    row.getCell(1).value = item.vehicleLabel;
    row.getCell(2).value = item.plateNo;
    row.getCell(3).value = ""; // Number of Cylinder (editable)
    row.getCell(4).value = item.odometerDamaged
      ? "damage"
      : item.beginningOdometer ?? "—";
    row.getCell(5).value = item.odometerDamaged
      ? "damage"
      : item.endingOdometer ?? "—";
    row.getCell(6).value =
      hasNumericOdo &&
      item.endingOdometer! - item.beginningOdometer! === item.distanceKm
        ? { formula: `E${r}-D${r}` }
        : item.distanceKm;
    row.getCell(7).value = item.litersConsumed;
    row.getCell(8).value = { formula: `IF(G${r}>0,F${r}/G${r},0)` };
    row.getCell(9).value = item.normalKmPerLiter;
    row.getCell(10).value = { formula: `IF(I${r}>0,(F${r}/I${r})*1.1,0)` };
    row.getCell(11).value = { formula: `G${r}-J${r}` };
    row.getCell(12).value = item.remarks || (office === "all" ? item.officeCode : "");

    for (let c = 1; c <= 12; c++) {
      const cell = row.getCell(c);
      cell.font = { name: "Calibri", size: 10 };
      cell.border = THIN_BORDER;
      cell.alignment = {
        horizontal:
          c >= 4 && c <= 11 ? "right" : c === 2 || c === 3 ? "center" : "left",
        vertical: "middle",
        wrapText: c === 12,
      };
    }
    row.getCell(6).numFmt = "#,##0";
    row.getCell(7).numFmt = "0.0";
    row.getCell(8).numFmt = "0.00";
    row.getCell(9).numFmt = "0";
    row.getCell(10).numFmt = "0.00";
    row.getCell(11).numFmt = "0.00";
  });

  // Totals row
  const endRow = gRows.length > 0 ? startRow + gRows.length - 1 : startRow;
  const totalRowNum = gRows.length > 0 ? endRow + 1 : startRow + 1;
  const totalRow = ws.getRow(totalRowNum);
  totalRow.height = 22;
  totalRow.getCell(1).value = "TOTAL";
  if (gRows.length > 0) {
    totalRow.getCell(6).value = { formula: `SUM(F${startRow}:F${endRow})` };
    totalRow.getCell(7).value = { formula: `SUM(G${startRow}:G${endRow})` };
    totalRow.getCell(8).value = { formula: `IF(G${totalRowNum}>0,F${totalRowNum}/G${totalRowNum},0)` };
    totalRow.getCell(10).value = { formula: `SUM(J${startRow}:J${endRow})` };
    totalRow.getCell(11).value = { formula: `SUM(K${startRow}:K${endRow})` };
  }
  for (let c = 1; c <= 12; c++) {
    const cell = totalRow.getCell(c);
    cell.font = { name: "Calibri", size: 10, bold: true };
    cell.border = THIN_BORDER;
    cell.alignment = {
      horizontal: c >= 4 && c <= 11 ? "right" : "left",
      vertical: "middle",
    };
  }
  totalRow.getCell(6).numFmt = "#,##0";
  totalRow.getCell(7).numFmt = "0.0";
  totalRow.getCell(8).numFmt = "0.00";
  totalRow.getCell(10).numFmt = "0.00";
  totalRow.getCell(11).numFmt = "0.00";

  // Signatory block
  const sigRow = totalRowNum + 3;
  ws.getCell(`A${sigRow}`).value = "Prepared by:";
  ws.getCell(`A${sigRow}`).font = { name: "Calibri", size: 10 };
  ws.mergeCells(`G${sigRow}:K${sigRow}`);
  ws.getCell(`G${sigRow}`).value = "Verified and Found Correct: (Chief of Office)";
  ws.getCell(`G${sigRow}`).font = { name: "Calibri", size: 10 };

  ws.getCell(`A${sigRow + 3}`).value = "Name:";
  ws.mergeCells(`B${sigRow + 3}:D${sigRow + 3}`);
  ws.getCell(`B${sigRow + 3}`).border = { bottom: { style: "thin" } };
  ws.getCell(`G${sigRow + 3}`).value = "Name:";
  ws.mergeCells(`H${sigRow + 3}:K${sigRow + 3}`);
  ws.getCell(`H${sigRow + 3}`).border = { bottom: { style: "thin" } };

  ws.getCell(`A${sigRow + 4}`).value = "Position:";
  ws.mergeCells(`B${sigRow + 4}:D${sigRow + 4}`);
  ws.getCell(`B${sigRow + 4}`).border = { bottom: { style: "thin" } };
  ws.getCell(`G${sigRow + 4}`).value = "Position:";
  ws.mergeCells(`H${sigRow + 4}:K${sigRow + 4}`);
  ws.getCell(`H${sigRow + 4}`).border = { bottom: { style: "thin" } };

  const buffer = await workbook.xlsx.writeBuffer();
  const shortOffice = office === "all" ? "All" : office.replace(/[^A-Za-z0-9]+/g, "");
  const shortPeriod =
    month !== "all"
      ? month
      : startDate || endDate
        ? `${startDate || "start"}_to_${endDate || "now"}`
        : "All";
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="Fuel-Report-${shortOffice}-${shortPeriod}.xlsx"`,
    },
  });
}
