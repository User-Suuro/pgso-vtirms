import { FormPageSkeleton } from "@/components/shared/page-skeleton";

export default function EditDriverLoading() {
  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <FormPageSkeleton sections={3} />
    </div>
  );
}
