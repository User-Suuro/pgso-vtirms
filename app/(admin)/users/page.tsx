import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { UserManagementBreadcrumb } from "@/components/admin/users/user-management-breadcrumb";
import { UserProvisioningForm } from "@/components/admin/users/user-provisioning-form";
import { getOfficesAction } from "@/actions/office.actions";
import { getProvisionedUsersAction } from "@/actions/user.actions";
import { UserTableSection } from "@/components/admin/users/user-table-section";

export const instant = false;

export default async function UsersPage() {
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
    <div className="space-y-4 sm:space-y-6">
      <UserManagementBreadcrumb />
      <UserProvisioningForm availableOffices={offices} />
      <UserTableSection users={users} />
    </div>
  );
}
