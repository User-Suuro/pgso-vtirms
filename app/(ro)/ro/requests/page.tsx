import type { Metadata } from "next";
import { connection } from "next/server";
import { getRoRequestsPageDataAction } from "@/actions/ro.actions";
import { RoMyRequestsView } from "@/components/ro/requests/ro-my-requests-view";

export const metadata: Metadata = {
  title: "My Requests | PGSO-VTIRMS",
  description:
    "View, track, print, liquidate, and cancel trip ticket and fuel requests for your Requesting Office.",
};

export const instant = false;

export default async function RoRequestsPage() {
  await connection();
  const data = await getRoRequestsPageDataAction();

  return <RoMyRequestsView data={data} />;
}
