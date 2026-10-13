import { redirect } from "next/navigation";
import { getVehiclesAction } from "@/actions/vehicle.actions";
import { checkDatabaseConnection } from "@/lib/db-health";
import { EventCalendarView } from "@/components/event-calendar/event-calendar-view";

export const metadata = {
  title: "Registration & Insurance Schedules | PGSO-VTIRMS",
  description:
    "LTO annual renewal cycle matrix, GSIS vehicle policy tracking, and fleet expiration event calendar.",
};

export default async function EventCalendarPage() {
  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    redirect("/unavailable");
  }

  const vehicles = await getVehiclesAction();

  return <EventCalendarView vehicles={vehicles} />;
}
