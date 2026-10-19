"use client";

import { Badge } from "@/components/ui/badge";

export type TripTicketsTab = "pending" | "walkin" | "active" | "liquidation" | "archive";

interface TripTicketsTabBarProps {
  activeTab: TripTicketsTab;
  onTabChange: (tab: TripTicketsTab) => void;
  pendingCount: number;
  walkInCount: number;
  activeCount: number;
  overdueActiveCount?: number;
  liquidationCount: number;
  archiveCount: number;
}

export function TripTicketsTabBar({
  activeTab,
  onTabChange,
  pendingCount,
  walkInCount,
  activeCount,
  overdueActiveCount = 0,
  liquidationCount,
  archiveCount,
}: TripTicketsTabBarProps) {
  const tabs: {
    id: TripTicketsTab;
    label: string;
    count?: number;
    alertCount?: number;
    disabled?: boolean;
    disabledReason?: string;
  }[] = [
    {
      id: "walkin",
      label: "Walk-In Requests",
      count: walkInCount,
    },
    {
      id: "pending",
      label: "In-System Requests (For Approval)",
      count: pendingCount,
      disabled: true,
      disabledReason: "In-system requests disabled: reserved for Department Requesters portal (coming soon).",
    },
    {
      id: "active",
      label: "Active Dispatches on Road",
      count: activeCount,
      alertCount: overdueActiveCount,
    },
    {
      id: "liquidation",
      label: "Liquidation Audits Due",
      count: liquidationCount,
    },
    {
      id: "archive",
      label: "Master Historical Archive",
      count: archiveCount,
    },
  ];

  return (
    <div
      role="tablist"
      aria-label="Trip Ticket Processing Tabs"
      className="flex items-center gap-6 border-b border-border overflow-x-auto no-scrollbar [scrollbar-width:none] [&::-webkit-scrollbar]:hidden text-sm font-semibold"
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        const isDisabled = tab.disabled;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={isActive}
            aria-disabled={isDisabled}
            disabled={isDisabled}
            title={isDisabled ? tab.disabledReason : undefined}
            onClick={() => {
              if (!isDisabled) {
                onTabChange(tab.id);
              }
            }}
            className={`pb-3.5 pt-1 whitespace-nowrap transition-colors relative flex items-center gap-2 rounded-sm ${
              isDisabled
                ? "opacity-40 cursor-not-allowed text-muted-foreground select-none"
                : isActive
                ? "text-primary font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                : "text-muted-foreground hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            }`}
          >
            <span>{tab.label}</span>
            {isDisabled ? (
              <span className="text-[10px] px-1.5 py-0.5 rounded font-normal bg-muted text-muted-foreground border border-border/50">
                Disabled
              </span>
            ) : (
              <>
                {tab.count !== undefined && tab.count > 0 && (
                  <Badge
                    variant={isActive ? "default" : "secondary"}
                    className={`text-xs px-2 py-0 font-bold tabular-nums ${
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {tab.count}
                  </Badge>
                )}
                {tab.alertCount !== undefined && tab.alertCount > 0 && (
                  <Badge
                    variant="destructive"
                    className="text-[10px] px-1.5 py-0 font-bold bg-destructive text-destructive-foreground animate-pulse"
                    title={`${tab.alertCount} active dispatch return date has overlapped current date`}
                  >
                    {tab.alertCount} Overdue
                  </Badge>
                )}
              </>
            )}
            {isActive && !isDisabled && (
              <span
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary rounded-full"
                aria-hidden="true"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
