import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getRequestForDispatchAction } from "@/actions/trip-ticket.actions";
import { DispatchPageView } from "@/components/trip-tickets/dispatch/dispatch-page-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ requestNumber: string }>;
}): Promise<Metadata> {
  const { requestNumber } = await params;
  const decodedId = decodeURIComponent(requestNumber).trim();

  return {
    title: `Dispatch & Number — ${decodedId} | PGSO-VTIRMS`,
    description: `Official trip ticket issuance, pool asset assignment, and fuel authorization for request ${decodedId}.`,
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

  const data = await getRequestForDispatchAction(decodedId);
  if (!data || !data.request) {
    notFound();
  }

  // If already dispatched or liquidated, redirect to trip ticket details
  if (data.request.status === "dispatched" || data.request.status === "completed" || data.request.status === "liquidated") {
    redirect(`/trip-tickets/${encodeURIComponent(data.request.requestNumber)}`);
  }

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <DispatchPageView
        request={data.request}
        vehicles={data.availableVehicles}
        drivers={data.availableDrivers}
      />
    </main>
  );
}
