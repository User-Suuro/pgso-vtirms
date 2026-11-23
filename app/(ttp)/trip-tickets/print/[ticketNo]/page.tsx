import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import {
  getTripTicketsAction,
  getTripTicketByNumberAction,
} from "@/actions/trip-ticket.actions";
import { getSystemSettingsAction } from "@/actions/settings.actions";
import {
  PrintDocumentsView,
  type PrintableTicketOption,
} from "@/components/trip-tickets/print/print-documents-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ ticketNo: string }>;
}): Promise<Metadata> {
  const { ticketNo } = await params;
  const decodedId = decodeURIComponent(ticketNo).trim();

  return {
    title: `Print ${decodedId} — Trip Ticket & RIS | PGSO-VTIRMS`,
    description: `Printable official Driver's Trip Ticket and COA Appendix 63 Fuel RIS for ${decodedId}.`,
  };
}

export const instant = false;

export default async function PrintTicketByNumberPage({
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

  const [record, tripData, settings] = await Promise.all([
    getTripTicketByNumberAction(decodedId),
    getTripTicketsAction(),
    getSystemSettingsAction(),
  ]);

  if (!record) {
    notFound();
  }

  const availableTickets: PrintableTicketOption[] = [
    ...tripData.activeDispatches.map((d) => ({
      tripTicketNumber: d.tripTicketNumber,
      plateNo: d.plateNo,
      requestingOffice: d.requestingOffice,
      destination: d.destination,
      status: d.status,
    })),
    ...tripData.liquidationDues.map((l) => ({
      tripTicketNumber: l.tripTicketNumber,
      plateNo: l.plateNo,
      requestingOffice: l.requestingOffice,
      destination: l.destination,
      status: l.status,
    })),
    ...tripData.masterArchives.map((a) => ({
      tripTicketNumber: a.tripTicketNumber,
      plateNo: a.plateNo,
      requestingOffice: a.requestingOffice,
      destination: a.destination,
      status: a.status,
    })),
  ];

  const convoySlides =
    record.convoyUnits && record.convoyUnits.length > 1
      ? (
          await Promise.all(
            record.convoyUnits.map((unit) =>
              unit.identifier === record.businessIdentifier
                ? Promise.resolve(record)
                : getTripTicketByNumberAction(unit.identifier)
            )
          )
        ).filter((item): item is NonNullable<typeof item> => Boolean(item))
      : [record];

  return (
    <PrintDocumentsView
      record={record}
      convoySlides={convoySlides}
      availableTickets={availableTickets}
      fuelPriceDiesel={settings.fuelPriceDiesel || "68.50"}
      fuelPriceGasoline={settings.fuelPriceGasoline || "66.20"}
      issuerName={session.fullName}
    />
  );
}
