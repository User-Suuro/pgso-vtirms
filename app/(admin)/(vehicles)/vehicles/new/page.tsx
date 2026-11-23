import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getOfficesAction } from "@/actions/office.actions";
import { getDistinctBrandsAction } from "@/actions/vehicle.actions";
import { AddVehicleBreadcrumb } from "@/components/insurance/vehicles/add-vehicle-breadcrumb";
import { AddVehicleHeader } from "@/components/insurance/vehicles/add-vehicle-header";
import { AddVehicleForm } from "@/components/insurance/vehicles/add-vehicle-form";

export const metadata: Metadata = {
  title: "Add Vehicle | PGSO-VTIRMS",
  description: "Register a new government service vehicle or heavy equipment unit into the provincial fleet inventory.",
};

export const instant = false;

export default async function NewVehiclePage() {
  await connection();

  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    redirect("/unavailable");
  }

  const session = await getSession();
  if (!session) {
    redirect("/");
  }
  if (session.role !== "irp" && session.role !== "admin") {
    redirect("/unauthorized");
  }

  const [offices, existingBrands] = await Promise.all([
    getOfficesAction(),
    getDistinctBrandsAction(),
  ]);

  return (
    <div className="space-y-4 sm:space-y-6 max-w-5xl mx-auto">
      <AddVehicleBreadcrumb />
      <AddVehicleHeader />
      <AddVehicleForm offices={offices} existingBrands={existingBrands} />
    </div>
  );
}
