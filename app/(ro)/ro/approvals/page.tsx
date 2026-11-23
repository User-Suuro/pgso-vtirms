import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getRoApprovalsPageDataAction } from "@/actions/ro.actions";
import { RoHeadApprovalsView } from "@/components/ro/head/ro-head-approvals-view";

export const metadata: Metadata = {
  title: "For My Approval | PGSO-VTIRMS",
  description:
    "Department Head endorsement queue for staff-submitted Trip Tickets and Fuel RIS requisitions.",
};

export const instant = false;

export default async function RoApprovalsPage() {
  await connection();
  const data = await getRoApprovalsPageDataAction();
  if (!data.isOfficeHead) {
    redirect("/dashboard");
  }

  return <RoHeadApprovalsView data={data} />;
}
