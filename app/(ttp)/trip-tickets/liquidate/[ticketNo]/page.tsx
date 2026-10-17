import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getTripTicketByNumberAction } from "@/actions/trip-ticket.actions";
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

  const record = await getTripTicketByNumberAction(decodedId);
  if (!record) {
    notFound();
  }

  // If already liquidated and closed, redirect to the official detail record view
  if (record.ticketStatus === "liquidated_closed" && record.liquidation) {
    redirect(`/trip-tickets/${encodeURIComponent(record.tripTicketNumber || record.businessIdentifier)}`);
  }

  return <LiquidatePageView record={record} />;
}
