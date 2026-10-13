import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getAuditReportsAction } from "@/actions/audit.actions";
import { AuditReportsView } from "@/components/admin/audit-reports/audit-reports-view";

export const metadata: Metadata = {
  title: "Audit Reports | PGSO-VTIRMS",
  description:
    "System event logs and compliance audit reports for provincial operations.",
};

export const instant = false;

export default async function AuditReportsPage() {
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

  const events = await getAuditReportsAction();

  return <AuditReportsView events={events} />;
}
