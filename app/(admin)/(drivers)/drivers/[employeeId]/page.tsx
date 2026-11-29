import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getDriverByEmployeeIdAction } from "@/actions/driver.actions";
import { DriverDetailsView } from "@/components/admin/drivers/details/driver-details-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ employeeId: string }>;
}): Promise<Metadata> {
  const { employeeId } = await params;
  const decodedEmployeeId = decodeURIComponent(employeeId);
  const data = await getDriverByEmployeeIdAction(decodedEmployeeId);
  if (!data?.driver) {
    return { title: "Driver Profile Not Found | PGSO-VTIRMS" };
  }

  return {
    title: `${data.driver.fullName} (${data.driver.employeeId}) Profile | PGSO-VTIRMS`,
    description: `Official PGSO certified chauffeur credentials, LTO professional license records, and dispatch schedule for ${data.driver.fullName}.`,
  };
}

export const instant = false;

export default async function DriverDetailsPage({
  params,
}: {
  params: Promise<{ employeeId: string }>;
}) {
  await connection();

  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    redirect("/unavailable");
  }

  const session = await getSession();
  if (!session) {
    redirect("/");
  }
  if (session.role !== "admin" && session.role !== "ttp") {
    redirect("/unauthorized");
  }

  const { employeeId } = await params;
  const decodedEmployeeId = decodeURIComponent(employeeId);
  const data = await getDriverByEmployeeIdAction(decodedEmployeeId);
  if (!data?.driver) {
    notFound();
  }

  // Canonical URL enforcement: If accessed by legacy numeric ID, redirect to canonical employee number URL
  if (decodedEmployeeId !== data.driver.employeeId) {
    redirect(`/drivers/${encodeURIComponent(data.driver.employeeId)}`);
  }

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <DriverDetailsView
        driver={data.driver}
        schedule={data.schedule}
        timelineItem={data.timelineItem}
        monthOverview={data.monthOverview}
        canEdit={session.role === "admin"}
      />
    </main>
  );
}
