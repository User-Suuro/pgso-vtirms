import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getTripTicketByNumberAction } from "@/actions/trip-ticket.actions";
import { getGoApprovalsDataAction } from "@/actions/go.actions";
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
  return {
    title: `Print Preview — ${decodeURIComponent(ticketNo).trim()} | PGSO-VTIRMS`,
    description:
      "Governor's Office preview of official Driver's Trip Ticket and COA Appendix 63 Fuel RIS.",
  };
}

export const instant = false;

export default async function GoPrintTicketPage({
  params,
}: {
  params: Promise<{ ticketNo: string }>;
}) {
  await connection();

  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) redirect("/unavailable");

  const session = await getSession();
  if (!session) redirect("/");
  if (session.role !== "go" && session.role !== "admin") redirect("/unauthorized");

  const { ticketNo } = await params;
  const decodedId = decodeURIComponent(ticketNo).trim();
  if (!decodedId) notFound();

  const [record, goData, settings] = await Promise.all([
    getTripTicketByNumberAction(decodedId),
    getGoApprovalsDataAction(),
    getSystemSettingsAction(),
  ]);

  if (!record) notFound();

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

  const availableTickets: PrintableTicketOption[] = goData.items.map((item) => ({
    tripTicketNumber: item.tripTicketNumber || item.identifier,
    plateNo: item.vehicleLabel.split("•")[0]?.trim() || "Pool",
    requestingOffice: item.requestingOffice,
    destination: item.destination,
    status: item.statusLabel,
  }));

  return (
    <PrintDocumentsView
      record={record}
      convoySlides={convoySlides}
      availableTickets={availableTickets}
      fuelPriceDiesel={settings.fuelPriceDiesel || "68.50"}
      fuelPriceGasoline={settings.fuelPriceGasoline || "66.20"}
      issuerName={session.fullName}
      portalMode="go"
    />
  );
}
