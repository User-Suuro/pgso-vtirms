import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getVehiclesAction } from "@/actions/vehicle.actions";
import { IrpReportsView } from "@/components/insurance/reports/irp-reports-view";

export const metadata: Metadata = {
  title: "Fleet Compliance Reports | PGSO-VTIRMS",
  description:
    "Printable LTO/GSIS compliance reports, monthly renewal cost estimations, and grounding audit summaries.",
};

export const instant = false;

export default async function IrpReportsPage() {
  await connection();

  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    redirect("/unavailable");
  }

  const session = await getSession();
  if (!session) {
    redirect("/");
  }
  if (session.role !== "irp") {
    redirect("/unauthorized");
  }

  const vehicles = await getVehiclesAction();

  return <IrpReportsView vehicles={vehicles} />;
}
