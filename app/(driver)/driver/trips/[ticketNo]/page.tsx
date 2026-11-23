import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { getDriverPortalDataAction } from "@/actions/driver-portal.actions";
import { DriverTripDetailsView } from "@/components/driver/driver-trip-details-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ ticketNo: string }>;
}): Promise<Metadata> {
  const { ticketNo } = await params;
  return {
    title: `Trip ${decodeURIComponent(ticketNo).trim()} — Driver Portal | PGSO-VTIRMS`,
    description: "Assigned Trip Ticket details, fuel allocation, and passenger manifest.",
  };
}

export const instant = false;

export default async function DriverTripDetailsPage({
  params,
}: {
  params: Promise<{ ticketNo: string }>;
}) {
  await connection();
  const [{ ticketNo }, session, data] = await Promise.all([
    params,
    getSession(),
    getDriverPortalDataAction(),
  ]);

  if (!session || !data) {
    redirect("/unauthorized");
  }

  const decoded = decodeURIComponent(ticketNo).trim().toLowerCase();
  const trip = data.allTrips.find(
    (t) =>
      t.tripTicketNumber.toLowerCase() === decoded ||
      t.requestNumber.toLowerCase() === decoded
  );

  if (!trip) notFound();

  return <DriverTripDetailsView trip={trip} portalData={data} userId={session.id} />;
}
