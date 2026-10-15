import "server-only";
import { formatBytes } from "./file-storage";
import type { FileRecord } from "@/db/schema";

export interface FallbackOptions {
  fileId: number;
  record?: FileRecord | null;
  error?: string;
  isMissingOnDisk?: boolean;
  token?: string;
}

/**
 * Escapes characters for safe inclusion in XML/SVG.
 */
function escapeXml(unsafe: string): string {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Escapes characters for safe inclusion in PDF text stream.
 */
function escapePdf(unsafe: string): string {
  return unsafe.replace(/[\(\)\\\r\n]/g, " ");
}

/**
 * Generates an SVG placeholder image when an uploaded image is missing on disk or in records.
 * Provides a clean, modern vector fallback that prevents broken image icons in browser UIs.
 */
export function generateFallbackSvg(options: FallbackOptions): string {
  const { fileId, record, isMissingOnDisk = true } = options;
  const filename = escapeXml(record?.originalFilename || `Image #${fileId}`);
  const relativePath = escapeXml(record?.relativePath || "Unknown storage path");
  const headline = isMissingOnDisk
    ? "IMAGE FILE MISSING ON DISK"
    : "IMAGE RECORD NOT FOUND";
  const statusNote = isMissingOnDisk
    ? `Record #${fileId} exists in DB, but physical file is absent on storage`
    : `No database record exists for File ID #${fileId}`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="100%" height="100%">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#090d16" />
      <stop offset="100%" stop-color="#111827" />
    </linearGradient>
    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1f2937" stroke-width="0.8" opacity="0.4" />
    </pattern>
  </defs>

  <!-- Background -->
  <rect width="800" height="600" fill="url(#bg)" />
  <rect width="800" height="600" fill="url(#grid)" />

  <!-- Outer Border -->
  <rect x="20" y="20" width="760" height="560" rx="16" fill="none" stroke="#374151" stroke-width="1.5" />

  <!-- Header Banner -->
  <g transform="translate(40, 55)">
    <text font-family="system-ui, -apple-system, sans-serif" font-size="11" font-weight="700" fill="#94a3b8" letter-spacing="2">
      PROVINCIAL GENERAL SERVICES OFFICE • VTIRMS ARCHIVE
    </text>
  </g>

  <!-- Central Card -->
  <g transform="translate(100, 110)">
    <rect width="600" height="380" rx="16" fill="#1e293b" fill-opacity="0.8" stroke="#334155" stroke-width="1.5" />

    <!-- Icon: Camera with Warning Badge -->
    <g transform="translate(260, 45)">
      <!-- Camera Silhouette -->
      <path d="M25 15 L35 15 L40 22 L65 22 L65 58 L15 58 L15 22 L20 22 Z" fill="#3b82f6" fill-opacity="0.15" stroke="#3b82f6" stroke-width="2.5" stroke-linejoin="round" />
      <circle cx="40" cy="40" r="12" fill="none" stroke="#3b82f6" stroke-width="2.5" />
      <circle cx="40" cy="40" r="4" fill="#3b82f6" />
      <circle cx="55" cy="28" r="2.5" fill="#60a5fa" />
      <!-- Warning Badge Circle -->
      <circle cx="62" cy="18" r="14" fill="#f59e0b" />
      <text x="62" y="23" font-family="system-ui, sans-serif" font-size="15" font-weight="900" fill="#000" text-anchor="middle">!</text>
    </g>

    <!-- Main Headline -->
    <text x="300" y="150" font-family="system-ui, -apple-system, sans-serif" font-size="18" font-weight="800" fill="#f8fafc" text-anchor="middle" letter-spacing="0.5">
      ${headline}
    </text>

    <!-- Filename Subtitle -->
    <text x="300" y="180" font-family="ui-monospace, monospace" font-size="13" font-weight="600" fill="#38bdf8" text-anchor="middle">
      ${filename}
    </text>

    <!-- Status Note -->
    <text x="300" y="210" font-family="system-ui, -apple-system, sans-serif" font-size="12" fill="#94a3b8" text-anchor="middle">
      ${statusNote}
    </text>

    <!-- Metadata Pill -->
    <g transform="translate(75, 235)">
      <rect width="450" height="52" rx="8" fill="#0f172a" stroke="#334155" stroke-width="1" />
      <text x="225" y="24" font-family="ui-monospace, monospace" font-size="11" fill="#cbd5e1" text-anchor="middle">
        Record ID: #${fileId} • Category: ${escapeXml(record?.fileType || "images").toUpperCase()}
      </text>
      <text x="225" y="42" font-family="ui-monospace, monospace" font-size="10" fill="#64748b" text-anchor="middle">
        Path: ${relativePath}
      </text>
    </g>

    <!-- Rule Disclaimer Footer -->
    <text x="300" y="325" font-family="system-ui, -apple-system, sans-serif" font-size="11" fill="#64748b" text-anchor="middle">
      File-Handling Policy: Paths are verified inside FILE_BASE_DIR only. Never guessed.
    </text>
    <text x="300" y="345" font-family="system-ui, -apple-system, sans-serif" font-size="11" font-weight="600" fill="#38bdf8" text-anchor="middle">
      Please re-upload this photo in the Vehicle Record or Renewal view.
    </text>
  </g>

  <!-- Bottom Brand -->
  <g transform="translate(400, 545)">
    <text font-family="system-ui, -apple-system, sans-serif" font-size="11" fill="#475569" text-anchor="middle">
      Republic of the Philippines • Provincial Government of Camarines Norte • PGSO
    </text>
  </g>
</svg>`;
}

/**
 * Generates an official, beautifully styled HTML document viewer fallback
 * when an uploaded document/PDF is missing on storage.
 */
export function generateFallbackHtml(options: FallbackOptions): string {
  const { fileId, record, isMissingOnDisk = true, error } = options;
  const filename = record?.originalFilename || `Document #${fileId}`;
  const relativePath = record?.relativePath || "N/A";
  const sizeFormatted = record ? formatBytes(record.sizeBytes) : "N/A";
  const mimeType = record?.mimeType || "application/octet-stream";
  const fileType = record?.fileType || "documents";
  const sha256 = record?.sha256 || "N/A";
  const createdAt = record?.createdAt
    ? new Date(record.createdAt).toLocaleString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "N/A";

  const errorDetail = error || (isMissingOnDisk
    ? `File missing on disk for record ID: ${fileId} (${relativePath})`
    : `File record ID ${fileId} not found in database.`);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Document Not Found on Storage — PGSO Archive (#${fileId})</title>
  <style>
    :root {
      --bg: #090d16;
      --card-bg: #111827;
      --card-border: #1f2937;
      --text-main: #f8fafc;
      --text-muted: #94a3b8;
      --text-sub: #64748b;
      --primary: #2563eb;
      --primary-hover: #1d4ed8;
      --amber: #f59e0b;
      --amber-bg: rgba(245, 158, 11, 0.1);
      --amber-border: rgba(245, 158, 11, 0.25);
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      background-color: var(--bg);
      color: var(--text-main);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 24px 16px;
      line-height: 1.5;
    }
    .container {
      width: 100%;
      max-width: 720px;
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 20px 40px -15px rgba(0, 0, 0, 0.7);
    }
    .header {
      background: linear-gradient(180deg, rgba(37, 99, 235, 0.08) 0%, rgba(37, 99, 235, 0.02) 100%);
      border-bottom: 1px solid var(--card-border);
      padding: 24px 28px;
      text-align: center;
    }
    .gov-seal {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 1.5px;
      color: #60a5fa;
      text-transform: uppercase;
      margin-bottom: 6px;
    }
    .header h1 {
      font-size: 18px;
      font-weight: 800;
      color: var(--text-main);
      margin-bottom: 4px;
    }
    .header p {
      font-size: 12px;
      color: var(--text-muted);
    }
    .body {
      padding: 28px;
    }
    .alert-banner {
      background: var(--amber-bg);
      border: 1px solid var(--amber-border);
      border-radius: 12px;
      padding: 16px 18px;
      display: flex;
      gap: 14px;
      align-items: flex-start;
      margin-bottom: 24px;
    }
    .alert-icon {
      font-size: 22px;
      line-height: 1;
      flex-shrink: 0;
    }
    .alert-content h2 {
      font-size: 14px;
      font-weight: 700;
      color: #fbbf24;
      margin-bottom: 4px;
    }
    .alert-content p {
      font-size: 12px;
      color: #fde68a;
      line-height: 1.45;
    }
    .meta-card {
      background: rgba(15, 23, 42, 0.7);
      border: 1px solid rgba(51, 65, 85, 0.8);
      border-radius: 12px;
      padding: 18px 20px;
      margin-bottom: 24px;
    }
    .meta-title {
      font-size: 11px;
      font-weight: 700;
      color: var(--text-sub);
      text-transform: uppercase;
      letter-spacing: 1px;
      margin-bottom: 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 12px 20px;
      font-size: 12px;
    }
    @media (max-width: 540px) {
      .meta-grid {
        grid-template-columns: 1fr;
      }
    }
    .meta-item {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .meta-label {
      font-size: 11px;
      color: var(--text-sub);
      font-weight: 500;
    }
    .meta-val {
      font-size: 12px;
      font-weight: 600;
      color: var(--text-main);
      word-break: break-all;
    }
    .meta-mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 11px;
      color: #38bdf8;
    }
    .policy-box {
      background: rgba(30, 41, 59, 0.4);
      border-left: 3px solid #3b82f6;
      border-radius: 0 8px 8px 0;
      padding: 12px 16px;
      font-size: 11.5px;
      color: var(--text-muted);
      margin-bottom: 24px;
    }
    .policy-box strong {
      color: #93c5fd;
    }
    .actions {
      display: flex;
      gap: 10px;
      justify-content: flex-end;
      flex-wrap: wrap;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 16px;
      font-size: 12px;
      font-weight: 600;
      border-radius: 8px;
      cursor: pointer;
      text-decoration: none;
      transition: all 0.15s ease;
      border: 1px solid transparent;
    }
    .btn-secondary {
      background: #1f2937;
      color: #e2e8f0;
      border-color: #374151;
    }
    .btn-secondary:hover {
      background: #374151;
      color: #ffffff;
    }
    .btn-primary {
      background: var(--primary);
      color: #ffffff;
    }
    .btn-primary:hover {
      background: var(--primary-hover);
    }
    .footer-note {
      text-align: center;
      margin-top: 20px;
      font-size: 11px;
      color: var(--text-sub);
    }
    @media print {
      body {
        background: #ffffff;
        color: #000000;
      }
      .container {
        border: 1px solid #000000;
        box-shadow: none;
      }
      .actions, .footer-note {
        display: none;
      }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="gov-seal">Republic of the Philippines • Camarines Norte</div>
      <h1>Provincial General Services Office (PGSO)</h1>
      <p>Vehicle Tracking, Inspection &amp; Renewal Management System — Archive</p>
    </div>

    <div class="body">
      <div class="alert-banner">
        <div class="alert-icon">⚠️</div>
        <div class="alert-content">
          <h2>Uploaded Document File Not Found on Storage</h2>
          <p>
            ${isMissingOnDisk
              ? "A verified database record exists for this uploaded document, but the physical file is currently missing from the local server storage disk."
              : "No record matching this file ID was found in the PGSO fleet management database."}
          </p>
        </div>
      </div>

      <div class="meta-card">
        <div class="meta-title">
          <span>Official Archive Custody Record</span>
          <span class="meta-mono">ID: #${fileId}</span>
        </div>
        <div class="meta-grid">
          <div class="meta-item">
            <span class="meta-label">Original Filename</span>
            <span class="meta-val meta-mono">${filename}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Document Category</span>
            <span class="meta-val">${fileType.toUpperCase()} (${mimeType})</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Expected Size</span>
            <span class="meta-val meta-mono">${sizeFormatted}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Registration Timestamp</span>
            <span class="meta-val">${createdAt}</span>
          </div>
          <div class="meta-item" style="grid-column: 1 / -1;">
            <span class="meta-label">Server Relative Path</span>
            <span class="meta-val meta-mono">${relativePath}</span>
          </div>
          <div class="meta-item" style="grid-column: 1 / -1;">
            <span class="meta-label">SHA-256 Checksum</span>
            <span class="meta-val meta-mono">${sha256}</span>
          </div>
        </div>
      </div>

      <div class="policy-box">
        <strong>Storage Integrity Rule:</strong>
        Per system file handling guidelines (<code>.agents/rules/file-handling.md</code>),
        file paths are resolved strictly inside <code>FILE_BASE_DIR</code> (%LOCALAPPDATA%/pgso-vtirms/files).
        Missing files report the record ID and original metadata; paths are never guessed or searched elsewhere.
      </div>

      <div class="actions">
        <button type="button" class="btn btn-secondary" onclick="window.print()">
          Print Notice
        </button>
        <button type="button" class="btn btn-secondary" id="copyBtn" onclick="copyRecordId()">
          Copy Record ID
        </button>
        <a href="/api/files/${options.token || fileId}?format=pdf" class="btn btn-secondary" target="_blank">
          View PDF Notice
        </a>
        <button type="button" class="btn btn-primary" onclick="handleClose()">
          Close / Return
        </button>
      </div>
    </div>
  </div>

  <div class="footer-note">
    PGSO-VTIRMS Diagnostic Reference: ${errorDetail}
  </div>

  <script>
    function copyRecordId() {
      navigator.clipboard.writeText('${fileId}').then(() => {
        const btn = document.getElementById('copyBtn');
        const orig = btn.innerText;
        btn.innerText = 'Copied ID #${fileId}!';
        setTimeout(() => { btn.innerText = orig; }, 2000);
      });
    }

    function handleClose() {
      if (window.history.length > 1) {
        window.history.back();
      } else {
        window.close();
        setTimeout(() => { window.location.href = '/vehicles'; }, 300);
      }
    }
  </script>
</body>
</html>`;
}

/**
 * Generates a valid single-page PDF containing the official missing document certificate.
 * Strictly compliant with PDF-1.4 standard without external dependencies.
 */
export function generateFallbackPdf(options: FallbackOptions): Buffer {
  const { fileId, record, isMissingOnDisk = true } = options;
  const filename = escapePdf(record?.originalFilename || `Document #${fileId}`);
  const relativePath = escapePdf(record?.relativePath || "N/A");
  const sizeFormatted = record ? formatBytes(record.sizeBytes) : "N/A";
  const dateStr = record?.createdAt
    ? new Date(record.createdAt).toLocaleDateString("en-US")
    : "N/A";

  const lines = [
    "BT",
    "/F1 18 Tf",
    "50 740 Td",
    "(PROVINCE OF CAMARINES NORTE - PGSO VTIRMS) Tj",
    "/F1 13 Tf",
    "0 -28 Td",
    "(DOCUMENT ARCHIVE NOTICE: PHYSICAL FILE INACCESSIBLE) Tj",
    "/F1 10 Tf",
    "0 -24 Td",
    "(---------------------------------------------------------------------------------) Tj",
    "0 -20 Td",
    `(${escapePdf(`Record ID: #${fileId}`)}) Tj`,
    "0 -16 Td",
    `(${escapePdf(`Original Filename: ${filename}`)}) Tj`,
    "0 -16 Td",
    `(${escapePdf(`Document Category: ${(record?.fileType || "documents").toUpperCase()}`)}) Tj`,
    "0 -16 Td",
    `(${escapePdf(`Expected File Size: ${sizeFormatted}`)}) Tj`,
    "0 -16 Td",
    `(${escapePdf(`Registration Date: ${dateStr}`)}) Tj`,
    "0 -16 Td",
    `(${escapePdf(`Storage Relative Path: ${relativePath}`)}) Tj`,
    "0 -24 Td",
    "(---------------------------------------------------------------------------------) Tj",
    "0 -20 Td",
    isMissingOnDisk
      ? "(STATUS: Verified database record exists, but physical file is absent on storage disk.) Tj"
      : "(STATUS: No database record found for this file ID in the fleet database.) Tj",
    "0 -18 Td",
    "(RULE COMPLIANCE: In accordance with file-handling rules (.agents/rules/file-handling.md),) Tj",
    "0 -14 Td",
    "(files resolve strictly under FILE_BASE_DIR. Paths are never guessed or substituted.) Tj",
    "0 -28 Td",
    "(RESOLUTION: Please upload a new scanned document in the VTIRMS fleet portal.) Tj",
    "ET",
  ];

  const content = lines.join("\n");
  const streamLength = Buffer.byteLength(content, "utf8");

  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj",
    `4 0 obj\n<< /Length ${streamLength} >>\nstream\n${content}\nendstream\nendobj`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];

  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj + "\n";
  }

  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (const offset of offsets) {
    pdf += String(offset).padStart(10, "0") + " 00000 n \n";
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n`;
  pdf += `startxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, "utf8");
}
