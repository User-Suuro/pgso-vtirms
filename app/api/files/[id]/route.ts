import { NextRequest, NextResponse } from "next/server";
import fs from "fs/promises";
import {
  getFileRecordById,
  getFileRecordMeta,
  FileNotFoundOnDiskError,
} from "@/lib/file-storage";
import {
  generateFallbackSvg,
  generateFallbackHtml,
  generateFallbackPdf,
} from "@/lib/file-fallback";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const fileId = parseInt(id, 10);
  const searchParams = request.nextUrl.searchParams;
  const accept = request.headers.get("accept") || "";
  const requestedFormat = searchParams.get("format");
  const forceType = searchParams.get("type");

  if (isNaN(fileId) || fileId <= 0) {
    if (forceType === "image" || (accept.includes("image/") && !accept.includes("text/html"))) {
      const svg = generateFallbackSvg({
        fileId: 0,
        isMissingOnDisk: false,
        error: "Invalid file ID parameter",
      });
      return new NextResponse(svg, {
        status: 200,
        headers: {
          "Content-Type": "image/svg+xml; charset=utf-8",
          "X-File-Missing": "true",
          "Cache-Control": "no-store",
        },
      });
    }

    return new NextResponse(
      generateFallbackHtml({
        fileId: 0,
        isMissingOnDisk: false,
        error: "Invalid file ID parameter",
      }),
      {
        status: 400,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "X-File-Missing": "true",
        },
      }
    );
  }

  try {
    const { record, absolutePath } = await getFileRecordById(fileId);
    const fileBuffer = await fs.readFile(absolutePath);

    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "Content-Type": record.mimeType,
        "Content-Length": String(record.sizeBytes),
        "Content-Disposition": `inline; filename="${encodeURIComponent(
          record.originalFilename
        )}"`,
        "Cache-Control": "public, max-age=86400, immutable",
      },
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "File not found or inaccessible";
    console.warn(`[File Route] File #${fileId} retrieval fallback triggered:`, message);

    // Retrieve database metadata even if the physical file is missing from disk
    let record = null;
    let isMissingOnDisk = false;

    if (error instanceof FileNotFoundOnDiskError) {
      record = error.record;
      isMissingOnDisk = true;
    } else {
      try {
        record = await getFileRecordMeta(fileId);
        isMissingOnDisk = record !== null;
      } catch {
        record = null;
        isMissingOnDisk = false;
      }
    }

    const isImage =
      forceType === "image" ||
      record?.fileType === "images" ||
      (record?.mimeType && record.mimeType.startsWith("image/")) ||
      (!record && accept.includes("image/") && !accept.includes("text/html"));

    // 1. JSON response for programmatic API calls
    if (requestedFormat === "json" || accept.includes("application/json")) {
      return NextResponse.json(
        {
          success: false,
          error: message,
          fileId,
          isMissingOnDisk,
          record: record
            ? {
                id: record.id,
                fileType: record.fileType,
                originalFilename: record.originalFilename,
                mimeType: record.mimeType,
                sizeBytes: record.sizeBytes,
                relativePath: record.relativePath,
                createdAt: record.createdAt,
              }
            : null,
        },
        {
          status: 404,
          headers: {
            "X-File-Missing": "true",
            "X-Record-ID": String(fileId),
          },
        }
      );
    }

    // 2. PDF Fallback Notice if format=pdf or specifically requested by PDF consumer
    if (
      requestedFormat === "pdf" ||
      (accept.includes("application/pdf") && !accept.includes("text/html"))
    ) {
      const pdfBuffer = generateFallbackPdf({
        fileId,
        record,
        isMissingOnDisk,
        error: message,
      });

      return new NextResponse(new Uint8Array(pdfBuffer), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Length": String(pdfBuffer.length),
          "Content-Disposition": `inline; filename="missing-notice-${fileId}.pdf"`,
          "X-File-Missing": "true",
          "X-Record-ID": String(fileId),
          "Cache-Control": "no-store",
        },
      });
    }

    // 3. SVG Placeholder Fallback for images
    if (isImage && requestedFormat !== "html") {
      const svg = generateFallbackSvg({
        fileId,
        record,
        isMissingOnDisk,
        error: message,
      });

      return new NextResponse(svg, {
        status: 200,
        headers: {
          "Content-Type": "image/svg+xml; charset=utf-8",
          "Content-Length": String(Buffer.byteLength(svg, "utf8")),
          "X-File-Missing": "true",
          "X-Record-ID": String(fileId),
          "Cache-Control": "no-store",
        },
      });
    }

    // 4. Official HTML Document Viewer Fallback (for browser navigation or document clicks)
    const html = generateFallbackHtml({
      fileId,
      record,
      isMissingOnDisk,
      error: message,
    });

    return new NextResponse(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "X-File-Missing": "true",
        "X-Record-ID": String(fileId),
        "Cache-Control": "no-store",
      },
    });
  }
}

