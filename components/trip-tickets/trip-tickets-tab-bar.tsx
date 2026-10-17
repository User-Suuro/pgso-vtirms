"use client";

import { Badge } from "@/components/ui/badge";

export type TripTicketsTab = "pending" | "walkin" | "active" | "liquidation" | "archive";

interface TripTicketsTabBarProps {
  activeTab: TripTicketsTab;
  onTabChange: (tab: TripTicketsTab) => void;
  pendingCount: number;
  walkInCount: number;
  activeCount: number;
  liquidationCount: number;
  archiveCount: number;
}

export function TripTicketsTabBar({
  activeTab,
  onTabChange,
  pendingCount,
  walkInCount,
  activeCount,
  liquidationCount,
  archiveCount,
}: TripTicketsTabBarProps) {
  const tabs: { id: TripTicketsTab; label: string; count?: number }[] = [
    {
      id: "pending",
      label: "In-System Requests (For Approval)",
      count: pendingCount,
    },
    {
      id: "walkin",
      label: "Walk-In Requests",
      count: walkInCount,
    },
    {
      id: "active",
      label: "Active Dispatches on Road",
      count: activeCount,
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
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onTabChange(tab.id)}
            className={`pb-3.5 pt-1 whitespace-nowrap transition-colors relative flex items-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm ${
              isActive
                ? "text-primary font-bold"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <span>{tab.label}</span>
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
            {isActive && (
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
