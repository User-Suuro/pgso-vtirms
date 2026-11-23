import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getRoOicPageDataAction } from "@/actions/ro.actions";
import { RoOicDelegationView } from "@/components/ro/head/ro-oic-delegation-view";

export const metadata: Metadata = {
  title: "Acting OIC & Signature Stamp | PGSO-VTIRMS",
  description:
    "Delegate temporary Office Head signing authority and configure your digital signature stamp.",
};

export const instant = false;

export default async function RoOicPage() {
  await connection();
  const data = await getRoOicPageDataAction();
  if (!data.isPermanentHead) {
    redirect(data.isOfficeHead ? "/ro/approvals" : "/dashboard");
  }

  return <RoOicDelegationView data={data} />;
}
