import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getTripTicketsAction } from "@/actions/trip-ticket.actions";
import { TripTicketsPageView } from "@/components/trip-tickets/trip-tickets-page-view";

export const metadata: Metadata = {
  title: "Trip Tickets Management | PGSO-VTIRMS",
  description:
    "Process walk-in and online trip requests, assign pool vehicles and drivers, authorize fuel releases, and conduct post-trip liquidation audits.",
};

export const instant = false;

export default async function TripTicketsPage() {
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

  const pageData = await getTripTicketsAction();

  return <TripTicketsPageView initialData={pageData} viewerKey={`user-${session.id}`} />;
}
