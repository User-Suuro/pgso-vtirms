import { FormPageSkeleton } from "@/components/shared/page-skeleton";

export default function NewDriverLoading() {
  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <FormPageSkeleton sections={2} />
    </div>
  );
}
