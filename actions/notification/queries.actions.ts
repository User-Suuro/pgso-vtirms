import type * as schema from "@/db/schema";
import type { AuthSessionUser } from "@/lib/auth";
import type { AppNotificationItem } from "@/types/notification.types";
import {
  collectAdminNotifications,
  collectDriverNotifications,
  collectGoNotifications,
  collectIrpNotifications,
  collectRoNotifications,
  collectTtpNotifications,
  toIsoDateOnly,
} from "./notification.helpers";

/**
 * Loads live, role-scoped notifications from the database for the TopHeader notification drawer.
 */
export async function getNotificationsForSession(input: {
  session: AuthSessionUser;
  dbUser: schema.User | null;
  isOfficeHead: boolean;
}): Promise<AppNotificationItem[]> {
  const { session, dbUser, isOfficeHead } = input;
  const items: AppNotificationItem[] = [];
  const todayIso = toIsoDateOnly(new Date());
  const thirtyOut = new Date();
  thirtyOut.setDate(thirtyOut.getDate() + 30);
  const soonIso = toIsoDateOnly(thirtyOut);

  try {
    if (session.role === "ro") {
      await collectRoNotifications(session, dbUser, isOfficeHead, items);
    } else if (session.role === "go") {
      await collectGoNotifications(items);
    } else if (session.role === "ttp") {
      await collectTtpNotifications(items);
    } else if (session.role === "irp") {
      await collectIrpNotifications(todayIso, soonIso, items);
    } else if (session.role === "admin") {
      await collectAdminNotifications(items);
    } else if (session.role === "driver") {
      await collectDriverNotifications(session, dbUser, todayIso, soonIso, items);
    }
  } catch {
    // Graceful empty fallback if transient query fails
  }

  return items
    .sort((a, b) => (b.sortOrderMs || 0) - (a.sortOrderMs || 0))
    .slice(0, 20);
}
