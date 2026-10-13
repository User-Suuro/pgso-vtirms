import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getIncidentRecordByIdAction } from "@/actions/incident.actions";
import { IncidentDetailsPageView } from "@/components/insurance/incident-reports/incident-details-page-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const numId = Number(id);
  if (isNaN(numId)) {
    return { title: "Incident Report Not Found | PGSO-VTIRMS" };
  }

  const record = await getIncidentRecordByIdAction(numId);
  if (!record) {
    return { title: "Incident Report Not Found | PGSO-VTIRMS" };
  }

  return {
    title: `${record.incidentNumber} Claim Details | PGSO-VTIRMS`,
    description: `Incident claim documentation, damage evidence photos, and GSIS/Shop official receipts for ${record.plateNo}.`,
  };
}

export const instant = false;

export default async function IncidentDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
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

  const { id } = await params;
  const numId = Number(id);
  if (isNaN(numId)) {
    notFound();
  }

  const record = await getIncidentRecordByIdAction(numId);
  if (!record) {
    notFound();
  }

  return <IncidentDetailsPageView record={record} />;
}
