import type { Metadata } from "next";
import { connection } from "next/server";
import {
  getRoNewRequestOptionsAction,
  getRoRequestEditPayloadAction,
} from "@/actions/ro.actions";
import { RoNewRequestWizard } from "@/components/ro/new-request/ro-new-request-wizard";

export const metadata: Metadata = {
  title: "New Trip Ticket Request | PGSO-VTIRMS",
  description:
    "Encode Travel Order, configure Driver's Trip Ticket, requisition fuel (RIS), and submit for dispatch.",
};

export const instant = false;

export default async function RoNewRequestPage({
  searchParams,
}: {
  searchParams: Promise<{ to?: string; vehicleId?: string; edit?: string }>;
}) {
  await connection();
  const params = await searchParams;
  const [options, editPayload] = await Promise.all([
    getRoNewRequestOptionsAction(),
    params.edit?.trim()
      ? getRoRequestEditPayloadAction(params.edit.trim())
      : Promise.resolve(null),
  ]);
  const parsedVehId = params.vehicleId ? Number(params.vehicleId) : NaN;
  const initialVehicleId =
    Number.isFinite(parsedVehId) && parsedVehId > 0 ? parsedVehId : undefined;
  const renderKey = `${params.edit?.trim() || ""}:${params.to?.trim() || ""}:${initialVehicleId || ""}:${crypto.randomUUID()}`;

  return (
    <RoNewRequestWizard
      key={renderKey}
      options={options}
      initialTravelOrderNo={params.to?.trim() || undefined}
      initialVehicleId={initialVehicleId}
      editPayload={editPayload}
    />
  );
}
