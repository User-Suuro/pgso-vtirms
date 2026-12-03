import { NextResponse } from "next/server";
import { and, eq, gte, inArray, lte } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { getNotificationsForSession } from "@/actions/notification.actions";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ notifications: [] }, { status: 401 });
  }

  try {
    const todayStr = new Date().toISOString().slice(0, 10);
    const [dbUser, activeOicRows] = await Promise.all([
      db
        .select()
        .from(schema.users)
        .where(eq(schema.users.id, session.id))
        .then((r) => r[0] || null),
      session.role === "ro"
        ? db
            .select()
            .from(schema.officeHeadDelegations)
            .where(
              and(
                eq(schema.officeHeadDelegations.oicUserId, session.id),
                inArray(schema.officeHeadDelegations.status, ["active", "scheduled"]),
                lte(schema.officeHeadDelegations.startDate, new Date(todayStr)),
                gte(schema.officeHeadDelegations.endDate, new Date(todayStr))
              )
            )
        : Promise.resolve([]),
    ]);

    const effectiveIsHead =
      session.role === "ro"
        ? Boolean(dbUser?.isOfficeHead || session.isOfficeHead || activeOicRows.length > 0)
        : Boolean(session.isOfficeHead);

    const notifications = await getNotificationsForSession({
      session,
      dbUser,
      isOfficeHead: effectiveIsHead,
    });

    return NextResponse.json({ notifications });
  } catch {
    return NextResponse.json({ notifications: [] }, { status: 500 });
  }
}
