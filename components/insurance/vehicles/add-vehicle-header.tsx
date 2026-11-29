import Link from "next/link";
import { ArrowLeft, Car } from "@phosphor-icons/react/dist/ssr";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface AddVehicleHeaderProps {
  mode?: "create" | "edit";
  plateNo?: string;
  chassisNo?: string;
}

export function AddVehicleHeader({
  mode = "create",
  plateNo,
  chassisNo,
}: AddVehicleHeaderProps = {}) {
  const isEdit = mode === "edit";
  const backHref = isEdit && chassisNo ? `/vehicles/${encodeURIComponent(chassisNo)}` : "/vehicles";

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border/80">
      <div className="space-y-1">
        <div className="flex items-center gap-2 flex-wrap">
          <Link href={backHref}>
            <Button
              variant="outline"
              size="sm"
              className="size-8 p-0 cursor-pointer"
              aria-label={isEdit ? "Back to vehicle profile" : "Back to vehicle management"}
            >
              <ArrowLeft className="size-4" />
            </Button>
          </Link>
          <div className="flex items-center gap-2">
            <Car className="size-5 text-primary" />
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              {isEdit ? `Edit Vehicle — ${plateNo || ""}` : "Add Vehicle"}
            </h1>
          </div>
          <Badge variant="secondary" className="text-xs font-mono">
            {isEdit ? "Edit Profile & Compliance" : "New Registration"}
          </Badge>
        </div>
        <p className="text-xs sm:text-sm text-muted-foreground pl-10 sm:pl-10">
          {isEdit
            ? "Update vehicle identification, department allocation, operational status, exterior photos, and LTO / GSIS records."
            : "Register a government service vehicle or heavy equipment into the provincial fleet inventory."}
        </p>
      </div>
    </div>
  );
}
