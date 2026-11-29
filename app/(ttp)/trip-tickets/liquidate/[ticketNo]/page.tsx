import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getTripTicketByNumberAction } from "@/actions/trip-ticket.actions";
import { getSystemSettingsAction } from "@/actions/settings.actions";
import { isSinglePassLiquidation } from "@/lib/trip-liquidation-mode";
import { LiquidatePageView } from "@/components/trip-tickets/liquidate/liquidate-page-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ ticketNo: string }>;
}): Promise<Metadata> {
  const { ticketNo } = await params;
  const decodedId = decodeURIComponent(ticketNo).trim();

  return {
    title: `Post-Trip Liquidation — ${decodedId} | PGSO-VTIRMS`,
    description: `Official post-trip odometer verification, fuel reconciliation, and COA liquidation audit for ${decodedId}.`,
  };
}

export const instant = false;

export default async function LiquidateTripTicketPage({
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

  const [record, settings] = await Promise.all([
    getTripTicketByNumberAction(decodedId),
    getSystemSettingsAction(),
  ]);
  if (!record) {
    notFound();
  }

  // If already liquidated and closed, or not yet marked completed, redirect to detail record view
  if (
    (record.ticketStatus === "liquidated_closed" && record.liquidation) ||
    record.ticketStatus === "scheduled" ||
    record.ticketStatus === "in_transit"
  ) {
    redirect(`/trip-tickets/${encodeURIComponent(record.tripTicketNumber || record.businessIdentifier)}`);
  }

  // Other offices: PGSO audits only after the office's RO submits the initial liquidation
  if (
    session.role === "ttp" &&
    !record.liquidation &&
    !isSinglePassLiquidation(record)
  ) {
    redirect(`/trip-tickets/${encodeURIComponent(record.tripTicketNumber || record.businessIdentifier)}`);
  }

  return (
    <LiquidatePageView
      record={record}
      fuelPriceDiesel={settings.fuelPriceDiesel || "68.50"}
      fuelPriceGasoline={settings.fuelPriceGasoline || "66.20"}
    />
  );
}
