"use client";

export interface PrintSummaryMetric {
  label: string;
  value: string;
}

export interface PrintSummarySection {
  heading: string;
  rows: Array<{ label: string; value: string }>;
}

export interface PrintSignatureBlock {
  heading?: string;
  signatoryName?: string;
  roleLabel?: string;
  showDateLine?: boolean;
}

export interface ExportCsvAndPrintOptions {
  filename: string;
  title: string;
  subtitle?: string;
  headers: string[];
  rows: Array<Array<string | number | null | undefined>>;
  metrics?: PrintSummaryMetric[];
  sections?: PrintSummarySection[];
  notes?: string;
  referenceLabel?: string;
  referenceCode?: string;
  orientation?: "portrait" | "landscape";
  autoPrint?: boolean;
  signatureBlock?: PrintSignatureBlock;
}

export interface OpenPrintSummaryOptions {
  title: string;
  subtitle?: string;
  metrics?: PrintSummaryMetric[];
  sections?: PrintSummarySection[];
  notes?: string;
  referenceLabel?: string;
  referenceCode?: string;
  orientation?: "portrait" | "landscape";
  autoPrint?: boolean;
}

export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderAndOpenPrintDocument(html: string): boolean {
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    return false;
  }
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  return true;
}

function buildSectionsHtml(sections: PrintSummarySection[]): string {
  return sections
    .map(
      (sec) => `
      <div class="section-card">
        <div class="section-heading">${escapeHtml(sec.heading)}</div>
        ${sec.rows
          .map(
            (r) => `
          <div class="kv-row">
            <span class="kv-label">${escapeHtml(r.label)}</span>
            <span class="kv-value">${escapeHtml(r.value)}</span>
          </div>`
          )
          .join("")}
      </div>`
    )
    .join("");
}

function buildPrintableHtmlDocument({
  title,
  subtitle,
  metrics = [],
  bodyHtml,
  notes,
  referenceLabel,
  referenceCode,
  orientation = "portrait",
  autoPrint = false,
  csvPayload,
  signatureBlock,
}: {
  title: string;
  subtitle?: string;
  metrics?: PrintSummaryMetric[];
  bodyHtml: string;
  notes?: string;
  referenceLabel?: string;
  referenceCode?: string;
  orientation?: "portrait" | "landscape";
  autoPrint?: boolean;
  csvPayload?: {
    filename: string;
    content: string;
  };
  signatureBlock?: PrintSignatureBlock;
}): string {
  const generatedAt = new Date().toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const metricsHtml =
    metrics.length > 0
      ? `<div class="metrics">${metrics
          .map(
            (m) => `
          <div class="metric-card">
            <div class="metric-label">${escapeHtml(m.label)}</div>
            <div class="metric-value">${escapeHtml(m.value)}</div>
          </div>`
          )
          .join("")}
        </div>`
      : "";

  const notesHtml = notes
    ? `<div class="notes-box">
        <div class="notes-label">Audit Basis &amp; Remarks</div>
        <div class="notes-text">${escapeHtml(notes)}</div>
      </div>`
    : "";

  const refHtml =
    referenceCode || referenceLabel
      ? `<div class="ref-bar">
          <span>${escapeHtml(referenceLabel || "Reference")}</span>
          <strong>${escapeHtml(referenceCode || "")}</strong>
        </div>`
      : "";

  const signatureHtml = signatureBlock
    ? `<div id="signature-spacer" class="signature-spacer" aria-hidden="true"></div>
      <div id="signature-footer-wrap" class="signature-footer-wrap">
        <div class="signature-card">
          <div class="signature-heading">${escapeHtml(
            signatureBlock.heading || "Certified Correct / Confirmed By:"
          )}</div>
          <div class="signature-line">${
            signatureBlock.signatoryName
              ? `<span class="signature-name">${escapeHtml(signatureBlock.signatoryName)}</span>`
              : "&nbsp;"
          }</div>
          <div class="signature-caption">Signature over Printed Name</div>
          <div class="signature-role">${escapeHtml(
            signatureBlock.roleLabel || "PGSO System Administrator / Authorized Signatory"
          )}</div>
          ${
            signatureBlock.showDateLine !== false
              ? `<div class="signature-date">Date Confirmed: ___________________________</div>`
              : ""
          }
        </div>
      </div>`
    : "";

  const signatureAlignScript = signatureBlock
    ? `<script>
        function alignSignatureToPageBottom() {
          var content = document.getElementById("report-main-content");
          var spacer = document.getElementById("signature-spacer");
          var sig = document.getElementById("signature-footer-wrap");
          if (!content || !spacer || !sig) return;

          spacer.style.height = "0px";
          spacer.style.pageBreakBefore = "auto";
          spacer.style.breakBefore = "auto";

          var isLandscape = ${orientation === "landscape" ? "true" : "false"};
          // Safe printable content height per page at 96dpi (Letter/A4 landscape with 10mm margins)
          var pageHeightPx = isLandscape ? 668 : 960;
          var contentHeight = content.getBoundingClientRect().height;
          var sigHeight = sig.getBoundingClientRect().height + 16;

          var usedOnLastPage = contentHeight % pageHeightPx;
          if (usedOnLastPage === 0 && contentHeight > 0) {
            usedOnLastPage = pageHeightPx;
          }

          var remaining = pageHeightPx - usedOnLastPage;
          if (remaining >= sigHeight) {
            spacer.style.height = Math.max(20, Math.floor(remaining - sigHeight)) + "px";
          } else {
            // Move signature block cleanly to a fresh final page and anchor it at the very bottom
            spacer.style.pageBreakBefore = "always";
            spacer.style.breakBefore = "page";
            spacer.style.height = Math.max(20, Math.floor(pageHeightPx - sigHeight)) + "px";
          }
        }
        window.addEventListener("load", function () {
          setTimeout(alignSignatureToPageBottom, 60);
        });
        window.addEventListener("beforeprint", alignSignatureToPageBottom);
        window.addEventListener("resize", alignSignatureToPageBottom);
      </script>`
    : "";

  const safeCsvJson = csvPayload
    ? JSON.stringify(csvPayload).replace(/</g, "\\u003c")
    : "";

  const downloadCsvScript = csvPayload
    ? `<script>
        var __EXPORT_CSV_PAYLOAD__ = ${safeCsvJson};
        function downloadReportCsv() {
          if (!__EXPORT_CSV_PAYLOAD__) return;
          var blob = new Blob([__EXPORT_CSV_PAYLOAD__.content], { type: "text/csv;charset=utf-8;" });
          var url = URL.createObjectURL(blob);
          var link = document.createElement("a");
          link.href = url;
          link.download = __EXPORT_CSV_PAYLOAD__.filename;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        }
      </script>`
    : "";

  const autoPrintScript = autoPrint
    ? `<script>
        window.addEventListener("load", function () {
          setTimeout(function () { window.print(); }, 250);
        });
      </script>`
    : "";

  const sheetMaxWidth = orientation === "landscape" ? "1120px" : "880px";
  const pageSizeRule = orientation === "landscape" ? "landscape" : "portrait";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)} — PGSO VTIRMS</title>
  <style>
    @page { size: ${pageSizeRule}; margin: 10mm 12mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 20px;
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      color: #0f172a;
      background: #f8fafc;
      font-size: 12px;
      line-height: 1.5;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .toolbar {
      max-width: ${sheetMaxWidth};
      margin: 0 auto 14px;
      padding: 10px 14px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
    }
    .toolbar-info { font-size: 12px; color: #475569; font-weight: 500; }
    .toolbar-actions { display: flex; flex-wrap: wrap; gap: 8px; }
    .btn {
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #0f172a;
      padding: 7px 14px;
      border-radius: 7px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn:hover { background: #f8fafc; }
    .btn-primary {
      background: #1b3fa1;
      border-color: #1b3fa1;
      color: #ffffff;
    }
    .btn-primary:hover { background: #163385; }
    .sheet {
      max-width: ${sheetMaxWidth};
      min-height: ${orientation === "landscape" ? "668px" : "960px"};
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 24px 28px;
      display: flex;
      flex-direction: column;
    }
    .report-main-content {
      flex: 0 0 auto;
    }
    .gov-header {
      text-align: center;
      padding-bottom: 12px;
      border-bottom: 2px solid #0f172a;
      margin-bottom: 14px;
    }
    .gov-header .rep { font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: #475569; }
    .gov-header .prov { font-size: 14px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.04em; margin-top: 2px; }
    .gov-header .office { font-size: 11px; font-weight: 700; text-transform: uppercase; color: #1e293b; margin-top: 2px; }
    .title-block {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      margin-bottom: 14px;
    }
    .doc-title { font-size: 15px; font-weight: 800; margin: 0; }
    .doc-subtitle { font-size: 11.5px; color: #475569; margin: 3px 0 0; }
    .doc-meta { font-size: 10.5px; color: #64748b; text-align: right; white-space: nowrap; }
    .metrics {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 10px;
      margin-bottom: 14px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .metric-card {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 8px 12px;
      background: #f8fafc;
    }
    .metric-label { font-size: 9.5px; text-transform: uppercase; font-weight: 700; color: #64748b; }
    .metric-value { font-size: 12.5px; font-weight: 700; color: #0f172a; margin-top: 2px; }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 14px;
      font-size: 10.5px;
    }
    thead {
      display: table-header-group;
    }
    tfoot {
      display: table-footer-group;
    }
    tbody tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 6px 8px;
      text-align: left;
      vertical-align: top;
      word-break: normal;
      overflow-wrap: break-word;
    }
    th {
      background: #f1f5f9;
      font-size: 9.5px;
      text-transform: uppercase;
      font-weight: 700;
      color: #334155;
      line-height: 1.3;
    }
    tbody tr:nth-child(even) { background: #f8fafc; }
    .section-card {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      margin-bottom: 14px;
      overflow: hidden;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .section-heading {
      background: #f1f5f9;
      padding: 7px 12px;
      font-size: 10.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      color: #334155;
      border-bottom: 1px solid #cbd5e1;
    }
    .kv-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      padding: 7px 12px;
      border-bottom: 1px solid #e2e8f0;
    }
    .kv-row:last-child { border-bottom: none; }
    .kv-label { color: #64748b; font-weight: 600; flex-shrink: 0; }
    .kv-value { color: #0f172a; font-weight: 600; text-align: right; word-break: normal; overflow-wrap: break-word; }
    .notes-box {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 10px 12px;
      margin-bottom: 14px;
      background: #ffffff;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .notes-label { font-size: 10px; text-transform: uppercase; font-weight: 700; color: #64748b; margin-bottom: 4px; }
    .notes-text { font-size: 11.5px; color: #0f172a; }
    .ref-bar {
      display: flex;
      justify-content: space-between;
      padding: 8px 12px;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      font-size: 11px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .signature-spacer {
      height: 0;
      flex: 0 0 auto;
    }
    .signature-footer-wrap {
      display: flex;
      justify-content: flex-end;
      padding-top: 16px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .signature-card {
      width: 320px;
      text-align: center;
    }
    .signature-heading {
      font-size: 10.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #334155;
      text-align: left;
      margin-bottom: 34px;
    }
    .signature-line {
      border-bottom: 1.5px solid #0f172a;
      min-height: 20px;
      padding-bottom: 3px;
      font-weight: 700;
      font-size: 12px;
      color: #0f172a;
    }
    .signature-caption {
      font-size: 9.5px;
      color: #64748b;
      margin-top: 4px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .signature-role {
      font-size: 10.5px;
      font-weight: 600;
      color: #1e293b;
      margin-top: 2px;
    }
    .signature-date {
      font-size: 10px;
      color: #475569;
      margin-top: 10px;
      text-align: left;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .toolbar { display: none !important; }
      .sheet {
        border: none;
        border-radius: 0;
        padding: 0;
        margin: 0;
        max-width: none;
        min-height: 0;
        width: 100%;
        display: block;
      }
      table { font-size: 9.5px; }
      th, td { padding: 5px 6px; }
      .signature-footer-wrap {
        padding-top: 8px;
      }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div class="toolbar-info">PGSO-VTIRMS Export Preview &bull; Landscape Print Layout with Sign-Off Block</div>
    <div class="toolbar-actions">
      <button type="button" class="btn btn-primary" onclick="window.print()">Download PDF / Print</button>
      ${csvPayload ? `<button type="button" class="btn" onclick="downloadReportCsv()">Download CSV</button>` : ""}
      <button type="button" class="btn" onclick="window.close()">Close</button>
    </div>
  </div>
  <div class="sheet">
    <div id="report-main-content" class="report-main-content">
      <div class="gov-header">
        <div class="rep">Republic of the Philippines</div>
        <div class="prov">Province of Camarines Norte</div>
        <div class="office">Provincial General Services Office (PGSO-VTIRMS)</div>
      </div>
      <div class="title-block">
        <div>
          <h1 class="doc-title">${escapeHtml(title)}</h1>
          ${subtitle ? `<p class="doc-subtitle">${escapeHtml(subtitle)}</p>` : ""}
        </div>
        <div class="doc-meta">Generated: ${escapeHtml(generatedAt)}</div>
      </div>
      ${metricsHtml}
      ${bodyHtml}
      ${notesHtml}
      ${refHtml}
    </div>
    ${signatureHtml}
  </div>
  ${downloadCsvScript}
  ${signatureAlignScript}
  ${autoPrintScript}
</body>
</html>`;
}

/**
 * Opens a clean preview tab with Download PDF / Print and optional Download CSV buttons
 * instead of forcing an automatic download before the user inspects the preview.
 */
export function exportCsvAndOpenPrintTab(
  options: ExportCsvAndPrintOptions
): { downloaded: boolean; openedPrintTab: boolean } {
  const csvLines = [
    options.headers.map(escapeCsvCell).join(","),
    ...options.rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  const safeFilename = options.filename.endsWith(".csv")
    ? options.filename
    : `${options.filename}.csv`;

  const bodyHtml =
    options.sections && options.sections.length > 0
      ? buildSectionsHtml(options.sections)
      : `
    <table>
      <thead>
        <tr>${options.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr>
      </thead>
      <tbody>
        ${options.rows
          .map(
            (row) =>
              `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`
          )
          .join("")}
      </tbody>
    </table>
  `;

  const html = buildPrintableHtmlDocument({
    title: options.title,
    subtitle: options.subtitle,
    metrics: options.metrics,
    bodyHtml,
    notes: options.notes,
    referenceLabel: options.referenceLabel,
    referenceCode: options.referenceCode,
    orientation: options.orientation ?? "portrait",
    autoPrint: options.autoPrint ?? false,
    signatureBlock: options.signatureBlock,
    csvPayload: {
      filename: safeFilename,
      content: csvLines.join("\n"),
    },
  });

  const openedPrintTab = renderAndOpenPrintDocument(html);
  return { downloaded: false, openedPrintTab };
}

/**
 * Opens a structured summary preview in a new browser tab with Download PDF / Print controls.
 */
export function openPrintSummaryTab(options: OpenPrintSummaryOptions): boolean {
  const html = buildPrintableHtmlDocument({
    title: options.title,
    subtitle: options.subtitle,
    metrics: options.metrics,
    bodyHtml: buildSectionsHtml(options.sections || []),
    notes: options.notes,
    referenceLabel: options.referenceLabel,
    referenceCode: options.referenceCode,
    orientation: options.orientation ?? "portrait",
    autoPrint: options.autoPrint ?? false,
  });

  return renderAndOpenPrintDocument(html);
}

export interface TransmittalVehicleRow {
  plateNo: string;
  engineNo: string;
  chassisNo: string;
  makeModel: string;
  vehicleStatus: string;
  gsisExpiry?: string;
}

export interface OpenTransmittalPrintOptions {
  batchLabel: string;
  targetMethod?: string;
  rows: TransmittalVehicleRow[];
  preparedBy?: string;
  notes?: string;
}

/**
 * Opens an official printable GSIS Quotation Transmittal Form in a new tab
 * listing Plate Number, Engine Number, Chassis Number, Make/Model, and Vehicle Status.
 */
export function openTransmittalPrintTab(options: OpenTransmittalPrintOptions): boolean {
  const tableRowsHtml = options.rows
    .map(
      (row, idx) => `
      <tr>
        <td style="text-align:center; width:36px;">${idx + 1}</td>
        <td style="font-weight:700; font-family:monospace;">${escapeHtml(row.plateNo)}</td>
        <td style="font-family:monospace;">${escapeHtml(row.engineNo)}</td>
        <td style="font-family:monospace;">${escapeHtml(row.chassisNo)}</td>
        <td>${escapeHtml(row.makeModel)}</td>
        <td>${escapeHtml(row.vehicleStatus)}</td>
      </tr>`
    )
    .join("");

  const bodyHtml = `
    <div style="margin-bottom: 12px; font-size: 11px; color: #334155;">
      <strong>To:</strong> Government Service Insurance System (GSIS)<br/>
      <strong>Subject:</strong> Request for Motor Vehicle Insurance Renewal Quotation (${escapeHtml(options.batchLabel)})
    </div>
    <table>
      <thead>
        <tr>
          <th style="text-align:center; width:36px;">#</th>
          <th>Plate Number</th>
          <th>Engine Number</th>
          <th>Chassis Number</th>
          <th>Make / Model</th>
          <th>Vehicle Status</th>
        </tr>
      </thead>
      <tbody>
        ${tableRowsHtml}
      </tbody>
    </table>
    <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:20px; margin-top:28px; padding-top:8px;">
      <div style="border-top:1px solid #475569; padding-top:6px;">
        <div style="font-size:10px; text-transform:uppercase; color:#64748b; font-weight:700;">Prepared By (IRP)</div>
        <div style="font-size:11px; font-weight:700; margin-top:4px;">${escapeHtml(options.preparedBy || "PGSO IRP Personnel")}</div>
      </div>
      <div style="border-top:1px solid #475569; padding-top:6px;">
        <div style="font-size:10px; text-transform:uppercase; color:#64748b; font-weight:700;">Noted By</div>
        <div style="font-size:11px; font-weight:700; margin-top:4px;">PGSO Department Head</div>
      </div>
      <div style="border-top:1px solid #475569; padding-top:6px;">
        <div style="font-size:10px; text-transform:uppercase; color:#64748b; font-weight:700;">Received By (GSIS)</div>
        <div style="font-size:11px; color:#475569; margin-top:4px;">Signature over Printed Name / Date</div>
      </div>
    </div>
  `;

  const csvHeaders = [
    "No.",
    "Plate Number",
    "Engine Number",
    "Chassis Number",
    "Make / Model",
    "Vehicle Status",
  ];
  const csvLines = [
    csvHeaders.map(escapeCsvCell).join(","),
    ...options.rows.map((r, i) =>
      [i + 1, r.plateNo, r.engineNo, r.chassisNo, r.makeModel, r.vehicleStatus]
        .map(escapeCsvCell)
        .join(",")
    ),
  ];

  const html = buildPrintableHtmlDocument({
    title: "GSIS Insurance Quotation Transmittal Form",
    subtitle: `Batch Scope: ${options.batchLabel}${options.targetMethod ? ` • Channel: ${options.targetMethod}` : ""}`,
    metrics: [
      { label: "Total Units Included", value: `${options.rows.length} vehicle${options.rows.length === 1 ? "" : "s"}` },
      { label: "Plate Ending Filter", value: options.batchLabel },
      { label: "Submission Channel", value: options.targetMethod || "Physical / Email" },
    ],
    bodyHtml,
    notes:
      options.notes ||
      "For GSIS insurance billing and quotation computation prior to OBR & Disbursement Voucher processing.",
    referenceLabel: "Document Type",
    referenceCode: "PGSO-IRP GSIS Transmittal",
    orientation: "landscape",
    autoPrint: false,
    csvPayload: {
      filename: `gsis-transmittal-${new Date().toISOString().slice(0, 10)}.csv`,
      content: csvLines.join("\n"),
    },
  });

  return renderAndOpenPrintDocument(html);
}
