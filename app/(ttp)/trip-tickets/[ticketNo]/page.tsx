import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import {
  getTripTicketByNumberAction,
  getCreateTripTicketOptionsAction,
} from "@/actions/trip-ticket.actions";
import { TripTicketDetailsView } from "@/components/trip-tickets/details/trip-ticket-details-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ ticketNo: string }>;
}): Promise<Metadata> {
  const { ticketNo } = await params;
  const decodedId = decodeURIComponent(ticketNo).trim();
  const record = await getTripTicketByNumberAction(decodedId);

  if (!record) {
    return {
      title: "Trip Ticket Not Found | PGSO-VTIRMS",
    };
  }

  return {
    title: `${record.businessIdentifier} Details | PGSO-VTIRMS`,
    description: `Official provincial travel record, mission itinerary, vehicle dispatch, and liquidation audit for ${record.businessIdentifier}.`,
  };
}

export const instant = false;

export default async function TripTicketDetailsPage({
  params,
}: {
  params: Promise<{ ticketNo: string }>;
}) {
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

  const { ticketNo } = await params;
  const decodedId = decodeURIComponent(ticketNo).trim();
  if (!decodedId) {
    notFound();
  }

  const record = await getTripTicketByNumberAction(decodedId);
  if (!record) {
    notFound();
  }

  const { vehicles, drivers } = await getCreateTripTicketOptionsAction();

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <TripTicketDetailsView
        record={record}
        vehicles={vehicles}
        drivers={drivers}
      />
    </main>
  );
}
