import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { AppShell } from "@/components/layout/app-shell";
import { DriverOfflineRouteProvider } from "@/components/driver/driver-offline-route-provider";

export const instant = false;

export default async function DriverLayout({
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

  if (session.role !== "driver" && !session.isDriver) {
    redirect("/unauthorized");
  }

  return (
    <AppShell session={session}>
      <DriverOfflineRouteProvider userId={session.id}>
        {children}
      </DriverOfflineRouteProvider>
    </AppShell>
  );
}
