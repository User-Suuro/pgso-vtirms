import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getVehiclesAction } from "@/actions/vehicle.actions";
import { checkDatabaseConnection } from "@/lib/db-health";
import { EventCalendarView } from "@/components/insurance/event-calendar/event-calendar-view";

export const metadata = {
  title: "LTO & GSIS Expiry Schedules | PGSO-VTIRMS",
  description:
    "Read-only fleet LTO registration and GSIS insurance expiration calendar and validity matrix for PGSO Administrators.",
};

export const instant = false;

export default async function AdminExpiryPage() {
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

  const vehicles = await getVehiclesAction();

  return <EventCalendarView vehicles={vehicles} readOnly />;
}
