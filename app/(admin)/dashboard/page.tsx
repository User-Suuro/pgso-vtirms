import { ExecutiveHeader } from "@/components/dashboard/executive-header";
import { KpiGrid } from "@/components/dashboard/kpi-grid";
import { DispatchesTable } from "@/components/dashboard/dispatches-table";

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <ExecutiveHeader />
      <KpiGrid />
      <DispatchesTable />
    </div>
  );
}
