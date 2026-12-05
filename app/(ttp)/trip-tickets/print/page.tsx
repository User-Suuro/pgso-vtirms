import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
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

export const metadata: Metadata = {
  title: "Print Official Trip Tickets & RIS | PGSO-VTIRMS",
  description:
    "Printable official Driver's Trip Ticket and COA Appendix 63 Requisition and Issue Slip (RIS).",
};

export const instant = false;

export default async function PrintDocumentsIndexPage() {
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

  const [tripData, settings] = await Promise.all([
    getTripTicketsAction(),
    getSystemSettingsAction(),
  ]);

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

  const firstTicketNo = availableTickets[0]?.tripTicketNumber;
  const record = firstTicketNo
    ? await getTripTicketByNumberAction(firstTicketNo)
    : null;

  const convoySlides =
    record && record.convoyUnits && record.convoyUnits.length > 1
      ? (
          await Promise.all(
            record.convoyUnits.map((unit) =>
              unit.identifier === record.businessIdentifier
                ? Promise.resolve(record)
                : getTripTicketByNumberAction(unit.identifier)
            )
          )
        ).filter((item): item is NonNullable<typeof item> => Boolean(item))
      : record
        ? [record]
        : [];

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
