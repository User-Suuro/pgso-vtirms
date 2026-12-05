import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getVehicleByChassisOrIdAction } from "@/actions/vehicle.actions";
import { VehicleProfilePageView } from "@/components/insurance/vehicles/profile/vehicle-profile-page-view";
import type { VehicleTripHistoryItem } from "@/components/insurance/vehicles/profile/vehicle-trip-history-card";
import { db } from "@/db";
import { tripTickets, tripRequests, users, risIssuances } from "@/db/schema";
import { eq, desc } from "drizzle-orm";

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

  const rawTrips = await db
    .select({
      tripTicketId: tripTickets.id,
      tripRequestId: tripTickets.tripRequestId,
      tripTicketNo: tripTickets.tripTicketNumber,
      destination: tripTickets.destination,
      departureDateTime: tripTickets.departureDateTime,
      returnDateTime: tripTickets.returnDateTime,
      status: tripTickets.status,
      requestOfficeName: tripRequests.requestingOffice,
      driverName: users.fullName,
      risNo: risIssuances.risNumber,
      fuelLiters: risIssuances.netIssuedLiters,
    })
    .from(tripTickets)
    .leftJoin(tripRequests, eq(tripTickets.tripRequestId, tripRequests.id))
    .leftJoin(users, eq(tripTickets.driverId, users.id))
    .leftJoin(risIssuances, eq(risIssuances.tripTicketId, tripTickets.id))
    .where(eq(tripTickets.vehicleId, vehicle.id))
    .orderBy(desc(tripTickets.departureDateTime), desc(tripTickets.id))
    .limit(50);

  const fmtDate = (d: Date | null) =>
    d
      ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
      : "—";
  const fmtTime = (d: Date | null) =>
    d
      ? d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true })
      : "";

  const tripHistory: VehicleTripHistoryItem[] = rawTrips.map((row) => ({
    tripTicketId: row.tripTicketId,
    tripRequestId: row.tripRequestId,
    tripTicketNo: row.tripTicketNo,
    risNo: row.risNo,
    destination: row.destination,
    departureDate: fmtDate(row.departureDateTime),
    returnDate: row.returnDateTime ? fmtDate(row.returnDateTime) : null,
    departureTime: fmtTime(row.departureDateTime) || "7:30 AM",
    returnTime: fmtTime(row.returnDateTime) || "5:00 PM",
    startHour: row.departureDateTime ? row.departureDateTime.getHours() : 8,
    endHour: row.returnDateTime ? row.returnDateTime.getHours() : 17,
    driverName: row.driverName || "Assigned Driver",
    officeName: row.requestOfficeName || "",
    fuelLiters: row.fuelLiters ? String(row.fuelLiters) : null,
    status: row.status,
  }));

  return (
    <VehicleProfilePageView
      vehicle={vehicle}
      tripHistory={tripHistory}
      isReadOnly={session.role !== "irp"}
      canEdit={session.role === "admin" || session.role === "irp"}
      isIrp={session.role === "irp"}
    />
  );
}
