import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import {
  getTripTicketByNumberAction,
  getCreateTripTicketOptionsAction,
} from "@/actions/trip-ticket.actions";
import { getSystemSettingsAction } from "@/actions/settings.actions";
import { TtpRequestReviewView } from "@/components/trip-tickets/review/ttp-request-review-view";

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

  const [{ vehicles, drivers }, settings] = await Promise.all([
    getCreateTripTicketOptionsAction({
      departureDate: record.departureDate,
      returnDate: record.returnDate,
      travelOrderNo: record.travelOrderNo,
      excludeRequestId: record.tripRequestId ?? undefined,
      currentVehicleId: record.vehicle?.id ?? null,
      currentDriverId: record.driver?.id ?? null,
    }),
    getSystemSettingsAction(),
  ]);

  return (
    <TtpRequestReviewView
      record={record}
      vehicles={vehicles}
      drivers={drivers}
      nextRisCounter={settings.nextRisCounter ?? 3206}
      fuelPriceDiesel={settings.fuelPriceDiesel || "68.50"}
      fuelPriceGasoline={settings.fuelPriceGasoline || "66.20"}
    />
  );
}
