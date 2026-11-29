import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getVehicleByChassisOrIdAction } from "@/actions/vehicle.actions";
import { VehicleProfilePageView } from "@/components/insurance/vehicles/profile/vehicle-profile-page-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ chassisNo: string }>;
}): Promise<Metadata> {
  const { chassisNo } = await params;
  const decodedChassis = decodeURIComponent(chassisNo).trim();
  const vehicle = await getVehicleByChassisOrIdAction(decodedChassis);

  if (!vehicle) {
    return {
      title: "Vehicle Not Found | PGSO-VTIRMS",
    };
  }

  return {
    title: `${vehicle.plateNo} (${vehicle.chassisNo}) Profile | PGSO-VTIRMS`,
    description: `Fleet specifications, allocation, LTO registration, and GSIS insurance validity records for ${vehicle.plateNo}.`,
  };
}

export const instant = false;

export default async function VehicleProfilePage({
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
  if (session.role !== "irp" && session.role !== "ttp" && session.role !== "admin") {
    redirect("/unauthorized");
  }

  const { chassisNo } = await params;
  const decodedChassis = decodeURIComponent(chassisNo).trim();
  if (!decodedChassis) {
    notFound();
  }

  const vehicle = await getVehicleByChassisOrIdAction(decodedChassis);
  if (!vehicle) {
    notFound();
  }

  return (
    <VehicleProfilePageView
      vehicle={vehicle}
      isReadOnly={session.role !== "irp"}
      canEdit={session.role === "admin" || session.role === "irp"}
      isIrp={session.role === "irp"}
    />
  );
}
