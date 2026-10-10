import { UserManagementBreadcrumb } from "@/components/users/user-management-breadcrumb";
import { UserProvisioningForm } from "@/components/users/user-provisioning-form";

export default function UsersPage() {
  return (
    <div className="space-y-4 sm:space-y-6">
      <UserManagementBreadcrumb />
      <UserProvisioningForm />
    </div>
  );
}
