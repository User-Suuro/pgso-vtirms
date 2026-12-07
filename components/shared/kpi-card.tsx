import Link from "next/link";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CaretRight, NavigationArrow } from "@phosphor-icons/react/dist/ssr";
import type { KpiItem } from "@/types/dashboard.types";

interface KpiCardProps {
  item: KpiItem;
  className?: string;
  isLoading?: boolean;
}

export function KpiCardSkeleton({ className = "" }: { className?: string }) {
  return (
    <Card
      className={`border-border bg-card shadow-2xs flex flex-col justify-start p-4 sm:p-6 ${className}`}
    >
      <CardHeader className="p-0 flex flex-row items-center justify-between pb-2">
        <Skeleton className="h-3.5 w-28" />
        <Skeleton className="size-4 rounded-full" />
      </CardHeader>
      <CardContent className="p-0 space-y-2 pt-1.5">
        <Skeleton className="h-8 w-16" />
        <Skeleton className="h-3 w-36" />
      </CardContent>
    </Card>
  );
}

export function KpiCard({ item, className = "", isLoading = false }: KpiCardProps) {
  if (isLoading) {
    return <KpiCardSkeleton className={className} />;
  }

  const Icon = item.icon || NavigationArrow;

  const isClickable = Boolean(item.href || item.onClick);

  const cardContent = (
    <Card
      className={`border-border bg-card shadow-2xs transition-all duration-150 flex flex-col justify-start p-4 sm:p-6 h-full ${
        item.active ? "border-primary/50 ring-1 ring-primary/15" : ""
      } ${
        isClickable
          ? "hover:border-primary/40 hover:shadow-sm group cursor-pointer"
          : "hover:shadow-xs"
      } ${className}`}
    >
      <CardHeader className="p-0 flex flex-row items-center justify-between gap-2 pb-2">
        <CardTitle className="text-xs font-semibold text-muted-foreground leading-snug">
          {item.label}
        </CardTitle>
        <div className="flex items-center gap-2 shrink-0">
          {item.isAlert && (
            <span
              className="size-2 rounded-full bg-warning inline-block"
              title="Needs attention"
            />
          )}
          {item.hasIconBox ? (
            <div className="size-8 rounded-lg bg-primary/10 text-primary border border-primary/15 flex items-center justify-center shrink-0">
              <Icon className="size-4" />
            </div>
          ) : (
            <Icon
              className={`size-4 ${
                item.isAlert ? "text-warning" : "text-muted-foreground"
              }`}
            />
          )}
        </div>
      </CardHeader>

      <CardContent className="p-0 flex-1 flex flex-col pt-1">
        <div className="text-3xl font-bold tracking-tight text-foreground font-mono tabular-nums">
          {item.value}
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-2 min-w-0">
          <CardDescription className="text-xs text-muted-foreground leading-snug truncate">
            {item.description}
          </CardDescription>
          {isClickable && (
            <CaretRight className="size-3.5 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
          )}
        </div>
      </CardContent>
    </Card>
  );

  if (item.href) {
    return (
      <Link href={item.href} className="block h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-xl">
        {cardContent}
      </Link>
    );
  }

  if (item.onClick) {
    return (
      <button
        type="button"
        onClick={item.onClick}
        className="block w-full h-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-xl"
      >
        {cardContent}
      </button>
    );
  }

  return cardContent;
}
