import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getDispatchScheduleAction } from "@/actions/driver.actions";
import { getTripTicketsAction } from "@/actions/trip-ticket.actions";
import { DispatchTimelineView } from "@/components/trip-tickets/dispatch-timeline-view";

export const metadata: Metadata = {
  title: "Dispatch Schedule | PGSO-VTIRMS",
  description:
    "Track hourly assignments of PGSO pool vehicles and provincial drivers from 06:00 AM to 08:00 PM.",
};

export const instant = false;

export default async function DispatchPage() {
  await connection();

  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    redirect("/unavailable");
  }

  const session = await getSession();
  if (!session) {
    redirect("/");
  }
  if (session.role !== "ttp" && session.role !== "admin") {
    redirect("/unauthorized");
  }

  const [scheduleData, tripData] = await Promise.all([
    getDispatchScheduleAction(),
    getTripTicketsAction(),
  ]);

  return <DispatchTimelineView scheduleData={scheduleData} tripData={tripData} />;
}
