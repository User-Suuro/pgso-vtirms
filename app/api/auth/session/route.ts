import { NextResponse } from "next/server";
import { deleteSession, getSessionStatus } from "@/lib/auth";

export async function GET() {
  const status = await getSessionStatus();

  if (status.reason === "error") {
    return NextResponse.json(
      { authenticated: true, transientError: true },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  if (!status.user) {
    await deleteSession();
    return NextResponse.json(
      { authenticated: false, reason: status.reason },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  return NextResponse.json(
    {
      authenticated: true,
      userId: status.user.id,
      role: status.user.role,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
