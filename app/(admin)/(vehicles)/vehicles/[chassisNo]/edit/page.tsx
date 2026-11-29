import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getOfficesAction } from "@/actions/office.actions";
import {
  getDistinctBrandsAction,
  getVehicleByChassisOrIdAction,
} from "@/actions/vehicle.actions";
import { AddVehicleBreadcrumb } from "@/components/insurance/vehicles/add-vehicle-breadcrumb";
import { AddVehicleHeader } from "@/components/insurance/vehicles/add-vehicle-header";
import { AddVehicleForm } from "@/components/insurance/vehicles/add-vehicle-form";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ chassisNo: string }>;
}): Promise<Metadata> {
  const { chassisNo } = await params;
  const decodedChassis = decodeURIComponent(chassisNo).trim();
  const vehicle = await getVehicleByChassisOrIdAction(decodedChassis);

  if (!vehicle) {
    return { title: "Edit Vehicle | PGSO-VTIRMS" };
  }

  return {
    title: `Edit ${vehicle.plateNo} (${vehicle.chassisNo}) | PGSO-VTIRMS`,
    description: `Edit fleet specifications, allocation, photos, and compliance records for ${vehicle.plateNo}.`,
  };
}

export const instant = false;

export default async function EditVehiclePage({
  params,
}: {
  params: Promise<{ chassisNo: string }>;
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
  if (session.role !== "admin" && session.role !== "irp") {
    redirect("/unauthorized");
  }

  const { chassisNo } = await params;
  const decodedChassis = decodeURIComponent(chassisNo).trim();
  if (!decodedChassis) {
    notFound();
  }

  const [vehicle, offices, existingBrands] = await Promise.all([
    getVehicleByChassisOrIdAction(decodedChassis),
    getOfficesAction(),
    getDistinctBrandsAction(),
  ]);

  if (!vehicle) {
    notFound();
  }

  if (decodedChassis !== vehicle.chassisNo) {
    redirect(`/vehicles/${encodeURIComponent(vehicle.chassisNo)}/edit`);
  }

  return (
    <div className="space-y-4 sm:space-y-6 max-w-5xl mx-auto">
      <AddVehicleBreadcrumb
        mode="edit"
        plateNo={vehicle.plateNo}
        chassisNo={vehicle.chassisNo}
      />
      <AddVehicleHeader
        mode="edit"
        plateNo={vehicle.plateNo}
        chassisNo={vehicle.chassisNo}
      />
      <AddVehicleForm
        offices={offices}
        existingBrands={existingBrands}
        mode="edit"
        initialVehicle={vehicle}
      />
    </div>
  );
}
