import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { OfficeBreadcrumb } from "@/components/admin/offices/office-breadcrumb";
import { OfficeManagementView } from "@/components/admin/offices/office-management-view";
import { getOfficesAction } from "@/actions/office.actions";

export const metadata: Metadata = {
  title: "Requester Office Management | PGSO-VTIRMS",
  description: "Directory of registered Provincial Capitol departments and offices authorized to submit vehicle dispatch requests.",
};

export const instant = false;

export default async function OfficesPage() {
  const session = await getSession();
  if (!session) {
    redirect("/");
  }
  if (session.role !== "admin") {
    redirect("/unauthorized");
  }

  const offices = await getOfficesAction();

  return (
    <div className="space-y-4 sm:space-y-6">
      <OfficeBreadcrumb />
      <OfficeManagementView initialOffices={offices} />
    </div>
  );
}
