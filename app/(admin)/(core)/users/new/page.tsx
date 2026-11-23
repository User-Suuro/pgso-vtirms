import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { UserManagementBreadcrumb } from "@/components/admin/users/user-management-breadcrumb";
import { UserProvisioningForm } from "@/components/admin/users/user-provisioning-form";
import { getOfficesAction } from "@/actions/office.actions";
import { getProvisionedUsersAction } from "@/actions/user.actions";

export const metadata: Metadata = {
  title: "Create New User Account | PGSO-VTIRMS",
  description: "Provision provincial personnel accounts, Capitol office mapping, and role access.",
};

export const instant = false;

export default async function CreateUserPage() {
  const session = await getSession();
  if (!session) {
    redirect("/");
  }
  if (session.role !== "admin") {
    redirect("/unauthorized");
  }

  const [offices, users] = await Promise.all([
    getOfficesAction(),
    getProvisionedUsersAction(),
  ]);

  return (
    <div className="space-y-4 sm:space-y-5">
      <UserManagementBreadcrumb />
      <UserProvisioningForm availableOffices={offices} existingUsers={users} />
    </div>
  );
}
