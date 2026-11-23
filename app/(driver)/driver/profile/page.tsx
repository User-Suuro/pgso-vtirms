import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { getDriverPortalDataAction } from "@/actions/driver-portal.actions";
import { DriverProfileView } from "@/components/driver/driver-profile-view";

export const metadata: Metadata = {
  title: "My Driver Profile — Driver Portal | PGSO-VTIRMS",
  description: "LTO license details, employment information, and lifetime trip performance.",
};

export const instant = false;

export default async function DriverProfilePage() {
  await connection();
  const [session, data] = await Promise.all([
    getSession(),
    getDriverPortalDataAction(),
  ]);

  if (!session || !data) {
    redirect("/unauthorized");
  }

  return <DriverProfileView initialData={data} userId={session.id} />;
}
