import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";

export const metadata: Metadata = {
  title: "Filing Incident Report | PGSO-VTIRMS",
  description:
    "File vehicular incident claims, damage evidence, and blotter reports for GSIS insurance repair auditing.",
};

export const instant = false;

export default async function NewIncidentReportPage() {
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

  // Incident Reports are deferred/hidden from active deployment unless commissioned as paid extra scope.
  redirect("/insurance-dashboard");
}
