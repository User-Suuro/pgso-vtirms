"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  CheckCircle,
  Clock,
  FileText,
  SpeakerHigh,
  SpeakerSlash,
  Warning,
  X,
} from "@phosphor-icons/react/dist/ssr";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { AppNotificationItem } from "@/types/notification.types";

type NotificationTab = "all" | "unread" | "action";

interface NotificationDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  notifications: AppNotificationItem[];
  readIds: string[];
  onMarkRead: (ids: string[]) => void;
  isSoundEnabled?: boolean;
  onToggleSound?: (enabled: boolean) => void;
}

/**
 * Right-side sliding notification drawer matching Picture 2's anatomy with live role-scoped items.
 */
export function NotificationDrawer({
  open,
  onOpenChange,
  notifications,
  readIds,
  onMarkRead,
  isSoundEnabled = true,
  onToggleSound,
}: NotificationDrawerProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<NotificationTab>("all");

  const readSet = useMemo(() => new Set(readIds), [readIds]);

  const counts = useMemo(() => {
    let unread = 0;
    let action = 0;
    for (const item of notifications) {
      if (!readSet.has(item.id)) unread += 1;
      if (item.requiresAction) action += 1;
    }
    return {
      all: notifications.length,
      unread,
      action,
    };
  }, [notifications, readSet]);

  const visibleItems = useMemo(() => {
    if (activeTab === "unread") {
      return notifications.filter((item) => !readSet.has(item.id));
    }
    if (activeTab === "action") {
      return notifications.filter((item) => item.requiresAction);
    }
    return notifications;
  }, [notifications, activeTab, readSet]);

  const handleMarkAllRead = () => {
    const unreadIds = notifications
      .filter((item) => !readSet.has(item.id))
      .map((item) => item.id);
    if (unreadIds.length > 0) {
      onMarkRead(unreadIds);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="data-[side=right]:w-full data-[side=right]:sm:max-w-xl p-0 gap-0 bg-card border-l border-border flex flex-col"
      >
        <SheetHeader className="px-6 pt-6 pb-4 border-b border-border space-y-4 bg-card shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div>
              <SheetTitle className="text-base sm:text-lg font-bold text-foreground">
                Notifications
              </SheetTitle>
              <SheetDescription className="sr-only">
                Role-scoped pending tasks, compliance alerts, and workflow updates.
              </SheetDescription>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {onToggleSound && (
                <button
                  type="button"
                  onClick={() => onToggleSound(!isSoundEnabled)}
                  title={
                    isSoundEnabled
                      ? "Notification sound is ON (click to mute)"
                      : "Notification sound is muted (click to turn on)"
                  }
                  aria-label={
                    isSoundEnabled
                      ? "Mute notification sound"
                      : "Unmute notification sound"
                  }
                  className={`size-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    isSoundEnabled
                      ? "text-primary bg-primary/10 hover:bg-primary/15"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  }`}
                >
                  {isSoundEnabled ? (
                    <SpeakerHigh className="size-4" />
                  ) : (
                    <SpeakerSlash className="size-4" />
                  )}
                </button>
              )}
              <button
                type="button"
                disabled={counts.unread === 0}
                onClick={handleMarkAllRead}
                className="text-xs font-semibold text-primary hover:underline disabled:text-muted-foreground disabled:no-underline disabled:cursor-default cursor-pointer px-2 py-1 rounded"
              >
                Mark all read
              </button>
              <SheetClose
                aria-label="Close notifications"
                className="size-9 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
              >
                <X className="size-4" />
              </SheetClose>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { key: "all" as const, label: `All (${counts.all})` },
              { key: "unread" as const, label: `Unread (${counts.unread})` },
              { key: "action" as const, label: `Requires Action (${counts.action})` },
            ].map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? "bg-primary text-primary-foreground shadow-2xs"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto divide-y divide-border">
          {visibleItems.length === 0 ? (
            <div className="h-full min-h-72 px-6 py-12 flex flex-col items-center justify-center text-center space-y-3">
              <div className="size-12 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                <Bell className="size-6" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-foreground">
                  You&apos;re all caught up!
                </p>
                <p className="text-xs text-muted-foreground max-w-xs leading-relaxed">
                  {activeTab === "unread"
                    ? "Every notification in this list has been read."
                    : activeTab === "action"
                      ? "There are no pending actions requiring your attention right now."
                      : "No new notifications for your role at the moment."}
                </p>
              </div>
            </div>
          ) : (
            visibleItems.map((item) => {
              const isUnread = !readSet.has(item.id);
              const iconWrapClass =
                item.severity === "critical"
                  ? "bg-rose-500/10 text-rose-600"
                  : item.severity === "warning"
                    ? "bg-amber-500/10 text-amber-600"
                    : item.severity === "success"
                      ? "bg-emerald-500/10 text-emerald-600"
                      : "bg-primary/10 text-primary";

              const SeverityIcon =
                item.severity === "critical"
                  ? Warning
                  : item.severity === "warning"
                    ? Clock
                    : item.severity === "success"
                      ? CheckCircle
                      : FileText;

              const handleSelectItem = () => {
                if (isUnread) onMarkRead([item.id]);
                if (item.href) {
                  onOpenChange(false);
                  router.push(item.href);
                }
              };

              return (
                <div
                  key={item.id}
                  role={item.href ? "button" : undefined}
                  tabIndex={item.href ? 0 : undefined}
                  onClick={handleSelectItem}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleSelectItem();
                    }
                  }}
                  className={`px-6 py-5 sm:py-6 flex items-start gap-4 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${
                    isUnread
                      ? "bg-blue-50/90 dark:bg-primary/15 hover:bg-blue-100/75 dark:hover:bg-primary/20 shadow-[inset_3px_0_0_0_hsl(var(--primary))]"
                      : "bg-card hover:bg-muted/30"
                  }`}
                >
                  <div
                    className={`size-10 rounded-full flex items-center justify-center shrink-0 transition-opacity ${iconWrapClass} ${
                      isUnread ? "" : "opacity-70"
                    }`}
                  >
                    <SeverityIcon className="size-5" />
                  </div>

                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="flex items-center justify-between gap-4">
                      <p
                        className={`text-sm leading-snug truncate min-w-0 ${
                          isUnread
                            ? "font-bold text-foreground"
                            : "font-medium text-muted-foreground"
                        }`}
                      >
                        {item.title}
                      </p>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-xs font-medium whitespace-nowrap ${
                            item.severity === "critical" && isUnread
                              ? "text-rose-600 font-semibold"
                              : "text-muted-foreground"
                          }`}
                        >
                          {item.timeLabel}
                        </span>
                        {item.severity === "critical" ? (
                          <span
                            className="size-2 rounded-full bg-rose-600 shrink-0 animate-pulse"
                            aria-label="Urgent or overdue notification"
                          />
                        ) : isUnread ? (
                          <span
                            className="size-2 rounded-full bg-primary shrink-0"
                            aria-label="Unread notification"
                          />
                        ) : null}
                      </div>
                    </div>

                    <p
                      className={`text-xs sm:text-sm leading-relaxed ${
                        isUnread ? "text-foreground/85" : "text-muted-foreground/80"
                      }`}
                    >
                      {item.message}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
