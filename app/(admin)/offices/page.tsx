import { OfficeBreadcrumb } from "@/components/offices/office-breadcrumb";
import { OfficeManagementView } from "@/components/offices/office-management-view";
import { getOfficesAction } from "@/actions/office.actions";

export const instant = false;

export default async function OfficesPage() {
  const offices = await getOfficesAction();

  return (
    <div className="space-y-4 sm:space-y-6">
      <OfficeBreadcrumb />
      <OfficeManagementView initialOffices={offices} />
    </div>
  );
}
