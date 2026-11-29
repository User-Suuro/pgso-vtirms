import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getTripTicketByNumberAction } from "@/actions/trip-ticket.actions";
import { getRoDashboardDataAction } from "@/actions/ro.actions";
import { getSystemSettingsAction } from "@/actions/settings.actions";
import { getOfficeShortcut } from "@/lib/format-office";
import { LiquidatePageView } from "@/components/trip-tickets/liquidate/liquidate-page-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ ticketNo: string }>;
}): Promise<Metadata> {
  const { ticketNo } = await params;
  return {
    title: `Post-Trip Liquidation — ${decodeURIComponent(ticketNo).trim()} | PGSO-VTIRMS`,
    description:
      "Official post-trip odometer verification, fuel reconciliation, and driver rating for Requesting Office.",
  };
}

export const instant = false;

export default async function RoLiquidateTicketPage({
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

  const [record, roData, settings] = await Promise.all([
    getTripTicketByNumberAction(decodedId),
    getRoDashboardDataAction(),
    getSystemSettingsAction(),
  ]);

  if (!record) notFound();

  const sameOffice =
    session.role === "admin" ||
    record.requestingOffice.toLowerCase() === roData.officeName.toLowerCase() ||
    getOfficeShortcut(record.requestingOffice).toLowerCase() ===
      roData.officeShort.toLowerCase();

  if (!sameOffice) {
    redirect("/unauthorized");
  }

  if (record.ticketStatus === "liquidated_closed" && record.liquidation) {
    redirect(
      `/ro/requests/${encodeURIComponent(record.tripTicketNumber || record.businessIdentifier)}`
    );
  }

  return (
    <LiquidatePageView
      record={record}
      portalMode="ro"
      fuelPriceDiesel={settings.fuelPriceDiesel || "68.50"}
      fuelPriceGasoline={settings.fuelPriceGasoline || "66.20"}
    />
  );
}
