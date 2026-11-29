import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { UserManagementView } from "@/components/admin/users/user-management-view";
import { getOfficesAction } from "@/actions/office.actions";
import { getProvisionedUsersAction } from "@/actions/user.actions";
import { getSystemSettingsAction } from "@/actions/settings.actions";

export const instant = false;

export default async function UsersPage() {
  const session = await getSession();
  if (!session) {
    redirect("/");
  }
  if (session.role !== "admin") {
    redirect("/unauthorized");
  }

  const [offices, users, settings] = await Promise.all([
    getOfficesAction(),
    getProvisionedUsersAction(),
    getSystemSettingsAction(),
  ]);

  const nonDriverUsers = users.filter((u) => u.role !== "driver");

  return (
    <UserManagementView
      users={nonDriverUsers}
      offices={offices}
      initialInactivityThreshold={settings.userInactivityThresholdDays ?? 7}
    />
  );
}
