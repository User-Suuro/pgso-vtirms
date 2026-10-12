import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { UserManagementBreadcrumb } from "@/components/users/user-management-breadcrumb";
import { UserProvisioningForm } from "@/components/users/user-provisioning-form";
import { getOfficesAction } from "@/actions/office.actions";

export const instant = false;

export default async function UsersPage() {
  const session = await getSession();
  if (session?.role !== "admin") {
    redirect("/unauthorized");
  }

  const offices = await getOfficesAction();
  const availableOffices = offices.map((o) => o.officeName);

  return (
    <div className="space-y-4 sm:space-y-6">
      <UserManagementBreadcrumb />
      <UserProvisioningForm availableOffices={availableOffices} />
    </div>
  );
}
