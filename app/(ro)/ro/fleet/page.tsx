import type { Metadata } from "next";
import { connection } from "next/server";
import { getRoFleetPageDataAction } from "@/actions/ro.actions";
import { RoMyFleetView } from "@/components/ro/fleet/ro-my-fleet-view";

export const metadata: Metadata = {
  title: "My Fleet | PGSO-VTIRMS",
  description:
    "View your Requesting Office dedicated vehicles, assigned chauffeurs, and dispatch schedules.",
};

export const instant = false;

export default async function RoFleetPage() {
  await connection();
  const data = await getRoFleetPageDataAction();

  return <RoMyFleetView data={data} />;
}
