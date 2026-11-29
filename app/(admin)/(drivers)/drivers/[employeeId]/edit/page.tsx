import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getDriverByEmployeeIdAction } from "@/actions/driver.actions";
import { getOfficesAction } from "@/actions/office.actions";
import { getVehiclesAction } from "@/actions/vehicle.actions";
import { CreateDriverForm } from "@/components/admin/drivers/new/create-driver-form";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ employeeId: string }>;
}): Promise<Metadata> {
  const { employeeId } = await params;
  const decodedEmployeeId = decodeURIComponent(employeeId);
  const data = await getDriverByEmployeeIdAction(decodedEmployeeId);
  if (!data?.driver) {
    return { title: "Edit Driver Not Found | PGSO-VTIRMS" };
  }

  return {
    title: `Edit ${data.driver.fullName} (${data.driver.employeeId}) | PGSO-VTIRMS`,
    description: `Update personnel records, official rank, and LTO license credentials for ${data.driver.fullName}.`,
  };
}

export const instant = false;

export default async function EditDriverPage({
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
  if (session.role !== "admin") {
    redirect("/unauthorized");
  }

  const { employeeId } = await params;
  const decodedEmployeeId = decodeURIComponent(employeeId);

  const [data, offices, vehicles] = await Promise.all([
    getDriverByEmployeeIdAction(decodedEmployeeId),
    getOfficesAction(),
    getVehiclesAction(),
  ]);

  if (!data?.driver) {
    notFound();
  }

  if (decodedEmployeeId !== data.driver.employeeId) {
    redirect(`/drivers/${encodeURIComponent(data.driver.employeeId)}/edit`);
  }

  const officeOptions = offices.map((o) => ({
    id: o.id,
    officeName: o.officeName,
    shortCode: o.shortCode,
    logoUrl: o.logoUrl,
  }));

  const vehicleOptions = vehicles.map((v) => ({
    id: v.id,
    plateNo: v.plateNo,
    brand: v.brand,
    model: v.model,
    assignedOffice: v.assignedOffice,
  }));

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <CreateDriverForm
        mode="edit"
        initialDriver={data.driver}
        offices={officeOptions}
        vehicles={vehicleOptions}
      />
    </main>
  );
}
