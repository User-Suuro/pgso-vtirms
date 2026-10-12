import { NextRequest, NextResponse } from "next/server";
import fs from "fs/promises";
import { getFileRecordById } from "@/lib/file-storage";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const fileId = parseInt(id, 10);

    if (isNaN(fileId) || fileId <= 0) {
      return new NextResponse("Invalid file ID", { status: 400 });
    }

    const { record, absolutePath } = await getFileRecordById(fileId);
    const fileBuffer = await fs.readFile(absolutePath);

    return new NextResponse(fileBuffer, {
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
    console.error("File retrieval error:", message);
    return new NextResponse(message, { status: 404 });
  }
}
