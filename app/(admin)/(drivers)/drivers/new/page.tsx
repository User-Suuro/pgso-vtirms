import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getOfficesAction } from "@/actions/office.actions";
import { getDriversAction } from "@/actions/driver.actions";
import { getVehiclesAction } from "@/actions/vehicle.actions";
import { CreateDriverForm } from "@/components/admin/drivers/new/create-driver-form";

export const metadata: Metadata = {
  title: "Register Certified Driver | PGSO-VTIRMS",
  description:
    "Register a certified motorpool chauffeur, LTO license details, and provincial department assignment.",
};

export const instant = false;

export default async function NewDriverPage() {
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

  const [offices, drivers, vehicles] = await Promise.all([
    getOfficesAction(),
    getDriversAction(),
    getVehiclesAction(),
  ]);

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
        offices={officeOptions}
        vehicles={vehicleOptions}
        existingDriversCount={drivers.length}
      />
    </main>
  );
}
