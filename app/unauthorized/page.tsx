import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { checkDatabaseConnection } from "@/lib/db-health";
import { UnauthorizedView } from "@/components/error/unauthorized-view";

export const metadata: Metadata = {
  title: "Access Restricted | PGSO-VTIRMS",
  description: "You do not have permission to access this provincial administrative section.",
};

export const instant = false;

export default async function UnauthorizedPage() {
  await connection();

  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    redirect("/unavailable");
  }

  return (
    <main className="min-h-screen bg-background flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8">
      <UnauthorizedView />
    </main>
  );
}
