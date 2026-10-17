import Link from "next/link";
import { CaretRight, House, Car } from "@phosphor-icons/react/dist/ssr";

export function AddVehicleBreadcrumb() {
  return (
    <nav aria-label="Breadcrumb" className="flex items-center text-xs text-muted-foreground">
      <ol className="flex items-center gap-1.5 flex-wrap">
        <li className="flex items-center gap-1.5">
          <Link
            href="/dashboard"
            className="flex items-center gap-1 hover:text-foreground transition-colors"
          >
            <House className="size-3.5" />
            <span>Dashboard</span>
          </Link>
        </li>

        <li className="flex items-center gap-1.5">
          <CaretRight className="size-3.5 text-muted-foreground/50 shrink-0" />
          <Link
            href="/vehicles"
            className="flex items-center gap-1 hover:text-foreground transition-colors"
          >
            <Car className="size-3.5" />
            <span>Vehicle Management</span>
          </Link>
        </li>

        <li className="flex items-center gap-1.5">
          <CaretRight className="size-3.5 text-muted-foreground/50 shrink-0" />
          <span className="font-semibold text-foreground">Add Vehicle</span>
        </li>
      </ol>
    </nav>
  );
}
