import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs/promises";
import { getSession } from "@/lib/auth";
import { resolveSafeBackupPath } from "@/lib/database-backup";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const filename = request.nextUrl.searchParams.get("file") || "";
  const safePath = resolveSafeBackupPath(filename);
  if (!safePath) {
    return NextResponse.json({ error: "Invalid backup filename" }, { status: 400 });
  }

  try {
    const buffer = await fs.readFile(safePath);
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/sql; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Backup file not found" }, { status: 404 });
  }
}
