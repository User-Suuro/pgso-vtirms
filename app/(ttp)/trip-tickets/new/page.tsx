import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getCreateTripTicketOptionsAction } from "@/actions/trip-ticket.actions";
import { CreateTripTicketForm } from "@/components/trip-tickets/new/create-trip-ticket-form";

export const metadata: Metadata = {
  title: "New Trip Ticket & Travel Request | PGSO-VTIRMS",
  description:
    "Encode provincial travel orders, assign motorpool vehicles and drivers, and authorize fuel releases.",
};

export const instant = false;

export default async function NewTripTicketPage() {
  await connection();

  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    redirect("/unavailable");
  }

  const session = await getSession();
  if (!session) {
    redirect("/");
  }
  if (session.role !== "ttp" && session.role !== "admin") {
    redirect("/unauthorized");
  }

  const options = await getCreateTripTicketOptionsAction();

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <CreateTripTicketForm options={options} />
    </main>
  );
}
