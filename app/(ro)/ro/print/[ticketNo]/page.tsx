import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getTripTicketByNumberAction } from "@/actions/trip-ticket.actions";
import { getRoRequestsPageDataAction } from "@/actions/ro.actions";
import { getSystemSettingsAction } from "@/actions/settings.actions";
import { getOfficeShortcut } from "@/lib/format-office";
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
    title: `Print ${decodeURIComponent(ticketNo).trim()} | PGSO-VTIRMS`,
    description:
      "Printable official Driver's Trip Ticket and COA Appendix 63 Fuel RIS for Requesting Office.",
  };
}

export const instant = false;

export default async function RoPrintTicketPage({
  params,
}: {
  params: Promise<{ ticketNo: string }>;
}) {
  await connection();

  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) redirect("/unavailable");

  const session = await getSession();
  if (!session) redirect("/");
  if (session.role !== "ro" && session.role !== "admin") redirect("/unauthorized");

  const { ticketNo } = await params;
  const decodedId = decodeURIComponent(ticketNo).trim();
  if (!decodedId) notFound();

  const [record, roRequestsData, settings] = await Promise.all([
    getTripTicketByNumberAction(decodedId),
    getRoRequestsPageDataAction(),
    getSystemSettingsAction(),
  ]);

  if (!record) notFound();

  const sameOffice =
    session.role === "admin" ||
    record.requestingOffice.toLowerCase() === roRequestsData.officeName.toLowerCase() ||
    getOfficeShortcut(record.requestingOffice).toLowerCase() ===
      roRequestsData.officeShort.toLowerCase();

  if (!sameOffice) {
    redirect("/unauthorized");
  }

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

  const availableTickets: PrintableTicketOption[] = roRequestsData.requests
    .filter((r) => r.filterBucket !== "cancelled")
    .map((r) => ({
      tripTicketNumber: r.tripTicketNumber || r.identifier,
      plateNo: r.vehicleLabel.split("•")[0]?.trim() || "Pool",
      requestingOffice: roRequestsData.officeName,
      destination: r.destination,
      status: r.statusLabel,
    }));

  return (
    <PrintDocumentsView
      record={record}
      convoySlides={convoySlides}
      availableTickets={availableTickets}
      fuelPriceDiesel={settings.fuelPriceDiesel || "68.50"}
      fuelPriceGasoline={settings.fuelPriceGasoline || "66.20"}
      issuerName={session.fullName}
      portalMode="ro"
    />
  );
}
