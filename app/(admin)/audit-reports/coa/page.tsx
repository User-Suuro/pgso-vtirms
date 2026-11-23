import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getCoaComplianceReportAction } from "@/actions/coa-report.actions";
import { CoaComplianceView } from "@/components/admin/audit-reports/coa/coa-compliance-view";

export const metadata: Metadata = {
  title: "COA Fleet Compliance & Operations Reports | PGSO-VTIRMS",
  description:
    "Official COA Circular 75-6 fuel consumption, LTO/GSIS expiry forecasts, office utilization, and driver operational reports.",
};

export const instant = false;

export default async function CoaComplianceReportsPage() {
  await connection();

  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    redirect("/unavailable");
  }

  const session = await getSession();
  if (!session) {
    redirect("/");
  }
  if (session.role !== "admin") {
    redirect("/unauthorized");
  }

  const reportData = await getCoaComplianceReportAction();

  return <CoaComplianceView data={reportData} />;
}
