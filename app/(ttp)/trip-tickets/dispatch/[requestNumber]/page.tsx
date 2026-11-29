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
import { toISODateOnly } from "@/actions/trip-ticket/trip-ticket.helpers";
import { TtpRequestReviewView } from "@/components/trip-tickets/review/ttp-request-review-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ requestNumber: string }>;
}): Promise<Metadata> {
  const { requestNumber } = await params;
  const decodedId = decodeURIComponent(requestNumber).trim();

  return {
    title: `Request Review — ${decodedId} | PGSO-VTIRMS`,
    description: `PGSO verification checklist, pool asset assignment, and sequential RIS issuance for ${decodedId}.`,
  };
}

export const instant = false;

export default async function DispatchTripTicketPage({
  params,
}: {
  params: Promise<{ requestNumber: string }>;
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

  const { requestNumber } = await params;
  const decodedId = decodeURIComponent(requestNumber).trim();
  if (!decodedId) {
    notFound();
  }

  const record = await getTripTicketByNumberAction(decodedId);
  if (!record) {
    notFound();
  }

  const [options, settings] = await Promise.all([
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
      vehicles={options.vehicles}
      drivers={options.drivers}
      nextRisCounter={settings.nextRisCounter ?? 3206}
      fuelPriceDiesel={settings.fuelPriceDiesel || "68.50"}
      fuelPriceGasoline={settings.fuelPriceGasoline || "66.20"}
      todayIso={toISODateOnly(new Date())}
    />
  );
}
