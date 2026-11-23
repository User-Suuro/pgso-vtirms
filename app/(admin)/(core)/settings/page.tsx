import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getSystemSettingsAction } from "@/actions/settings.actions";
import { SettingsView } from "@/components/admin/settings/settings-view";

export const metadata: Metadata = {
  title: "System Settings | PGSO-VTIRMS",
  description: "Configure provincial vehicle compliance thresholds and operational settings.",
};

export const instant = false;

export default async function SettingsPage() {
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

  const settings = await getSystemSettingsAction();

  return <SettingsView initialSettings={settings} />;
}
