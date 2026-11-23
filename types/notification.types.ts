export type NotificationSeverity = "critical" | "warning" | "info" | "success";

export interface AppNotificationItem {
  id: string;
  title: string;
  message: string;
  timeLabel: string;
  severity: NotificationSeverity;
  requiresAction: boolean;
  actionLabel?: string;
  href?: string;
  sortOrderMs?: number;
}
