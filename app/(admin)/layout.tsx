import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { AppShell } from "@/components/layout/app-shell";

export const instant = false;

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    redirect("/unavailable");
  }

  const session = await getSession();
  if (!session) {
    redirect("/");
  }
  if (session.role === "irp") {
    redirect("/dashboard");
  }
  if (session.role !== "admin" && session.role !== "ttp") {
    redirect("/unauthorized");
  }

  return <AppShell session={session}>{children}</AppShell>;
}
