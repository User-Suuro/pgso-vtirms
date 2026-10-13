import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import {
  getInsuredVehiclesWithIncidentsAction,
  getActiveDriversAction,
} from "@/actions/incident.actions";
import { FileIncidentBreadcrumb } from "@/components/insurance/incident-reports/file-incident-breadcrumb";
import { FileIncidentHeader } from "@/components/insurance/incident-reports/file-incident-header";
import { FileIncidentForm } from "@/components/insurance/incident-reports/file-incident-form";

export const metadata: Metadata = {
  title: "Filing Incident Report | PGSO-VTIRMS",
  description:
    "File vehicular incident claims, damage evidence, and blotter reports for GSIS insurance repair auditing.",
};

export const instant = false;

export default async function NewIncidentReportPage({
  searchParams,
}: {
  searchParams: Promise<{ vehicleId?: string }>;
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

  const { vehicleId } = await searchParams;
  const initialVehicleId = vehicleId ? Number(vehicleId) : null;

  const [vehicles, drivers] = await Promise.all([
    getInsuredVehiclesWithIncidentsAction(),
    getActiveDriversAction(),
  ]);

  return (
    <div className="space-y-4 sm:space-y-6 max-w-4xl mx-auto pb-12">
      <FileIncidentBreadcrumb />
      <FileIncidentHeader />
      <FileIncidentForm
        vehicles={vehicles}
        drivers={drivers}
        defaultVehicleId={initialVehicleId}
        currentUserName={session.fullName}
      />
    </div>
  );
}
