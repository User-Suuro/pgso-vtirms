import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import {
  getVehicleByChassisOrIdAction,
  getVehiclesAction,
} from "@/actions/vehicle.actions";
import { getSystemSettingsAction } from "@/actions/settings.actions";
import { VehicleRenewalView } from "@/components/insurance/vehicles/renewal/vehicle-renewal-view";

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
    title: `Document Renewal — ${vehicle.plateNo} (${vehicle.chassisNo}) | PGSO-VTIRMS`,
    description: `Process LTO registration or GSIS insurance document renewal for ${vehicle.plateNo}.`,
  };
}

export const instant = false;

export default async function VehicleRenewalPage({
  params,
  searchParams,
}: {
  params: Promise<{ chassisNo: string }>;
  searchParams?: Promise<{ type?: string }>;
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
  if (session.role !== "irp") {
    redirect("/unauthorized");
  }

  const { chassisNo } = await params;
  const decodedChassis = decodeURIComponent(chassisNo).trim();
  if (!decodedChassis) {
    notFound();
  }

  const resolvedSearchParams = searchParams ? await searchParams : {};
  const requestedType =
    resolvedSearchParams.type === "gsis"
      ? "gsis"
      : resolvedSearchParams.type === "lto"
      ? "lto"
      : undefined;

  const vehicle = await getVehicleByChassisOrIdAction(decodedChassis);
  if (!vehicle) {
    notFound();
  }

  const [allVehicles, settings] = await Promise.all([
    getVehiclesAction(),
    getSystemSettingsAction(),
  ]);

  return (
    <VehicleRenewalView
      vehicle={vehicle}
      allVehicles={allVehicles}
      renewalWindowMonths={settings.renewalWindowMonths}
      initialType={requestedType}
    />
  );
}

