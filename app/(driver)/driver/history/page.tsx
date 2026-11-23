import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { getDriverPortalDataAction } from "@/actions/driver-portal.actions";
import { DriverHistoryView } from "@/components/driver/driver-history-view";

export const metadata: Metadata = {
  title: "My Trip History — Driver Portal | PGSO-VTIRMS",
  description: "Completed and liquidated provincial Trip Tickets assigned to the driver.",
};

export const instant = false;

export default async function DriverHistoryPage() {
  await connection();
  const [session, data] = await Promise.all([
    getSession(),
    getDriverPortalDataAction(),
  ]);

  if (!session || !data) {
    redirect("/unauthorized");
  }

  return <DriverHistoryView initialData={data} userId={session.id} />;
}
