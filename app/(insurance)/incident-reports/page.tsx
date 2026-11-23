import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";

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
  if (session.role !== "irp") {
    redirect("/unauthorized");
  }

  // Incident Reports are deferred/hidden from active deployment unless commissioned as paid extra scope.
  redirect("/insurance-dashboard");
}
