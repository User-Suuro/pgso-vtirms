import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import {
  getInsuredVehiclesWithIncidentsAction,
  getIncidentRecordsAction,
  getIncidentKpiStatsAction,
  getActiveDriversAction,
} from "@/actions/incident.actions";
import { IncidentReportsPageView } from "@/components/insurance/incident-reports/incident-reports-page-view";

export const metadata = {
  title: "Incident Reports & Repair Verification | PGSO-VTIRMS",
  description:
    "Verifiable incident documentation, damage evidence filing, and repair liquidation under GSIS insurance cover.",
};

export const instant = false;

export default async function IncidentReportsPage() {
  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    redirect("/unavailable");
  }

  const session = await getSession();
  if (!session) {
    redirect("/");
  }

  const [vehicles, records, stats, drivers] = await Promise.all([
    getInsuredVehiclesWithIncidentsAction(),
    getIncidentRecordsAction(),
    getIncidentKpiStatsAction(),
    getActiveDriversAction(),
  ]);

  return (
    <IncidentReportsPageView
      vehicles={vehicles}
      records={records}
      stats={stats}
      drivers={drivers}
      currentUserName={session.fullName}
    />
  );
}
