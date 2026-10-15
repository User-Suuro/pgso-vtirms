import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getDriverByIdAction } from "@/actions/driver.actions";
import { DriverDetailsView } from "@/components/admin/drivers/details/driver-details-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const data = await getDriverByIdAction(id);
  if (!data?.driver) {
    return { title: "Driver Profile Not Found | PGSO-VTIRMS" };
  }

  return {
    title: `${data.driver.fullName} (${data.driver.employeeId}) Profile | PGSO-VTIRMS`,
    description: `Official PGSO certified chauffeur credentials, LTO professional license records, and weekly timetable for ${data.driver.fullName}.`,
  };
}

export const instant = false;

export default async function DriverDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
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
  if (session.role !== "admin") {
    redirect("/unauthorized");
  }

  const { id } = await params;
  const data = await getDriverByIdAction(id);
  if (!data?.driver) {
    notFound();
  }

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <DriverDetailsView
        driver={data.driver}
        schedule={data.schedule}
        timelineItem={data.timelineItem}
        monthOverview={data.monthOverview}
      />
    </main>
  );
}
