import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getVehiclesAction } from "@/actions/vehicle.actions";
import { checkDatabaseConnection } from "@/lib/db-health";
import { EventCalendarView } from "@/components/insurance/event-calendar/event-calendar-view";

export const metadata = {
  title: "Registration & Insurance Schedules | PGSO-VTIRMS",
  description:
    "LTO annual renewal cycle matrix, GSIS vehicle policy tracking, and fleet expiration event calendar.",
};

export const instant = false;

export default async function EventCalendarPage() {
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

  const vehicles = await getVehiclesAction();

  return <EventCalendarView vehicles={vehicles} />;
}
