import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getRoRequestDetailByIdentifierAction } from "@/actions/ro.actions";
import { RoRequestDetailView } from "@/components/ro/requests/ro-request-detail-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ identifier: string }>;
}): Promise<Metadata> {
  const { identifier } = await params;
  return {
    title: `${decodeURIComponent(identifier).trim()} | PGSO-VTIRMS`,
    description:
      "Inspect Travel Order, itinerary, vehicle assignment, and endorsement workflow.",
  };
}

export const instant = false;

export default async function RoRequestDetailPage({
  params,
}: {
  params: Promise<{ identifier: string }>;
}) {
  await connection();
  const { identifier } = await params;
  const data = await getRoRequestDetailByIdentifierAction(identifier);
  if (!data) {
    notFound();
  }

  return <RoRequestDetailView data={data} />;
}
